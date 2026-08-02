import type { Role } from "./types";

/**
 * Who may run the deploy system — opening calls, advancing them, assigning
 * units. TSS and RRT are the units being dispatched, so the board is read-only
 * for them; they can still go on/off duty and clear themselves off a call.
 *
 * Mirrors `public.is_dispatcher()` in supabase/schema.sql. RLS is what actually
 * enforces this; the UI just avoids showing buttons that would be rejected.
 */
export function canDispatch(role: Role | null | undefined): boolean {
  return role === "staff" || role === "admin";
}

/**
 * Who may redraw the track map — same crowd that runs the board.
 * Mirrors the `is_dispatcher()` policies on track_layout / map_markers.
 */
export function canEditMap(role: Role | null | undefined): boolean {
  return canDispatch(role);
}

/**
 * Who may declare a race live. Moderator-level only: everyone else reads the
 * banner. Mirrors the `is_admin()` policy on race_status.
 */
export function canSetRaceStatus(role: Role | null | undefined): boolean {
  return role === "admin";
}
