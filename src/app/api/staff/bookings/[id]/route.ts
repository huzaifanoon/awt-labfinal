import { NextResponse } from "next/server";
import { ApiError, apiFetch } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { withRequest } from "@/lib/route";
import type { Appointment } from "@/types";

/** Moves an appointment to its next status. The role is checked here, not only in middleware. */
export const PATCH = withRequest(
  async (req, { log, correlationId }, { params }: { params: Promise<{ id: string }> }) => {
    const { accessToken } = await requireRole("staff");
    const { id } = await params;
    const input = await req.json().catch(() => {
      throw new ApiError(400, "The request body is not valid.");
    });
    const result = await apiFetch<{ data: Appointment }>(`/bookings/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: input?.status }),
      token: accessToken,
      correlationId,
      log,
      cache: "no-store",
    });
    return NextResponse.json(result);
  },
);
