import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <div className="shell pt-12">
      <div className="mx-auto max-w-md border-t-8 border-sign bg-white p-6 sm:p-10">
        <h1 className="text-3xl">Log in</h1>
        <p className="mt-2 text-ink-soft">Use your campus account to book and follow appointments.</p>
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </div>
  );
}
