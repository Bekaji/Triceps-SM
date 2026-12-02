import { NextResponse, type NextRequest } from "next/server";
import { API_URL, SESSION_COOKIE, cookieOptions } from "@/lib/server";
import { sameOrigin } from "@/lib/guard";

/**
 * The visitor's address: the X-Forwarded-For entry added by our own hosting
 * proxy (the last one), never the client-supplied entries before it.
 */
function clientIp(req: NextRequest): string {
  const hops = Number(process.env.TRUST_PROXY_HOPS ?? 1);
  const chain = (req.headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return chain[chain.length - hops] ?? "unknown";
}

/** Forward sign-up or login to the API and keep the session in an httpOnly cookie. */
export async function authRoute(req: NextRequest, apiPath: "/auth/login" | "/auth/signup") {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const headers: Record<string, string> = { "content-type": "application/json" };
  // Tell the API who the visitor is, so each visitor gets their own sign-in
  // limit. The shared secret proves the address came from this web app.
  const secret = process.env.INTERNAL_PROXY_SECRET;
  if (secret) {
    headers["x-triceps-proxy"] = secret;
    headers["x-triceps-client-ip"] = clientIp(req);
  }
  const res = await fetch(`${API_URL}${apiPath}`, {
    method: "POST",
    headers,
    body: await req.text(),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return NextResponse.json(data, { status: res.status });
  const out = NextResponse.json({ user: data.user });
  out.cookies.set(SESSION_COOKIE, data.token, cookieOptions);
  return out;
}
