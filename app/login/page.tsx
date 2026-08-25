"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/client";
import { Wordmark } from "@/components/Wordmark";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Field";
import { Panel } from "@/components/ui/Surface";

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

        <Panel as="form" onSubmit={onSubmit} className="p-5">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-md border border-ops-line bg-ops-bg p-1">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMode(m);
                  setError(null);
                }}
                aria-pressed={mode === m}
                className={`min-h-11 rounded-sm text-sm font-semibold
                  transition-ui ${
                    mode === m
                      ? "bg-ops-raised text-ops-text shadow-raised"
                      : "text-ops-muted hover:text-ops-text"
                  }`}
              >
                {m === "signin" ? "Sign In" : "Sign Up"}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {mode === "signup" && (
              <>
                <Field label="Display name">
                  <Input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Carter"
                    autoComplete="name"
                  />
                </Field>
                <Field label="Callsign (optional)">
                  <Input
                    value={callsign}
                    onChange={(e) => setCallsign(e.target.value)}
                    placeholder="TSS-1"
                  />
                </Field>
              </>
            )}

            <Field label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </Field>
            <Field label="Password">
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={
                  mode === "signup" ? "new-password" : "current-password"
                }
                required
              />
            </Field>
          </div>

          {/* Announced the moment it appears — a failed sign-in used to be a
              silent colour change for anyone using a screen reader. */}
          {error && (
            <p
              role="alert"
              className="mt-3 rounded-sm border border-medical/40 bg-medical/10 px-3 py-2.5 text-sm text-medical-fg"
            >
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="mt-3 rounded-sm border border-clear/40 bg-clear/10 px-3 py-2.5 text-sm text-clear-fg"
            >
              {notice}
            </p>
          )}

          {/* Dark ink on the brand red, not white: white sits at 3.65:1 on
              #ff2d55 and fails AA. */}
          <Button
            variant="primary"
            size="block"
            type="submit"
            disabled={busy}
            className="mt-5 text-base font-bold"
          >
            {busy
              ? "Working…"
              : mode === "signin"
                ? "Sign In"
                : "Create Account"}
          </Button>

          {mode === "signup" && (
            <p className="mt-4 text-center text-xs leading-relaxed text-ops-muted">
              New accounts start with no access. An admin assigns your team
              before you can see the board.
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
