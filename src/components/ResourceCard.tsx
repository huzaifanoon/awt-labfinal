import Link from "next/link";
import { Availability } from "@/components/Availability";
import { departmentColor } from "@/lib/departments";
import { formatDay, formatTime } from "@/lib/format";
import type { ClinicSlot } from "@/types";

export function ResourceCard({ slot }: { slot: ClinicSlot }) {
  return (
    <article
      className="relative grid grid-cols-[5.5rem_1fr] items-center gap-x-4 gap-y-2 border-l-8 bg-white px-4 py-4 hover:bg-[#f8fafb] sm:grid-cols-[7rem_1fr_9rem_6rem] sm:px-6"
      style={{ borderColor: departmentColor(slot.department) }}
    >
      <p className="tabular-nums">
        <span className="block text-2xl leading-none font-extrabold">{formatTime(slot.startsAt)}</span>
        <span className="text-sm text-ink-soft">{formatDay(slot.startsAt)}</span>
      </p>
      <div>
        <h2 className="text-lg leading-tight tracking-normal">
          <Link href={`/resources/${slot.id}`} className="after:absolute after:inset-0 hover:underline">
            {slot.clinician}
          </Link>
        </h2>
        <p className="text-ink-soft">{slot.department}</p>
      </div>
      <p className="text-ink-soft">Room {slot.room}</p>
      <Availability available={slot.available} />
    </article>
  );
}
