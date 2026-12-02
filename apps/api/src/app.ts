import Fastify, { type FastifyInstance, type FastifyRequest } from "fastify";
import rateLimit from "@fastify/rate-limit";
import { z } from "zod";
import { fileURLToPath } from "node:url";
import { BRAND } from "@triceps/brand";
import { ConnectorRegistry, PLATFORMS_ALL, SandboxConnector, type Platform } from "@triceps/connectors";
import { computeInsights, RefusedError, TricepsEngine } from "@triceps/ai";
import type { Pool, TokenCipher } from "@triceps/db";
import { SkillParseError, SkillRegistry, parseSkill } from "@triceps/skills";
import { AccountService } from "./accounts.js";
import { AuthService, type AuthUser } from "./auth.js";
import { clientKey } from "./client-ip.js";
import { HttpError } from "./errors.js";
import { BrandService, UserSkillService } from "./profile.js";
import { Scheduler, ValidationFailed } from "./scheduler.js";

const platform = z.enum(PLATFORMS_ALL as [Platform, ...Platform[]]);
const email = z.string().trim().toLowerCase().email().max(254);
const password = z.string().min(10, "Use at least 10 characters").max(200);

export interface AppDeps {
  db: Pool;
  cipher: TokenCipher;
  skills?: SkillRegistry;
  connectors?: ConnectorRegistry;
  engine?: (skills: SkillRegistry) => TricepsEngine;
  logger?: boolean;
  /** Sign-up and login attempts allowed per IP per minute. */
  authRateLimit?: number;
}

declare module "fastify" {
  interface FastifyInstance {
    scheduler: Scheduler;
  }
  interface FastifyRequest {
    user: AuthUser;
    token: string;
  }
}

