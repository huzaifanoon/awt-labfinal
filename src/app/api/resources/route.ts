import { NextResponse } from "next/server";
import { apiFetch } from "@/lib/api";
import { withRequest } from "@/lib/route";
import type { SlotPage } from "@/types";

/** Public list of clinic slots, used by the booking form in the browser. */
export const GET = withRequest(async (req, { log, correlationId }) => {
  const result = await apiFetch<SlotPage>(`/resources?${req.nextUrl.searchParams}`, {
    correlationId,
    log,
    cache: "no-store",
  });
  return NextResponse.json(result);
});
