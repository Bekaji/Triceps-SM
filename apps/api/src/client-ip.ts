import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyRequest } from "fastify";

const digest = (s: string) => createHash("sha256").update(s).digest();

/**
 * The key used to rate-limit a caller.
 *
 * - Requests from the Triceps web app carry a shared secret plus the visitor's
 *   address, so each visitor gets their own limit instead of sharing the web
 *   server's.
 * - Anything else is keyed by req.ip, which Fastify takes from the proxy hop
 *   nearest the server (TRUST_PROXY_HOPS), so a caller can't dodge the limit
 *   by sending a fake X-Forwarded-For.
 */
export function clientKey(req: FastifyRequest, secret = process.env.INTERNAL_PROXY_SECRET): string {
  const sent = req.headers["x-triceps-proxy"];
  const ip = req.headers["x-triceps-client-ip"];
  if (secret && typeof sent === "string" && timingSafeEqual(digest(sent), digest(secret))) {
    if (typeof ip === "string" && ip.length > 0 && ip.length <= 64) return `visitor:${ip}`;
  }
  return req.ip;
}
