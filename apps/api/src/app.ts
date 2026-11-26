import Fastify, { type FastifyInstance } from "fastify";
import { z } from "zod";
import { fileURLToPath } from "node:url";
import { BRAND } from "@triceps/brand";
import { ConnectorRegistry, PLATFORMS_ALL, SandboxConnector, type ConnectedAccount, type Platform } from "@triceps/connectors";
import { computeInsights, TricepsEngine, type BrandProfile } from "@triceps/ai";
import { SkillParseError, SkillRegistry } from "@triceps/skills";
import { Scheduler, ValidationFailed } from "./scheduler.js";

const platform = z.enum(PLATFORMS_ALL as [Platform, ...Platform[]]);

export interface AppDeps {
  skills?: SkillRegistry;
  connectors?: ConnectorRegistry;
  engine?: TricepsEngine;
}

/**
 * NOTE: authentication is not wired yet. Until Phase 1 lands, the caller is
 * identified by the `x-triceps-user` header, which is only acceptable locally.
 */
export async function buildApp(deps: AppDeps = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: process.env.NODE_ENV !== "test" });

  const skills = deps.skills ?? new SkillRegistry();
  if (!deps.skills) await skills.loadDirectory(fileURLToPath(new URL("../../../skills", import.meta.url)));

  const sandbox = new SandboxConnector();
  const connectors = deps.connectors ?? new ConnectorRegistry().register(sandbox);
  const accounts = new Map<string, ConnectedAccount[]>();
  const brands = new Map<string, BrandProfile>();
  const scheduler = new Scheduler(connectors, (u, p) => accounts.get(u)?.find((a) => a.platform === p));
  let engine = deps.engine;
  const getEngine = () => (engine ??= new TricepsEngine(skills));

  const userOf = (headers: Record<string, unknown>) => {
    const id = headers["x-triceps-user"];
    if (typeof id !== "string" || !id) throw Object.assign(new Error("Missing x-triceps-user header"), { statusCode: 401 });
    return id;
  };

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof z.ZodError) return reply.status(400).send({ error: "invalid_request", issues: err.issues });
    if (err instanceof ValidationFailed) return reply.status(422).send({ error: "platform_rules", issues: err.issues });
    if (err instanceof SkillParseError) return reply.status(422).send({ error: "invalid_skill", message: err.message });
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) app.log.error(err);
    const message = err instanceof Error ? err.message : "error";
    return reply.status(status).send({ error: status >= 500 ? "internal_error" : message });
  });

  app.get("/health", async () => ({ ok: true, service: BRAND.name, tagline: BRAND.tagline }));

  // ---- Skills ----
  app.get("/skills", async () => ({ skills: skills.list() }));
  app.post("/skills", async (req, reply) => {
    userOf(req.headers);
    const { markdown } = z.object({ markdown: z.string().max(25_000) }).parse(req.body);
    const skill = skills.installMarkdown(markdown, "user");
    return reply.status(201).send({ name: skill.name, version: skill.version });
  });

  // ---- Accounts (sandbox OAuth for now) ----
  app.post("/accounts/sandbox", async (req) => {
    const userId = userOf(req.headers);
    const list = await sandbox.exchangeCode();
    accounts.set(userId, list);
    return { accounts: list.map(({ platform, handle }) => ({ platform, handle })) };
  });

  app.put("/brand", async (req) => {
    const userId = userOf(req.headers);
    const body = z
      .object({
        name: z.string().min(1),
        about: z.string().min(1),
        audience: z.string().optional(),
        voice: z.string().optional(),
        examplePosts: z.array(z.string()).max(10).optional(),
      })
      .parse(req.body);
    brands.set(userId, body);
    return body;
  });

  // ---- Analyse ----
  app.post("/analyze", async (req) => {
    const userId = userOf(req.headers);
    const { days, explain } = z.object({ days: z.number().int().min(1).max(90).default(14), explain: z.boolean().default(false) }).parse(req.body ?? {});
    const since = new Date(Date.now() - days * 86_400_000);
    const metrics = (await Promise.all((accounts.get(userId) ?? []).map((a) => connectors.for(a.platform).fetchMetrics(a, since)))).flat();
    const insights = computeInsights(metrics);
    const brand = brands.get(userId);
    const narrative = explain && brand ? await getEngine().explain(insights, brand) : undefined;
    return { insights, narrative };
  });

  // ---- Create ----
  app.post("/drafts", async (req) => {
    const userId = userOf(req.headers);
    const body = z
      .object({ brief: z.string().min(3).max(4000), platforms: z.array(platform).min(1), variants: z.number().int().min(1).max(3).optional(), skills: z.array(z.string()).optional() })
      .parse(req.body);
    const brand = brands.get(userId);
    if (!brand) throw Object.assign(new Error("Set up your brand profile first (PUT /brand)"), { statusCode: 409 });
    return { drafts: await getEngine().draft({ ...body, brand }) };
  });

  // ---- Publish ----
  const media = z.object({ kind: z.enum(["image", "video", "audio"]), url: z.string().url(), durationSeconds: z.number().positive().optional() });
  app.post("/posts", async (req, reply) => {
    const userId = userOf(req.headers);
    const body = z
      .object({ platform, text: z.string().default(""), media: z.array(media).default([]), publishAt: z.string().datetime() })
      .parse(req.body);
    const post = scheduler.schedule(userId, body.platform, { text: body.text, media: body.media }, new Date(body.publishAt));
    return reply.status(201).send(post);
  });
  app.get("/posts", async (req) => ({ posts: scheduler.list(userOf(req.headers)) }));
  app.delete<{ Params: { id: string } }>("/posts/:id", async (req, reply) => {
    const ok = scheduler.cancel(userOf(req.headers), req.params.id);
    return reply.status(ok ? 204 : 404).send();
  });

  app.decorate("scheduler", scheduler);
  return app;
}

declare module "fastify" {
  interface FastifyInstance {
    scheduler: Scheduler;
  }
}
