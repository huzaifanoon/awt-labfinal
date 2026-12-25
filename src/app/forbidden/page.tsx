import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Staff only" };

export default function ForbiddenPage() {
  return (
    <div className="shell pt-16">
      <h1 className="text-3xl sm:text-4xl">This desk is for clinic staff.</h1>
      <p className="mt-3 max-w-md text-lg text-ink-soft">
        Your account does not have the staff role. You can still see and book your own appointments.
      </p>
      <Link href="/dashboard" className="btn mt-7">
        Go to my appointments
      </Link>
    </div>
  );
}
