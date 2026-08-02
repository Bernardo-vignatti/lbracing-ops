"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { Wordmark } from "@/components/Wordmark";

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [callsign, setCallsign] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);

    const supabase = createClient();

    if (mode === "signup") {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName || email.split("@")[0],
            callsign: callsign || null,
          },
        },
      });

      if (error) {
        setError(error.message);
        setBusy(false);
        return;
      }

      // With email confirmation enabled there is no session yet — tell them to
      // check their inbox instead of bouncing them into a dead redirect.
      if (!data.session) {
        setNotice("Account created. Check your email to confirm, then sign in.");
        setMode("signin");
        setBusy(false);
        return;
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(error.message);
        setBusy(false);
        return;
      }
    }

    router.replace(params.get("next") || "/");
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Wordmark size="lg" />
          <p className="mt-3 text-sm text-ops-muted">
            Race control &amp; dispatch
          </p>
        </div>

        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-ops-border bg-ops-surface p-5"
        >
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl bg-ops-bg p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                className={`rounded-lg py-2 text-sm font-semibold transition ${
                  mode === m
                    ? "bg-ops-raised text-ops-text"
                    : "text-ops-muted hover:text-ops-text"
                }`}
              >
                {m === "signin" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>

          {mode === "signup" && (
            <>
              <Field
                label="Display name"
                value={displayName}
                onChange={setDisplayName}
                placeholder="Alex Carter"
                autoComplete="name"
              />
              <Field
                label="Callsign (optional)"
                value={callsign}
                onChange={setCallsign}
                placeholder="TSS-1"
              />
            </>
          )}

          <Field
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
          <Field
            label="Password"
            type="password"
            value={password}
            onChange={setPassword}
            placeholder="••••••••"
            autoComplete={
              mode === "signup" ? "new-password" : "current-password"
            }
            required
          />

          {error && (
            <p className="mt-3 rounded-lg bg-medical/10 px-3 py-2 text-sm text-medical">
              {error}
            </p>
          )}
          {notice && (
            <p className="mt-3 rounded-lg bg-clear/10 px-3 py-2 text-sm text-clear">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-5 w-full rounded-xl bg-ops-accent py-3.5 text-base font-bold text-white transition active:scale-[0.98] disabled:opacity-50"
          >
            {busy
              ? "Working…"
              : mode === "signin"
                ? "Sign In"
                : "Create Account"}
          </button>

          {mode === "signup" && (
            <p className="mt-4 text-center text-xs leading-relaxed text-ops-muted">
              New accounts start with no access. An admin assigns your team
              before you can see the board.
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  ...rest
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
}) {
  return (
    <label className="mb-3 block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ops-muted">
        {label}
      </span>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-ops-border bg-ops-bg px-3.5 py-3 text-base outline-none transition focus:border-ops-accent"
        {...rest}
      />
    </label>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
