import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { getAuth } from "@/lib/auth";

export const metadata: Metadata = { title: "My appointments" };

type Props = { searchParams: Promise<{ slot?: string | string[] }> };

export default async function DashboardPage({ searchParams }: Props) {
  const user = await getAuth();
  if (!user) redirect("/login?callbackUrl=/dashboard");
  if (user.role === "staff") redirect("/staff"); // staff have no appointments of their own
  const { slot } = await searchParams;

  return (
    <div className="shell pt-10">
      <h1 className="text-3xl sm:text-4xl">My appointments</h1>
      <Dashboard initialSlotId={typeof slot === "string" ? slot : ""} />
    </div>
  );
}
