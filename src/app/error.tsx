"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <div className="shell pt-16">
      <h1 className="text-3xl sm:text-4xl">We could not load this page.</h1>
      <p className="mt-3 max-w-md text-lg text-ink-soft">
        The booking service did not answer. Your appointments are safe. Please try again in a moment.
      </p>
      <button
        type="button"
        className="btn mt-7"
        onClick={() =>
          startTransition(() => {
            router.refresh();
            reset();
          })
        }
      >
        Try again
      </button>
    </div>
  );
}
