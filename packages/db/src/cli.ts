import { createPool, migrate } from "./index.js";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const pool = createPool(url, 1);
try {
  const applied = await migrate(pool, console.log);
  console.log(applied.length ? `Done: ${applied.length} migration(s) applied` : "Database is up to date");
} finally {
  await pool.end();
}
