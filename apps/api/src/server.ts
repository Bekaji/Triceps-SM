import { createPool, migrate, TokenCipher } from "@triceps/db";
import { buildApp } from "./app.js";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (see .env.example)`);
  return v;
}

const db = createPool(required("DATABASE_URL"));
await migrate(db, (m) => console.log(`[migrate] ${m}`));

const app = await buildApp({ db, cipher: new TokenCipher(required("TOKEN_ENCRYPTION_KEY")), logger: true });

let ticking = false;
const timer = setInterval(async () => {
  if (ticking) return;
  ticking = true;
  try {
    const done = await app.scheduler.tick();
    if (done.length) app.log.info({ count: done.length }, "scheduler processed posts");
  } catch (err) {
    app.log.error(err, "scheduler tick failed");
  } finally {
    ticking = false;
  }
}, 30_000);

const shutdown = async () => {
  clearInterval(timer);
  await app.close();
  await db.end();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

await app.listen({ port: Number(process.env.PORT ?? 4000), host: "0.0.0.0" });
