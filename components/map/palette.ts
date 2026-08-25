/**
 * Map ink.
 *
 * SVG presentation attributes (`fill="…"`, `stroke="…"`) do not accept
 * `var()`, so the map used to be the one place in the app with raw hexes
 * scattered through it — six of them, still holding the pre-redesign values.
 * These go through the `style` prop instead, which does resolve custom
 * properties, so the track line and the board's wordmark stay the same red
 * without anyone having to remember to change both.
 */
export const MAP_INK = {
  /** Dark casing under every stroke, so lines read over a pale track photo. */
  casing: "var(--color-ops-bg)",
  grid: "var(--color-ops-border)",
  /** The circuit itself. */
  track: "var(--color-ops-accent)",
  /** A dropped pin, and the first vertex of a path. */
  pin: "var(--color-ops-accent)",
  /** Selected pin, the call's location, the start of a track path. */
  active: "var(--color-clear)",
  label: "var(--color-ops-text)",
  activeLabel: "var(--color-clear-fg)",
  vertex: "var(--color-ops-text)",
} as const;
