import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { StaffTable } from "@/components/StaffTable";
import { ApiError, apiFetch } from "@/lib/api";
import { requireRole } from "@/lib/auth";
import { CORRELATION_HEADER } from "@/lib/correlation";
import { logger } from "@/lib/logger";
import type { StaffAppointment } from "@/types";

export const metadata: Metadata = { title: "Staff desk" };

// SSR: private data, read again for every request.
export const dynamic = "force-dynamic";

/** Checks the role again on the server, even though the middleware already did. */
async function requireStaff() {
  try {
    return await requireRole("staff");
  } catch (err) {
    redirect(err instanceof ApiError && err.status === 403 ? "/forbidden" : "/login?callbackUrl=/staff");
  }
}

export default async function StaffPage() {
  const { accessToken } = await requireStaff();
  const correlationId = (await headers()).get(CORRELATION_HEADER) ?? undefined;
  const { data } = await apiFetch<{ data: StaffAppointment[] }>("/bookings", {
    token: accessToken,
    correlationId,
    log: logger.child({ correlationId }),
    cache: "no-store",
  });

  return (
    <div className="shell pt-10">
      <h1 className="text-3xl sm:text-4xl">Staff desk</h1>
      <p className="mt-2 text-ink-soft">
        {data.filter((b) => b.status === "pending").length} waiting for confirmation, {data.length} in total
      </p>
      <StaffTable appointments={data} />
    </div>
  );
}
