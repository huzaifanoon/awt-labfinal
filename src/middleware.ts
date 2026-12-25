import { NextResponse, type NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { CORRELATION_HEADER, resolveCorrelationId } from "@/lib/correlation";
import { logger } from "@/lib/logger";

const isUnder = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const correlationId = resolveCorrelationId(req.headers.get(CORRELATION_HEADER));
  const log = logger.child({ correlationId });
  log.info({ method: req.method, path: pathname }, "request received");

  // Pass the id on, so that Route Handlers and Server Components log the same one.
  const headers = new Headers(req.headers);
  headers.set(CORRELATION_HEADER, correlationId);

  const respond = (response: NextResponse) => {
    response.headers.set(CORRELATION_HEADER, correlationId);
    return response;
  };

  const staffOnly = isUnder(pathname, "/staff");
  if (staffOnly || isUnder(pathname, "/dashboard")) {
    const token = await getToken({ req });
    if (!token) {
      log.warn({ path: pathname }, "not logged in, redirecting to login");
      const login = new URL("/login", req.url);
      login.searchParams.set("callbackUrl", pathname + search);
      return respond(NextResponse.redirect(login));
    }
    if (staffOnly && token.role !== "staff") {
      log.warn({ path: pathname, role: token.role }, "staff page refused");
      return respond(NextResponse.redirect(new URL("/forbidden", req.url)));
    }
  }

  return respond(NextResponse.next({ request: { headers } }));
}

export const config = {
  runtime: "nodejs", // pino needs Node.js
  matcher: ["/((?!_next/static|_next/image|icon.svg).*)"],
};
