"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";

/** Reads the session in the browser, so the shared layout can stay static. */
export function NavLinks() {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: session } = useSession();
  const role = session?.user.role;

  const links = [
    { href: "/resources", label: "Clinic slots" },
    role === "staff"
      ? { href: "/staff", label: "Staff desk" }
      : { href: "/dashboard", label: "My appointments" },
  ];

  return (
    <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-1 sm:gap-x-7">
      {links.map(({ href, label }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`border-b-4 pt-3 pb-2 font-semibold hover:border-sign ${active ? "border-sign" : "border-transparent"}`}
          >
            {label}
          </Link>
        );
      })}
      {session ? (
        <button
          type="button"
          onClick={() => {
            queryClient.clear();
            void signOut({ callbackUrl: "/" });
          }}
          className="cursor-pointer border-b-4 border-transparent pt-3 pb-2 font-semibold hover:border-sign"
        >
          Log out <span className="font-normal opacity-80">({session.user.name})</span>
        </button>
      ) : (
        <Link href="/login" className="rounded-sm bg-sign px-4 pt-2 pb-1.5 font-bold text-ink hover:bg-white">
          Log in
        </Link>
      )}
    </nav>
  );
}
