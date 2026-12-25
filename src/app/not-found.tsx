import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="shell pt-16">
      <p className="inline-block bg-ink px-4 pt-3 pb-1.5 text-5xl font-extrabold text-sign tabular-nums">404</p>
      <h1 className="mt-6 text-3xl sm:text-4xl">There is no room behind this door.</h1>
      <p className="mt-3 max-w-md text-lg text-ink-soft">
        The page or clinic slot you asked for does not exist. Check the link, or start again from the full list.
      </p>
      <Link href="/resources" className="btn mt-7">
        See all clinic slots
      </Link>
    </div>
  );
}
