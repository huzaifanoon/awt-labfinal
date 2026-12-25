import type { AppointmentStatus } from "@/types";

export const STATUS_ORDER: AppointmentStatus[] = ["pending", "confirmed", "completed"];

/** Three marks that fill up as the appointment moves forward. */
export function StatusSteps({ status }: { status: AppointmentStatus }) {
  const reached = STATUS_ORDER.indexOf(status);
  return (
    <span className="flex items-center gap-2">
      <span className="flex gap-1" aria-hidden="true">
        {STATUS_ORDER.map((step, i) => (
          <span key={step} className={`h-2.5 w-4 ${i <= reached ? "bg-ink" : "bg-line"}`} />
        ))}
      </span>
      <span className="font-bold capitalize">{status}</span>
    </span>
  );
}
