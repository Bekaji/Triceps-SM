import type { NextRequest } from "next/server";

/**
 * Refuse state-changing requests that come from another site. Together with the
 * SameSite=Lax session cookie this stops cross-site request forgery.
 */
export function sameOrigin(req: NextRequest): boolean {
  if (req.method === "GET" || req.method === "HEAD") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
