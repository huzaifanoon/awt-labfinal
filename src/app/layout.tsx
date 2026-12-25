import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/overpass";
import { Providers } from "@/components/Providers";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sehat Desk: campus clinic appointments", template: "%s | Sehat Desk" },
  description: "Find an open slot at the campus clinic and book your appointment.",
  authors: [{ name: "Muhammad Huzaifa" }],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <Providers>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <SiteFooter />
        </Providers>
      </body>
    </html>
  );
}
