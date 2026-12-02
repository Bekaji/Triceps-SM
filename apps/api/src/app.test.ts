import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { createPool, TokenCipher, type Pool } from "@triceps/db";
import { buildApp } from "./app.js";

const url = process.env.TEST_DATABASE_URL;
let app: FastifyInstance;
let db: Pool;

const signup = async (overrides: Record<string, string> = {}) => {
  const email = `user-${randomUUID()}@example.com`;
  const res = await app.inject({
    method: "POST",
    url: "/auth/signup",
    payload: { email, password: "correct-horse-battery", name: "Test User", ...overrides },
  });
  return { res, email, auth: { authorization: `Bearer ${res.json().token}` } };
};

describe.skipIf(!url)("Triceps API (Postgres)", () => {
  beforeAll(async () => {
    db = createPool(url!);
    app = await buildApp({ db, cipher: new TokenCipher(TokenCipher.generateKey()), authRateLimit: 1000 });
  });
  afterAll(async () => {
    await app?.close();
    await db?.end();
  });

  it("is healthy and carries the Triceps signature", async () => {
    expect((await app.inject("/health")).json()).toMatchObject({ ok: true, tagline: "Three heads. One voice." });
  });

  describe("auth", () => {
    it("signs up, reads /me, logs out and rejects the old token", async () => {
      const { res, auth } = await signup();
      expect(res.statusCode).toBe(201);
      expect(res.json().user).not.toHaveProperty("password_hash");
      expect((await app.inject({ url: "/me", headers: auth })).json().user.name).toBe("Test User");
      expect((await app.inject({ method: "POST", url: "/auth/logout", headers: auth })).statusCode).toBe(204);
      expect((await app.inject({ url: "/me", headers: auth })).statusCode).toBe(401);
    });

    it("normalises email and rejects duplicates", async () => {
      const { email } = await signup();
      const dup = await app.inject({
        method: "POST",
        url: "/auth/signup",
        payload: { email: email.toUpperCase(), password: "another-long-pass", name: "X" },
      });
      expect(dup.statusCode).toBe(409);
    });

    it("logs in with the right password only", async () => {
      const { email } = await signup();
      const ok = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password: "correct-horse-battery" } });
      expect(ok.statusCode).toBe(200);
      const bad = await app.inject({ method: "POST", url: "/auth/login", payload: { email, password: "wrong-password!" } });
      expect(bad.statusCode).toBe(401);
      const unknown = await app.inject({ method: "POST", url: "/auth/login", payload: { email: "nobody@example.com", password: "whatever-123" } });
      expect(unknown.json().message).toBe(bad.json().message);
    });

    it("rejects short passwords and missing tokens", async () => {
      expect((await signup({ password: "short" })).res.statusCode).toBe(400);
      expect((await app.inject("/posts")).statusCode).toBe(401);
      expect((await app.inject({ url: "/posts", headers: { authorization: "Bearer nope" } })).statusCode).toBe(401);
    });
  });

  it("stores platform tokens encrypted and never returns them", async () => {
    const { auth } = await signup();
    const res = await app.inject({ method: "POST", url: "/accounts/sandbox", headers: auth });
    expect(res.json().accounts).toHaveLength(5);
    expect(JSON.stringify(res.json())).not.toContain("sandbox\"");
    const { rows } = await db.query("SELECT access_token_enc FROM connected_accounts LIMIT 1");
    expect(rows[0].access_token_enc.toString("utf8")).not.toContain("sandbox");
  });

  it("keeps user skills private to their owner", async () => {
    const a = await signup();
    const b = await signup();
    const markdown = "---\nname: agri-explainer\ndescription: Explains agronomy simply for farmers\n---\nUse plain words.";
    expect((await app.inject({ method: "POST", url: "/skills", headers: a.auth, payload: { markdown } })).statusCode).toBe(201);
    const names = async (h: Record<string, string>) => (await app.inject({ url: "/skills", headers: h })).json().skills.map((s: { name: string }) => s.name);
    expect(await names(a.auth)).toContain("agri-explainer");
    expect(await names(b.auth)).not.toContain("agri-explainer");
    const clash = "---\nname: brand-voice\ndescription: tries to shadow a built-in skill\n---\nx";
    expect((await app.inject({ method: "POST", url: "/skills", headers: a.auth, payload: { markdown: clash } })).statusCode).toBe(409);
  });

  describe("publishing", () => {
    it("validates, schedules and publishes once", async () => {
      const { auth } = await signup();
      const noAccount = await app.inject({
        method: "POST", url: "/posts", headers: auth,
        payload: { platform: "linkedin", text: "hi", publishAt: new Date().toISOString() },
      });
      expect(noAccount.statusCode).toBe(409);

      await app.inject({ method: "POST", url: "/accounts/sandbox", headers: auth });
      const tooLong = await app.inject({
        method: "POST", url: "/posts", headers: auth,
        payload: { platform: "x", text: "a".repeat(300), publishAt: new Date().toISOString() },
      });
      expect(tooLong.statusCode).toBe(422);

      const created = await app.inject({
        method: "POST", url: "/posts", headers: auth,
        payload: { platform: "linkedin", text: "Three heads. One voice.", publishAt: new Date(Date.now() - 1000).toISOString() },
      });
      expect(created.statusCode).toBe(201);
      const id = created.json().id;

      // Two workers at once: the post is published exactly once.
      const [t1, t2] = await Promise.all([app.scheduler.tick(), app.scheduler.tick()]);
      const mine = [...t1, ...t2].filter((p) => p.id === id);
      expect(mine).toHaveLength(1);
      expect(mine[0]).toMatchObject({ status: "published", attempts: 1 });
    });

    it("lets only the owner cancel a scheduled post", async () => {
      const owner = await signup();
      const other = await signup();
      await app.inject({ method: "POST", url: "/accounts/sandbox", headers: owner.auth });
      const post = await app.inject({
        method: "POST", url: "/posts", headers: owner.auth,
        payload: { platform: "facebook", text: "later", publishAt: new Date(Date.now() + 86_400_000).toISOString() },
      });
      const url = `/posts/${post.json().id}`;
      expect((await app.inject({ method: "DELETE", url, headers: other.auth })).statusCode).toBe(404);
      expect((await app.inject({ method: "DELETE", url, headers: owner.auth })).statusCode).toBe(204);
      expect((await app.inject({ url: "/posts", headers: other.auth })).json().posts).toEqual([]);
    });
  });

  it("rate-limits sign-in attempts", async () => {
    const limited = await buildApp({ db, cipher: new TokenCipher(TokenCipher.generateKey()), authRateLimit: 2 });
    const attempt = () => limited.inject({ method: "POST", url: "/auth/login", payload: { email: "a@example.com", password: "x" } });
    await attempt();
    await attempt();
    expect((await attempt()).statusCode).toBe(429);
    await limited.close();
  });

  it("explains clearly when AI drafting is not configured", async () => {
    const saved = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    const { auth } = await signup();
    await app.inject({ method: "PUT", url: "/brand", headers: auth, payload: { name: "NABG", about: "Agribusiness" } });
    expect((await app.inject({ url: "/brand", headers: auth })).json().brand.name).toBe("NABG");
    const res = await app.inject({ method: "POST", url: "/drafts", headers: auth, payload: { brief: "Forum news", platforms: ["linkedin"] } });
    expect(res.statusCode).toBe(503);
    expect(res.json().error).toBe("ai_not_configured");
    if (saved) process.env.ANTHROPIC_API_KEY = saved;
  });

  it("gives each web visitor their own limit, and ignores the visitor header without the secret", async () => {
    process.env.INTERNAL_PROXY_SECRET = "test-proxy-secret";
    const limited = await buildApp({ db, cipher: new TokenCipher(TokenCipher.generateKey()), authRateLimit: 1 });
    const login = (headers: Record<string, string>) =>
      limited.inject({ method: "POST", url: "/auth/login", headers, payload: { email: "a@example.com", password: "x" } });
    const web = (ip: string) => ({ "x-triceps-proxy": "test-proxy-secret", "x-triceps-client-ip": ip });
    expect((await login(web("1.1.1.1"))).statusCode).toBe(401);
    expect((await login(web("2.2.2.2"))).statusCode).toBe(401); // different visitor, own limit
    expect((await login(web("1.1.1.1"))).statusCode).toBe(429);
    // Forged visitor header without the secret: falls back to the real address, already used once.
    expect((await login({ "x-triceps-client-ip": "9.9.9.9" })).statusCode).toBe(401);
    expect((await login({ "x-triceps-proxy": "wrong", "x-triceps-client-ip": "8.8.8.8" })).statusCode).toBe(429);
    delete process.env.INTERNAL_PROXY_SECRET;
    await limited.close();
  });

  it("analyses connected accounts without calling the model", async () => {
    const { auth } = await signup();
    await app.inject({ method: "POST", url: "/accounts/sandbox", headers: auth });
    const res = await app.inject({ method: "POST", url: "/analyze", headers: auth, payload: { days: 14 } });
    expect(res.json().insights.byPlatform).toHaveLength(5);
  });
});
