import { NextResponse, type NextRequest } from "next/server";
import { API_URL, SESSION_COOKIE } from "@/lib/server";
import { sameOrigin } from "@/lib/guard";

// Only these API paths may be reached through the browser proxy.
const ALLOWED = /^(me|brand|skills(\/[a-z0-9-]+)?|accounts(\/sandbox|\/[0-9a-f-]{36})?|analyze|drafts|posts(\/[0-9a-f-]{36})?)$/;

async function proxy(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const path = (await ctx.params).path.join("/");
  if (!ALLOWED.test(path)) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (!sameOrigin(req)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "unauthorized", message: "Sign in to continue" }, { status: 401 });

  const body = req.method === "GET" || req.method === "DELETE" ? undefined : await req.text();
  const res = await fetch(`${API_URL}/${path}${req.nextUrl.search}`, {
    method: req.method,
    headers: { authorization: `Bearer ${token}`, ...(body ? { "content-type": "application/json" } : {}) },
    body,
    cache: "no-store",
  });
  const text = await res.text();
  return new NextResponse(text || null, {
    status: res.status,
    headers: text ? { "content-type": res.headers.get("content-type") ?? "application/json" } : undefined,
  });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as DELETE };
