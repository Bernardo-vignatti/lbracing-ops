"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useOps } from "./OpsProvider";
import { Wordmark } from "./Wordmark";
import { SignOutButton } from "./SignOutButton";
import { RaceStatusBanner } from "./RaceStatusBanner";
import { DispatchAlert, SoundToggle } from "./DispatchAlert";
import { unitName } from "@/lib/format";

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

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-ops-border bg-ops-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link href="/" className="shrink-0">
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
            className={`h-2 w-2 shrink-0 rounded-full ${
              connection === "live"
                ? "bg-clear"
                : connection === "down"
                  ? "bg-medical"
                  : "bg-sc animate-pulse"
            }`}
          />

          <div className="ml-auto flex items-center gap-2">
            <SoundToggle />
            <button
              onClick={() => setMyDuty(onDuty ? "off_duty" : "available")}
              disabled={me?.duty_status === "dispatched"}
              className={`rounded-lg px-3 py-2 text-sm font-bold transition active:scale-95 disabled:opacity-60 ${
                onDuty
                  ? "bg-clear/15 text-clear"
                  : "border border-ops-border text-ops-muted"
              }`}
            >
              {me?.duty_status === "dispatched"
                ? "On Call"
                : onDuty
                  ? "On Duty"
                  : "Off Duty"}
            </button>
            <SignOutButton className="hidden rounded-lg border border-ops-border px-3 py-2 text-sm font-medium text-ops-muted transition hover:text-ops-text sm:block" />
          </div>
        </div>

        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">
          {nav.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  active
                    ? "bg-ops-raised text-ops-text"
                    : "text-ops-muted hover:text-ops-text"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <span className="ml-auto hidden shrink-0 self-center pr-1 text-xs text-ops-muted sm:block">
            {me ? unitName(me) : ""}
          </span>
        </nav>

        <RaceStatusBanner />
      </header>

      <main className="mx-auto max-w-6xl px-4 py-4">{children}</main>

      <DispatchAlert />

      {toast && (
        <button
          onClick={dismissToast}
          className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-md rounded-xl border border-medical/40 bg-medical/15 px-4 py-3 text-left text-sm text-ops-text backdrop-blur md:bottom-6"
        >
          {toast}
          <span className="ml-2 text-ops-muted">(tap to dismiss)</span>
        </button>
      )}
    </div>
  );
}
