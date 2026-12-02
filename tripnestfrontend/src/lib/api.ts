// Server side, the Next.js server calls the API directly; in the browser it uses the public URL.
export const API_URL =
  (typeof window === "undefined" ? process.env.API_URL : undefined) ??
  process.env.NEXT_PUBLIC_API_URL ??
  "http://localhost:3000";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// Development only: DEMO_DELAY_MS=1500 in .env.local slows every page read by that much, so the
// loading skeletons can be seen. Ignored in production builds and in the browser.
const DEMO_DELAY_MS =
  typeof window === "undefined" && process.env.NODE_ENV !== "production" ? Number(process.env.DEMO_DELAY_MS) || 0 : 0;

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  if (DEMO_DELAY_MS > 0 && (init?.method ?? "GET") === "GET") {
    await new Promise((resolve) => setTimeout(resolve, DEMO_DELAY_MS));
  }
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    const message = Array.isArray(body?.message) ? body.message.join(", ") : body?.message;
    throw new ApiError(res.status, message ?? `API ${res.status}: ${path}`);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

/** For public page sections: returns null instead of throwing, so one failing section doesn't break the page. */
export async function tryApi<T>(path: string): Promise<T | null> {
  try {
    return await api<T>(path);
  } catch {
    return null;
  }
}
