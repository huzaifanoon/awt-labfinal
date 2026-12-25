import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Availability } from "@/components/Availability";
import { ApiError, apiFetch } from "@/lib/api";
import { departmentColor } from "@/lib/departments";
import { formatDay, formatTime } from "@/lib/format";
import type { ClinicSlot, SlotPage } from "@/types";

// ISR: served from cache and rebuilt at most once a minute.
export const revalidate = 60;

type Props = { params: Promise<{ id: string }> };

export async function generateStaticParams() {
  try {
    const { data } = await apiFetch<SlotPage>("/resources?limit=100");
    return data.map(({ id }) => ({ id }));
  } catch {
    // The API may be offline during a build. Pages are then created on the first visit.
    return [];
  }
}

const getSlot = cache(async (id: string): Promise<ClinicSlot> => {
  try {
    const { data } = await apiFetch<{ data: ClinicSlot }>(`/resources/${encodeURIComponent(id)}`, {
      next: { revalidate },
    });
    return data;
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slot = await getSlot((await params).id);
  return { title: `${slot.clinician}, ${slot.department}` };
}

export default async function ResourcePage({ params }: Props) {
  const slot = await getSlot((await params).id);
  const facts = [
    ["Day", formatDay(slot.startsAt)],
    ["Time", `${formatTime(slot.startsAt)} to ${formatTime(slot.endsAt)}`],
    ["Room", slot.room],
  ];

  return (
    <div className="shell pt-10">
      <Link href="/resources" className="font-semibold underline underline-offset-4">
        Back to clinic slots
      </Link>
      <article
        className="mt-6 grid border-t-8 bg-white md:grid-cols-[3fr_2fr]"
        style={{ borderColor: departmentColor(slot.department) }}
      >
        <div className="p-6 sm:p-10">
          <p className="font-bold text-ink-soft">{slot.department}</p>
          <h1 className="mt-1 text-3xl sm:text-4xl">{slot.clinician}</h1>
          <p className="mt-4 max-w-md text-lg">{slot.about}</p>
          <div className="mt-8 flex flex-wrap items-center gap-6">
            {slot.available ? (
              <Link href={`/dashboard?slot=${slot.id}`} className="btn">
                Book this slot
              </Link>
            ) : (
              <Link href={`/resources?q=${encodeURIComponent(slot.department)}`} className="btn-outline">
                See other {slot.department} slots
              </Link>
            )}
            <Availability available={slot.available} />
          </div>
        </div>
        <dl className="grid content-center gap-6 bg-ink p-6 text-white sm:p-10">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="text-white/80">{label}</dt>
              <dd className="text-2xl font-extrabold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </article>
    </div>
  );
}
