"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { STATUS_ORDER, StatusSteps } from "@/components/StatusSteps";
import { request } from "@/lib/client";
import { departmentColor } from "@/lib/departments";
import { formatDay, formatTime } from "@/lib/format";
import type { AppointmentStatus, StaffAppointment } from "@/types";

const actionLabel: Partial<Record<AppointmentStatus, string>> = {
  confirmed: "Confirm",
  completed: "Mark completed",
};

export function StaffTable({ appointments }: { appointments: StaffAppointment[] }) {
  const router = useRouter();
  const change = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AppointmentStatus }) =>
      request(`/api/staff/bookings/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }),
    onSettled: () => router.refresh(), // the Server Component reads the list again
  });

  return (
    <>
      {change.error && (
        <p role="alert" className="alert mt-6">
          {change.error.message}
        </p>
      )}
      <div className="mt-8 overflow-x-auto bg-white">
        <table className="w-full min-w-3xl border-separate border-spacing-0 text-left">
          <thead className="bg-ink text-white">
            <tr>
              {["Slot", "Student", "Reason", "Status", "Next step"].map((heading) => (
                <th key={heading} scope="col" className="px-4 pt-3 pb-2 font-bold">
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {appointments.map(({ id, student, reason, status, resource }) => {
              const next = status === "cancelled" ? undefined : STATUS_ORDER[STATUS_ORDER.indexOf(status) + 1];
              return (
                <tr key={id} className="align-top [&:not(:last-child)>td]:border-b [&>td]:border-b-line">
                  <td className="border-l-8 px-4 py-4" style={{ borderLeftColor: departmentColor(resource.department) }}>
                    <span className="block font-bold tabular-nums">
                      {formatDay(resource.startsAt)}, {formatTime(resource.startsAt)}
                    </span>
                    <span className="text-ink-soft">{resource.clinician}</span>
                  </td>
                  <td className="px-4 py-4">{student}</td>
                  <td className="max-w-64 px-4 py-4 break-words">{reason}</td>
                  <td className="px-4 py-4">
                    <StatusSteps status={status} />
                  </td>
                  <td className="px-4 py-2.5">
                    {next ? (
                      <button
                        type="button"
                        className="btn-outline whitespace-nowrap"
                        disabled={change.isPending}
                        onClick={() => change.mutate({ id, status: next })}
                      >
                        {actionLabel[next]}
                      </button>
                    ) : (
                      <span className="inline-block py-1.5 text-ink-soft">Done</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
