"use client";

import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState, type FormEvent } from "react";

/** Only allows paths of this site, so a crafted link cannot send the user elsewhere. */
function safePath(target: string | null): string {
  try {
    const url = new URL(target ?? "/dashboard", window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search : "/dashboard";
  } catch {
    return "/dashboard";
  }
}

export function LoginForm() {
  const callbackUrl = useSearchParams().get("callbackUrl");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError("");
    setBusy(true);
    const result = await signIn("credentials", {
      username: form.get("username"),
      password: form.get("password"),
      redirect: false,
    }).catch(() => undefined);
    if (result?.ok) {
      // A full page load, because the router may still hold the redirect it prefetched while logged out.
      window.location.assign(safePath(callbackUrl));
      return;
    }
    setBusy(false);
    setError(
      result?.error === "CredentialsSignin"
        ? "Wrong username or password."
        : "The login service is not responding. Please try again in a moment.",
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} className="mt-7 grid gap-5">
      <div>
        <label htmlFor="username" className="mb-1.5 block font-bold">
          Username
        </label>
        <input id="username" name="username" required autoComplete="username" autoCapitalize="none" className="field" />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block font-bold">
          Password
        </label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="field" />
      </div>
      {error && (
        <p role="alert" className="alert">
          {error}
        </p>
      )}
      <button className="btn" disabled={busy}>
        {busy ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}