export async function buildApp(deps: AppDeps): Promise<FastifyInstance> {
  // Trust only the proxy hops in front of us (Render: 1), never the whole X-Forwarded-For chain.
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? 1);
  const app = Fastify({ logger: deps.logger ?? false, trustProxy: (_address: string, hop: number) => hop < hops });
  await app.register(rateLimit, { global: false, keyGenerator: (req) => clientKey(req) });

  const builtins = deps.skills ?? new SkillRegistry();
  if (!deps.skills) await builtins.loadDirectory(fileURLToPath(new URL("../../../skills", import.meta.url)), "builtin");

  const sandbox = new SandboxConnector();
  const connectors = deps.connectors ?? new ConnectorRegistry().register(sandbox);
  const auth = new AuthService(deps.db);
  const accounts = new AccountService(deps.db, deps.cipher);
  const brands = new BrandService(deps.db);
  const userSkills = new UserSkillService(deps.db);
  const scheduler = new Scheduler(deps.db, accounts, connectors);
  const makeEngine = (skills: SkillRegistry): TricepsEngine => {
    if (deps.engine) return deps.engine(skills);
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new HttpError(503, "AI writing isn't set up on this server yet (ANTHROPIC_API_KEY is missing)", "ai_not_configured");
    }
    return new TricepsEngine(skills);
  };
  app.decorate("scheduler", scheduler);

  /** Built-in skills plus this user's own. */
  const skillsFor = async (userId: string) => builtins.fork(await userSkills.load(userId));

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof z.ZodError) return reply.status(400).send({ error: "invalid_request", issues: err.issues });
    if (err instanceof ValidationFailed) return reply.status(422).send({ error: "platform_rules", issues: err.issues });
    if (err instanceof SkillParseError) return reply.status(422).send({ error: "invalid_skill", message: err.message });
    if (err instanceof HttpError) return reply.status(err.statusCode).send({ error: err.code, message: err.message });
    if (err instanceof RefusedError) return reply.status(422).send({ error: "ai_declined", message: "The AI declined this request. Try rewording the brief." });
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    if (status >= 500) {
      req.log.error(err);
      return reply.status(500).send({ error: "internal_error" });
    }
    return reply.status(status).send({ error: "request_error", message: err instanceof Error ? err.message : "error" });
  });

  const requireUser = async (req: FastifyRequest) => {
    const header = req.headers.authorization ?? "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    const user = token ? await auth.authenticate(token) : null;
    if (!user) throw new HttpError(401, "Sign in to continue", "unauthorized");
    req.user = user;
    req.token = token;
  };

  // ---------- public ----------
  app.get("/health", async () => {
    await deps.db.query("SELECT 1");
    return { ok: true, service: BRAND.name, tagline: BRAND.tagline };
  });

  const authLimit = { config: { rateLimit: { max: deps.authRateLimit ?? 10, timeWindow: "1 minute" } } };

  app.post("/auth/signup", authLimit, async (req, reply) => {
    const body = z.object({ email, password, name: z.string().trim().min(1).max(120) }).parse(req.body);
    return reply.status(201).send(await auth.signup(body));
  });

  app.post("/auth/login", authLimit, async (req) => {
    const body = z.object({ email, password: z.string().max(200) }).parse(req.body);
    return auth.login(body.email, body.password);
  });

  // ---------- signed in ----------
  app.register(async (priv) => {
    priv.addHook("preHandler", requireUser);

    priv.post("/auth/logout", async (req, reply) => {
      await auth.logout(req.token);
      return reply.status(204).send();
    });
    priv.get("/me", async (req) => ({ user: req.user, brand: await brands.get(req.user.id) }));

    // Brand
    priv.get("/brand", async (req) => ({ brand: await brands.get(req.user.id) }));
    priv.put("/brand", async (req) => {
      const body = z
        .object({
          name: z.string().trim().min(1).max(120),
          about: z.string().trim().min(1).max(2000),
          audience: z.string().max(1000).optional(),
          voice: z.string().max(1000).optional(),
          examplePosts: z.array(z.string().max(3000)).max(10).optional(),
        })
        .parse(req.body);
      await brands.put(req.user.id, body);
      return body;
    });

    // Skills
    priv.get("/skills", async (req) => ({ skills: (await skillsFor(req.user.id)).list() }));
    priv.post("/skills", async (req, reply) => {
      const { markdown } = z.object({ markdown: z.string().max(25_000) }).parse(req.body);
      const skill = parseSkill(markdown, "user");
      if (builtins.get(skill.name)) throw new HttpError(409, `"${skill.name}" is a built-in skill name`, "skill_name_taken");
      await userSkills.save(req.user.id, skill, markdown);
      return reply.status(201).send({ name: skill.name, version: skill.version });
    });
    priv.delete<{ Params: { name: string } }>("/skills/:name", async (req, reply) => {
      return reply.status((await userSkills.remove(req.user.id, req.params.name)) ? 204 : 404).send();
    });

    // Accounts
    priv.get("/accounts", async (req) => ({ accounts: await accounts.list(req.user.id) }));
    priv.post("/accounts/sandbox", async (req) => {
      for (const a of await sandbox.exchangeCode()) await accounts.upsert(req.user.id, a);
      return { accounts: await accounts.list(req.user.id) };
    });
    priv.delete<{ Params: { id: string } }>("/accounts/:id", async (req, reply) => {
      const id = z.string().uuid().parse(req.params.id);
      return reply.status((await accounts.disconnect(req.user.id, id)) ? 204 : 404).send();
    });

    // Analyse
    priv.post("/analyze", async (req) => {
      const { days, explain } = z
        .object({ days: z.number().int().min(1).max(90).default(14), explain: z.boolean().default(false) })
        .parse(req.body ?? {});
      const since = new Date(Date.now() - days * 86_400_000);
      const list = await accounts.all(req.user.id);
      const metrics = (await Promise.all(list.map((a) => connectors.for(a.platform).fetchMetrics(a, since)))).flat();
      const insights = computeInsights(metrics);
      const brand = explain ? await brands.get(req.user.id) : null;
      const narrative = brand ? await makeEngine(await skillsFor(req.user.id)).explain(insights, brand) : undefined;
      return { insights, narrative };
    });

    // Create
    priv.post("/drafts", async (req) => {
      const body = z
        .object({
          brief: z.string().min(3).max(4000),
          platforms: z.array(platform).min(1),
          variants: z.number().int().min(1).max(3).optional(),
          skills: z.array(z.string()).max(10).optional(),
        })
        .parse(req.body);
      const brand = await brands.get(req.user.id);
      if (!brand) throw new HttpError(409, "Set up your brand profile first", "brand_required");
      return { drafts: await makeEngine(await skillsFor(req.user.id)).draft({ ...body, brand }) };
    });

    // Publish
    const media = z.object({
      kind: z.enum(["image", "video", "audio"]),
      url: z.string().url(),
      durationSeconds: z.number().positive().optional(),
    });
    priv.post("/posts", async (req, reply) => {
      const body = z
        .object({ platform, text: z.string().max(70_000).default(""), media: z.array(media).max(35).default([]), publishAt: z.string().datetime() })
        .parse(req.body);
      const post = await scheduler.schedule(req.user.id, { ...body, publishAt: new Date(body.publishAt) });
      return reply.status(201).send(post);
    });
    priv.get("/posts", async (req) => {
      const q = z.object({ from: z.string().datetime().optional(), limit: z.coerce.number().int().min(1).max(500).optional() }).parse(req.query);
      return { posts: await scheduler.list(req.user.id, { from: q.from ? new Date(q.from) : undefined, limit: q.limit }) };
    });
    priv.delete<{ Params: { id: string } }>("/posts/:id", async (req, reply) => {
      const id = z.string().uuid().parse(req.params.id);
      return reply.status((await scheduler.cancel(req.user.id, id)) ? 204 : 404).send();
    });
  });

  return app;
}
