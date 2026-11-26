import pg from "pg";

export { migrate } from "./migrate.js";
export { TokenCipher } from "./crypto.js";
export type { Pool, PoolClient } from "pg";

export function createPool(connectionString: string, max = 10): pg.Pool {
  return new pg.Pool({ connectionString, max, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 });
}

/** True when a pg error is a unique-constraint violation. */
export const isUniqueViolation = (err: unknown): boolean => (err as { code?: string })?.code === "23505";
