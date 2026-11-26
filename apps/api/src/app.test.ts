import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { buildApp } from "./app.js";

const H = { "x-triceps-user": "u1" };
let app: FastifyInstance;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  app = await buildApp();
});
afterAll(() => app.close());

describe("Triceps API", () => {
  it("is healthy and carries the Triceps signature", async () => {
    const res = await app.inject("/health");
    expect(res.json()).toMatchObject({ ok: true, tagline: "Three heads. One voice." });
  });

  it("lists built-in skills and installs a user skill", async () => {
    const before = (await app.inject("/skills")).json().skills.length;
    const res = await app.inject({
      method: "POST",
      url: "/skills",
      headers: H,
      payload: { markdown: "---\nname: agri-explainer\ndescription: Explains agronomy simply for farmers\n---\nUse plain words." },
    });
    expect(res.statusCode).toBe(201);
    expect((await app.inject("/skills")).json().skills.length).toBe(before + 1);
  });

  it("rejects an invalid skill with 422", async () => {
    const res = await app.inject({ method: "POST", url: "/skills", headers: H, payload: { markdown: "no frontmatter" } });
    expect(res.statusCode).toBe(422);
  });

  it("schedules, validates and publishes posts", async () => {
    await app.inject({ method: "POST", url: "/accounts/sandbox", headers: H });

    const tooLong = await app.inject({
      method: "POST", url: "/posts", headers: H,
      payload: { platform: "x", text: "a".repeat(300), publishAt: new Date().toISOString() },
    });
    expect(tooLong.statusCode).toBe(422);

    const ok = await app.inject({
      method: "POST", url: "/posts", headers: H,
      payload: { platform: "linkedin", text: "Three heads. One voice.", publishAt: new Date(Date.now() - 1000).toISOString() },
    });
    expect(ok.statusCode).toBe(201);

    const published = await app.scheduler.tick();
    expect(published[0]).toMatchObject({ status: "published", platform: "linkedin" });
  });

  it("analyses connected accounts without calling the model", async () => {
    const res = await app.inject({ method: "POST", url: "/analyze", headers: H, payload: { days: 14 } });
    expect(res.statusCode).toBe(200);
    expect(res.json().insights.byPlatform).toHaveLength(5);
  });

  it("requires a user header", async () => {
    expect((await app.inject("/posts")).statusCode).toBe(401);
  });
});
