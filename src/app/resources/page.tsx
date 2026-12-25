import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { ResourceCard } from "@/components/ResourceCard";
import { apiFetch } from "@/lib/api";
import { CORRELATION_HEADER } from "@/lib/correlation";
import { logger } from "@/lib/logger";
import type { SlotPage } from "@/types";

export const metadata: Metadata = { title: "Clinic slots" };

// SSR: search and availability must be fresh on every request.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 6;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";

function listUrl(q: string, page: number) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (page > 1) params.set("page", String(page));
  return params.size ? `/resources?${params}` : "/resources";
}

export default async function ResourcesPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const q = first(query.q).trim().slice(0, 80);
  const page = Math.max(1, Math.min(10_000, Number.parseInt(first(query.page), 10) || 1));

  const correlationId = (await headers()).get(CORRELATION_HEADER) ?? undefined;
  const { data: slots, meta } = await apiFetch<SlotPage>(
    `/resources?${new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), q })}`,
    { cache: "no-store", correlationId, log: logger.child({ correlationId }) },
  );

  return (
    <div className="shell pt-10">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="text-3xl sm:text-4xl">Clinic slots</h1>
          <p className="mt-2 text-ink-soft" role="status">
            {meta.total} {meta.total === 1 ? "slot" : "slots"}
            {q && ` for “${q}”`}
          </p>
        </div>
        <form action="/resources" role="search" className="flex w-full gap-2 sm:w-auto">
          <label htmlFor="q" className="sr-only">
            Search by doctor, department or room
          </label>
          <input
            key={q}
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={80}
            placeholder="Doctor, department or room"
            className="field sm:w-72"
          />
          <button className="btn">Search</button>
        </form>
      </div>

      {slots.length > 0 ? (
        <ul className="mt-8 grid gap-1.5">
          {slots.map((slot) => (
            <li key={slot.id}>
              <ResourceCard slot={slot} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 bg-white px-6 py-12">
          <p className="text-lg font-bold">No slots found here.</p>
          <p className="mt-1 text-ink-soft">Try a department such as Dental or Eye, or see the full list.</p>
          <Link href="/resources" className="btn-outline mt-5">
            Show all slots
          </Link>
        </div>
      )}

      {meta.totalPages > 1 && slots.length > 0 && (
        <nav aria-label="Pages" className="mt-6 flex items-center justify-between gap-4">
          {page > 1 ? (
            <Link href={listUrl(q, page - 1)} className="btn-outline">
              Previous
            </Link>
          ) : (
            <span className="w-24" />
          )}
          <p className="tabular-nums">
            Page {meta.page} of {meta.totalPages}
          </p>
          {page < meta.totalPages ? (
            <Link href={listUrl(q, page + 1)} className="btn-outline">
              Next
            </Link>
          ) : (
            <span className="w-24" />
          )}
        </nav>
      )}
    </div>
  );
}
