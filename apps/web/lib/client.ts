"use client";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly issues?: { message: string; platform?: string }[],
  ) {
    super(message);
  }
}

/** Call the API through the web app's same-origin proxy. */
export async function call<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    method: init.method ?? (init.body ? "POST" : "GET"),
    headers: init.body ? { "content-type": "application/json" } : undefined,
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  if (res.status === 401) {
    window.location.href = "/login";
    throw new ApiError(401, "unauthorized", "Sign in to continue");
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const issues = data.issues as { message: string; platform?: string }[] | undefined;
    const message = data.message ?? issues?.map((i) => i.message).join(". ") ?? "Something went wrong. Please try again.";
    throw new ApiError(res.status, data.error ?? "error", message, issues);
  }
  return data as T;
}

export const PLATFORM_LABEL: Record<string, string> = {
  facebook: "Facebook",
  instagram: "Instagram",
  x: "X",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
};
