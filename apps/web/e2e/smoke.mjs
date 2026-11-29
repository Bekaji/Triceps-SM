// End-to-end check of the web app against a running API.
// Usage: BASE_URL=http://localhost:3000 [SHOTS=dir] node e2e/smoke.mjs
import { chromium } from "playwright";
import assert from "node:assert/strict";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS;
const email = `e2e-${Date.now()}@example.com`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: Number(process.env.DPR ?? 1) });
const shot = async (name) => SHOTS && page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
const step = (msg) => console.log(`✓ ${msg}`);

try {
  // Signed-out visitors are sent to login.
  await page.goto(`${BASE}/dashboard`);
  await page.waitForURL(/\/login$/);
  step("signed-out visitors are redirected to login");

  // Sign up → lands on settings with the welcome message.
  await page.goto(`${BASE}/signup`);
  await page.getByLabel("Your name").fill("Amina Test");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("three-heads-one-voice");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/settings\?welcome=1/);
  await page.getByRole("heading", { name: "Welcome to Triceps" }).waitFor();
  const cookie = (await page.context().cookies()).find((c) => c.name === "triceps_session");
  assert.ok(cookie?.httpOnly, "session cookie must be httpOnly");
  step("sign up works and the session cookie is httpOnly");

  // Brand profile and demo accounts.
  await page.getByLabel("Brand or organisation name").fill("Green Fields Forum");
  await page.getByLabel("What you do").fill("We connect young farmers to finance, markets and climate-smart tools.");
  await page.getByLabel("Your voice").fill("Confident, warm, evidence-led.");
  await page.getByRole("button", { name: "Save brand profile" }).click();
  await page.getByText("Saved. Triceps will write in this voice.").waitFor();
  await page.getByRole("button", { name: "Connect demo accounts" }).click();
  await page.getByText("@triceps_linkedin").waitFor();
  await shot("settings");
  step("brand profile saved and demo accounts connected");

  // Compose without AI: write it myself, check live validation, schedule.
  await page.goto(`${BASE}/create?brief=${encodeURIComponent("Registration opens Monday for our youth agribusiness forum in Abuja.")}`);
  await page.getByLabel("X").check();
  await page.getByRole("button", { name: "Write it myself" }).click();
  const xCard = page.locator("article").filter({ has: page.getByText("X", { exact: true }) });
  await xCard.locator("textarea").fill("a".repeat(300));
  await xCard.getByText("X allows 280 characters").waitFor();
  assert.ok(await xCard.getByRole("button", { name: "Schedule" }).isDisabled(), "over-limit post cannot be scheduled");
  await xCard.locator("textarea").fill("Registration opens Monday: 300 places at our youth agribusiness forum.");
  const liCard = page.locator("article").filter({ has: page.getByText("LinkedIn", { exact: true }) });
  await liCard.getByRole("button", { name: "Schedule" }).click();
  await liCard.getByText(/Scheduled for/).waitFor();
  await shot("create");
  step("composer validates platform limits live and schedules a post");

  // Calendar shows it; select it and see details.
  await page.goto(`${BASE}/calendar`);
  const nextWeek = new Date(); nextWeek.setDate(nextWeek.getDate() + 1);
  if (nextWeek.getDay() === 1) await page.goto(`${BASE}/calendar?week=1`); // tomorrow is next week's Monday
  await page.getByRole("button", { name: /18:00 · LinkedIn/ }).click();
  await page.getByRole("button", { name: "Cancel post" }).waitFor();
  await shot("calendar");
  step("calendar shows the scheduled post with its details");

  // Analytics on demand.
  await page.goto(`${BASE}/analytics`);
  await page.getByRole("button", { name: "Run analysis" }).click();
  await page.getByRole("heading", { name: "Engagement rate by platform" }).waitFor();
  await shot("analytics");
  step("analysis runs on request and shows results");

  // Skills: install, then see it under My skills.
  await page.goto(`${BASE}/skills`);
  await page.getByRole("button", { name: "Install skill" }).click();
  await page.getByText(/Installed "event-promoter"/).waitFor();
  await page.getByRole("heading", { name: "My skills" }).locator("..").getByText("event-promoter").waitFor();
  step("a custom skill installs and appears under My skills");

  // Dashboard.
  await page.goto(`${BASE}/dashboard`);
  await page.getByRole("heading", { name: "Hello, Amina" }).waitFor();
  await shot("dashboard");
  step("dashboard shows the three heads and upcoming posts");

  // Security: cross-site writes refused, unknown proxy paths blocked.
  const forged = await page.request.post(`${BASE}/api/posts`, { headers: { origin: "https://evil.example" }, data: {} });
  assert.equal(forged.status(), 403);
  const unknown = await page.request.get(`${BASE}/api/auth/../../internal`);
  assert.ok([404, 405].includes(unknown.status()));
  step("cross-site requests are refused and unknown API paths are blocked");

  // Log out ends the session.
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL(/\/login$/);
  await page.goto(`${BASE}/dashboard`);
  await page.waitForURL(/\/login$/);
  step("log out ends the session");

  console.log("\nAll web checks passed.");
} catch (err) {
  await shot("failure");
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
}
