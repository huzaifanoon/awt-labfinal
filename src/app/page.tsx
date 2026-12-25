import Link from "next/link";
import { departments } from "@/lib/departments";

// SSG: built once, the same for everyone.
export const dynamic = "force-static";

const ROW = 72;
const HEIGHT = ROW * departments.length;

/** Coloured floor lines, like the ones that lead to each department in a hospital. */
function FloorLines() {
  return (
    <svg viewBox={`0 0 200 ${HEIGHT}`} width="200" height={HEIGHT} aria-hidden="true" className="hidden shrink-0 lg:block">
      {departments.map(({ name, color }, i) => {
        const x = 8 + i * 17;
        const y = ROW * i + ROW / 2;
        return (
          <path
            key={name}
            d={`M${x} ${HEIGHT}V${y + 20}a20 20 0 0 1 20 -20H200`}
            fill="none"
            stroke={color}
            strokeWidth="9"
          />
        );
      })}
    </svg>
  );
}

export default function HomePage() {
  return (
    <>
      <section className="border-b border-line bg-white">
        <div className="shell flex flex-col gap-10 pt-12 lg:flex-row lg:items-end lg:gap-6 lg:pt-16">
          <div className="max-w-xl flex-1 lg:self-center lg:pb-16">
            <h1 className="text-4xl leading-[1.08] sm:text-5xl">Book a campus clinic slot before you walk over.</h1>
            <p className="mt-5 max-w-md text-lg text-ink-soft">
              See who is free over the next few days, pick a 20-minute slot, and follow your appointment until the clinic
              confirms it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/resources" className="btn">
                Find a slot
              </Link>
              <Link href="/dashboard" className="btn-outline">
                My appointments
              </Link>
            </div>
          </div>
          <div className="flex">
            <FloorLines />
            <ul className="w-full bg-ink text-white lg:w-96">
              {departments.map(({ name, room, helps, color }) => (
                <li key={name} className="border-b border-white/15 last:border-0" style={{ height: ROW }}>
                  <Link
                    href={`/resources?q=${name}`}
                    className="flex h-full items-center gap-4 border-l-8 px-4 hover:bg-white/10"
                    style={{ borderColor: color }}
                  >
                    <span className="flex-1">
                      <span className="block text-lg leading-tight font-bold">{name}</span>
                      <span className="text-sm text-white/80">{helps}</span>
                    </span>
                    <span className="text-xl font-extrabold tabular-nums">{room}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="shell grid gap-8 pt-12 md:grid-cols-[1fr_2fr]">
        <h2 className="text-2xl">Before you come</h2>
        <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          <div>
            <dt className="font-bold">Bring your student card</dt>
            <dd className="text-ink-soft">The desk checks it against your appointment.</dd>
          </div>
          <div>
            <dt className="font-bold">Follow your line</dt>
            <dd className="text-ink-soft">Room letters give the floor: G for ground, F for first, S for second.</dd>
          </div>
          <div>
            <dt className="font-bold">One slot, one student</dt>
            <dd className="text-ink-soft">If someone books a slot first, you will be asked to choose another.</dd>
          </div>
          <div>
            <dt className="font-bold">Emergency?</dt>
            <dd className="text-ink-soft">Do not book. Go straight to the clinic or call 1122.</dd>
          </div>
        </dl>
      </section>
    </>
  );
}
