import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const SESSION_COOKIE = "triceps_session";
/**
 * Where the API lives. On Render the Blueprint passes the API service's name
 * (API_HOST), whose public address is https://<name>.onrender.com.
 */
export const API_URL =
  process.env.API_URL ?? (process.env.API_HOST ? `https://${process.env.API_HOST}.onrender.com` : "http://localhost:4000");

export interface Me {
  user: { id: string; email: string; name: string };
  brand: { name: string; about: string; audience?: string; voice?: string; examplePosts?: string[] } | null;
}

/** Call the Triceps API from the server with the signed-in user's session. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: { ...(init.body ? { "content-type": "application/json" } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
  if (res.status === 401) redirect("/login");
  if (!res.ok) throw new Error(`API ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 30 * 24 * 60 * 60,
};
