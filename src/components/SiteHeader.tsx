import Link from "next/link";
import { NavLinks } from "@/components/NavLinks";

export function SiteHeader() {
  return (
    <header className="bg-ink text-white">
      <div className="shell flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-3">
        <Link href="/" className="flex items-center gap-3">
          <svg viewBox="0 0 32 32" className="size-9" aria-hidden="true">
            <rect width="32" height="32" rx="3" fill="#f2b233" />
            <path d="M9 26V15a5 5 0 0 1 5-5h9" fill="none" stroke="#17324d" strokeWidth="4" />
            <path d="m18 4 7 6-7 6" fill="none" stroke="#17324d" strokeWidth="4" />
          </svg>
          <span className="pt-1 text-xl font-extrabold tracking-tight">Sehat Desk</span>
        </Link>
        <NavLinks />
      </div>
    </header>
  );
}
