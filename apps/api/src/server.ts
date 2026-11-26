import { buildApp } from "./app.js";

const app = await buildApp();
const timer = setInterval(() => {
  app.scheduler.tick().catch((err) => app.log.error(err, "scheduler tick failed"));
}, 30_000);
app.addHook("onClose", async () => clearInterval(timer));

await app.listen({ port: Number(process.env.PORT ?? 4000), host: "0.0.0.0" });
