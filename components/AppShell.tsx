"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOps } from "./OpsProvider";
import { Wordmark } from "./Wordmark";
import { SignOutButton } from "./SignOutButton";
import { RaceStatusBanner } from "./RaceStatusBanner";
import { DispatchAlert, SoundToggle } from "./DispatchAlert";
import { Button } from "./ui/Button";
import { Dot } from "./ui/Chip";
import { unitName } from "@/lib/format";
import { HUE } from "@/lib/tone";

const NAV = [
  { href: "/", label: "Dispatch" },
  { href: "/roster", label: "Roster" },
  { href: "/map", label: "Map" },
  { href: "/log", label: "Log" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { me, connection, toast, dismissToast, setMyDuty } = useOps();
  const pathname = usePathname();

  const nav = me?.role === "admin" ? [...NAV, { href: "/admin", label: "Admin" }] : NAV;
  const onDuty = me?.duty_status !== "off_duty";
  const dispatched = me?.duty_status === "dispatched";

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-ops-border bg-ops-bg/90 backdrop-blur-md">
        <div className="ops-container flex items-center gap-3 py-2.5">
          <Link
            href="/"
            className="flex min-h-11 shrink-0 items-center rounded-sm transition-opacity hover:opacity-80"
          >
            <Wordmark />
          </Link>

          <span
            title={
              connection === "live"
                ? "Live"
                : connection === "down"
                  ? "Connection lost — reconnecting"
                  : "Connecting"
            }
            className="flex shrink-0 items-center"
          >
            <Dot
              color={
                connection === "live"
                  ? HUE.success
                  : connection === "down"
                    ? HUE.danger
                    : HUE.caution
              }
              pulse={connection !== "live"}
            />
          </span>

          <div className="ml-auto flex items-center gap-2">
            <SoundToggle className="shrink-0" />

            {/* Three states in one control, so it has to read as three things:
                on duty is affirmative green, off duty is a quiet outline, and
                "On Call" is neither — it is the system telling you it is not
                yours to change right now. */}
            <Button
              variant={dispatched ? "tone" : onDuty ? "tone" : "outline"}
              tone={dispatched ? HUE.warning : HUE.success}
              onClick={() => setMyDuty(onDuty ? "off_duty" : "available")}
              disabled={dispatched}
            >
              {dispatched ? "On Call" : onDuty ? "On Duty" : "Off Duty"}
            </Button>

            <SignOutButton className="hidden sm:inline-flex" />
          </div>
        </div>

        {/* Tabs, with the current one marked by a rule rather than a filled
            pill — on a board that is already full of coloured chips, one more
            filled shape competes with the calls instead of orienting you. */}
        <nav
          aria-label="Sections"
          className="ops-container flex gap-1 overflow-x-auto"
        >
          {nav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-11 shrink-0 items-center rounded-t-sm px-3 text-sm font-semibold tracking-tight
                  transition-ui
                  after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full
                  after:transition-ui ${
                    active
                      ? "text-ops-text after:bg-ops-accent"
                      : "text-ops-muted after:bg-transparent hover:bg-ops-surface hover:text-ops-text"
                  }`}
              >
                {item.label}
              </Link>
            );
          })}

          <span className="ml-auto hidden shrink-0 items-center pr-1 font-mono text-xs text-ops-dim sm:flex">
            {me ? unitName(me) : ""}
          </span>
        </nav>

        <RaceStatusBanner />
      </header>

      <main className="ops-container py-4">{children}</main>

      <DispatchAlert />

      {/* Announced, but never focus-stealing: a marshal mid-typing should not
          lose the caret because a call closed somewhere else on the board. */}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-28 z-50 md:bottom-6"
      >
        {toast && (
          <button
            onClick={dismissToast}
            className="pointer-events-auto mx-auto flex w-full max-w-md items-start gap-3
              rounded-lg border border-medical/40 bg-ops-surface/95 px-4 py-3 text-left
              text-sm text-ops-text shadow-popover backdrop-blur-md
              transition-ui hover:border-medical/60"
          >
            <Dot color={HUE.danger} className="mt-1.5" />
            <span className="min-w-0 flex-1">
              {toast}
              <span className="ml-2 text-xs text-ops-dim">(tap to dismiss)</span>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
