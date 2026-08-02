import type { Profile } from "./types";

/** Compact elapsed time for call cards: "now", "4m", "1h 12m", "3d". */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const secs = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));
  if (secs < 10) return "now";
  if (secs < 60) return `${secs}s`;

  const mins = Math.floor(secs / 60);
  if (mins < 60) return `${mins}m`;

  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;

  return `${Math.floor(hours / 24)}d`;
}

/** How long a call ran, for the incident log. */
export function duration(startIso: string, endIso: string | null): string {
  if (!endIso) return "—";
  const secs = Math.max(
    0,
    Math.floor(
      (new Date(endIso).getTime() - new Date(startIso).getTime()) / 1000
    )
  );
  const mins = Math.floor(secs / 60);
  if (mins < 1) return `${secs}s`;
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Callsign is the operational name; fall back to something readable. */
export function unitName(p: Profile): string {
  return p.callsign || p.display_name || p.email?.split("@")[0] || "Unknown";
}
