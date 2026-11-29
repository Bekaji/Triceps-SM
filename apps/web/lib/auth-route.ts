import { NextResponse, type NextRequest } from "next/server";
import { API_URL, SESSION_COOKIE, cookieOptions } from "@/lib/server";
import { sameOrigin } from "@/lib/guard";

/** Forward sign-up or login to the API and keep the session in an httpOnly cookie. */
export async function authRoute(req: NextRequest, apiPath: "/auth/login" | "/auth/signup") {
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const headers: Record<string, string> = { "content-type": "application/json" };
  // Pass the visitor's address on so the API rate-limits per person, not per web
  // server. The API must therefore only be reachable through this web app.
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) headers["x-forwarded-for"] = forwarded;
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
