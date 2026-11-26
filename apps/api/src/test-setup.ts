import { createPool, migrate } from "@triceps/db";

/** Vitest global setup: reset and migrate the test database once per run. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    console.warn("\n⚠ TEST_DATABASE_URL not set: database tests are skipped.\n");
    return;
  }
  if (!new URL(url).pathname.endsWith("_test")) throw new Error("TEST_DATABASE_URL must point at a database whose name ends in _test");
  const pool = createPool(url, 1);
  try {
    await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    await migrate(pool);
  } finally {
    await pool.end();
  }
}
