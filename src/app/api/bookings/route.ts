import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { ApiError, apiFetch } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { withRequest } from "@/lib/route";
import type { Appointment } from "@/types";

/** The logged-in student's appointments. */
export const GET = withRequest(async (_req, { log, correlationId }) => {
  const { accessToken } = await requireRole("student");
  const result = await apiFetch<{ data: Appointment[] }>("/bookings/mine", {
    token: accessToken,
    correlationId,
    log,
    cache: "no-store",
  });
  return NextResponse.json(result);
});

export const POST = withRequest(async (req, { log, correlationId }) => {
  const { accessToken } = await requireRole("student");
  const input = await req.json().catch(() => {
    throw new ApiError(400, "The request body is not valid.");
  });
  const result = await apiFetch<{ data: Appointment }>("/bookings", {
    method: "POST",
    body: JSON.stringify({ resourceId: input?.resourceId, reason: input?.reason }),
    token: accessToken,
    correlationId,
    log,
    cache: "no-store",
  });
  // The ISR page of this slot still says "open", so rebuild it now instead of waiting.
  revalidatePath(`/resources/${result.data.resource.id}`);
  return NextResponse.json(result, { status: 201 });
});
