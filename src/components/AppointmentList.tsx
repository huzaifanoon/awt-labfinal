"use client";

import { useQuery } from "@tanstack/react-query";
import { StatusSteps } from "@/components/StatusSteps";
import { OPTIMISTIC_PREFIX } from "@/hooks/useCreateAppointment";
import { getMyAppointments } from "@/lib/client";
import { departmentColor } from "@/lib/departments";
import { formatDay, formatTime } from "@/lib/format";

export function AppointmentList() {
  const { data, error, isPending, refetch } = useQuery({ queryKey: ["appointments"], queryFn: getMyAppointments });

  if (isPending) {
    return (
      <div role="status" className="grid gap-1.5">
        <p className="sr-only">Loading your appointments…</p>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 bg-white/70 motion-safe:animate-pulse" />
        ))}
      </div>
    );
  }

  if (error && !data) {
    return (
      <div role="alert" className="alert">
        <p className="font-bold">Your appointments could not be loaded.</p>
        <p>{error.message}</p>
        <button type="button" className="btn-outline mt-4" onClick={() => refetch()}>
          Try again
        </button>
      </div>
    );
  }

  if (!data?.length) {
    return (
      <div className="bg-white p-6">
        <p className="text-lg font-bold">No appointments yet.</p>
        <p className="mt-1 text-ink-soft">Choose a slot in the form and it will show up here.</p>
      </div>
    );
  }

  return (
    <ul aria-label="Your appointments" className="grid gap-1.5">
      {data.map(({ id, reason, status, resource }) => {
        const saving = id.startsWith(OPTIMISTIC_PREFIX);
        return (
          <li
            key={id}
            className={`grid gap-x-5 gap-y-2 border-l-8 bg-white px-5 py-4 sm:grid-cols-[6rem_1fr_auto] ${saving ? "opacity-70" : ""}`}
            style={{ borderColor: departmentColor(resource.department) }}
          >
            <p className="tabular-nums">
              <span className="block text-2xl leading-none font-extrabold">{formatTime(resource.startsAt)}</span>
              <span className="text-sm text-ink-soft">{formatDay(resource.startsAt)}</span>
            </p>
            <div className="min-w-0">
              <p className="text-lg leading-tight font-bold">{resource.clinician}</p>
              <p className="text-ink-soft">
                {resource.department}, room {resource.room}
              </p>
              <p className="mt-1 break-words">{reason}</p>
            </div>
            <div>{saving ? <span className="font-bold">Saving…</span> : <StatusSteps status={status} />}</div>
          </li>
        );
      })}
    </ul>
  );
}
