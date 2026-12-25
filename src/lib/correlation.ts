export const CORRELATION_HEADER = "x-correlation-id";

const SAFE_ID = /^[\w.-]{1,64}$/;

/** Keeps the caller's id when it is safe to log, otherwise creates a new one. */
export function resolveCorrelationId(incoming: string | null): string {
  return incoming && SAFE_ID.test(incoming) ? incoming : crypto.randomUUID();
}
