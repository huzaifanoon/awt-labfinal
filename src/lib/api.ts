import type { Logger } from "pino";
import { CORRELATION_HEADER } from "@/lib/correlation";

/** An error answer from the booking API, or status 502 when it cannot be reached. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface ApiOptions extends RequestInit {
  token?: string;
  correlationId?: string;
  log?: Logger;
}

export function apiBaseUrl(): string {
  const url = process.env.API_BASE_URL;
  if (!url) throw new Error("API_BASE_URL is not set");
  return url.replace(/\/+$/, "");
}

/** Server-side call to the booking API. The browser never talks to it directly. */
export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { token, correlationId, log, ...init } = options;
  const headers = new Headers(init.headers);
  if (init.body) headers.set("content-type", "application/json");
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (correlationId) headers.set(CORRELATION_HEADER, correlationId);

  const url = `${apiBaseUrl()}/api/v1${path}`;
  const started = Date.now();
  let response: Response;
  try {
    response = await fetch(url, { ...init, headers, signal: AbortSignal.timeout(8000) });
  } catch (err) {
    log?.error({ err, path }, "booking api unreachable");
    throw new ApiError(502, "The booking service is not responding. Please try again in a moment.");
  }
  log?.info(
    { method: init.method ?? "GET", path, status: response.status, durationMs: Date.now() - started },
    "booking api call",
  );

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, body?.error ?? "The booking service returned an error.");
  }
  return body as T;
}
