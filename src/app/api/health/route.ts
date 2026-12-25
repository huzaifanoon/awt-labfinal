import { NextResponse } from "next/server";
import { apiBaseUrl } from "@/lib/api";
import { CORRELATION_HEADER } from "@/lib/correlation";
import { withRequest } from "@/lib/route";

export const dynamic = "force-dynamic";

export const GET = withRequest(async (_req, { log, correlationId }) => {
  let api: "up" | "down" = "down";
  try {
    const response = await fetch(`${apiBaseUrl()}/api/v1/resources?limit=1`, {
      cache: "no-store",
      headers: { [CORRELATION_HEADER]: correlationId },
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) api = "up";
    log.info({ dependency: "api", state: api, status: response.status }, "dependency checked");
  } catch (err) {
    log.error({ dependency: "api", state: api, err }, "dependency checked");
  }

  const healthy = api === "up";
  return NextResponse.json(
    {
      status: healthy ? "healthy" : "unhealthy",
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
      dependencies: { api },
    },
    { status: healthy ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
});
