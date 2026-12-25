import { NextResponse, type NextRequest } from "next/server";
import type { Logger } from "pino";
import { ApiError } from "@/lib/api";
import { CORRELATION_HEADER, resolveCorrelationId } from "@/lib/correlation";
import { logger } from "@/lib/logger";

export interface RequestContext {
  log: Logger;
  correlationId: string;
}

/** Gives a Route Handler a request logger, and turns errors into JSON answers. */
export function withRequest<Args extends unknown[]>(
  handler: (req: NextRequest, ctx: RequestContext, ...args: Args) => Promise<Response>,
) {
  return async (req: NextRequest, ...args: Args): Promise<Response> => {
    const correlationId = resolveCorrelationId(req.headers.get(CORRELATION_HEADER));
    const log = logger.child({ correlationId });
    const started = Date.now();
    let response: Response;
    try {
      response = await handler(req, { log, correlationId }, ...args);
    } catch (err) {
      if (err instanceof ApiError) {
        response = NextResponse.json({ message: err.message }, { status: err.status });
      } else {
        log.error({ err }, "unhandled error");
        response = NextResponse.json({ message: "Something went wrong on the server." }, { status: 500 });
      }
    }
    log.info(
      { method: req.method, path: req.nextUrl.pathname, status: response.status, durationMs: Date.now() - started },
      "request completed",
    );
    return response;
  };
}
