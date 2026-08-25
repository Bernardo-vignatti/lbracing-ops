import type { CSSProperties } from "react";

/**
 * Presentation-only colour derivation.
 *
 * Incident types, call statuses, duty statuses and race states each carry a
 * brand hue in `lib/constants.ts`. That hue is the right colour for a dot, a
 * rule or the track line, but it is *not* the right colour for text: several
 * of them land between 4.0:1 and 4.4:1 against the board's surfaces, just
 * under AA, and putting them on a tint of themselves — which is what the old
 * `${color}26` background did — dropped the worst of them to 3.9:1.
 *
 * So each hue gets a small family derived from it, once, here:
 *
 *   --tone          the hue itself: dots, left rules, map strokes, borders
 *   --tone-tint     the hue at 16% over the panel — a chip or pill background
 *   --tone-tint-lift  the same, opened up for hover
 *   --tone-edge     the hue at 42% — a visible border on a tinted chip
 *   --tone-fg       the hue lifted toward white until it clears AA on --tone-tint
 *   --tone-on       black or white, whichever clears AA on the solid hue
 *
 * The lift is `color-mix(in oklab, hue 76%, white)`, which keeps the hue
 * recognisable — safety-car yellow stays yellow, medical red stays red — while
 * putting the worst pair in the set (crash on crash-tint) at 5.43:1 and the
 * best above 10:1. Those numbers were measured across all nine hues, not
 * estimated; `--color-*-fg` in `app/tokens.css` are the same mixes written out
 * as hex for the cases where the hue is known at author time.
 *
 * There is no business logic here. Nothing in this file knows what an incident
 * is; it takes a colour and returns colours.
 */

/**
 * The semantic hues, by the job they do rather than the thing they name.
 *
 * `lib/constants.ts` stays the source of truth for colours that belong to
 * *data* — an incident type, a call status, a duty state, a race state. This
 * map is for the cases where a control is coloured by what it means rather
 * than by a row: the green on "assign this unit", the blue that marks a unit
 * chip, the amber on a connection that is still coming up.
 *
 * Written as literals rather than `var(--color-…)` because `onSolid` has to do
 * arithmetic on the channels, and a custom property is an opaque string until
 * the browser resolves it. They mirror `app/tokens.css` exactly; change one and
 * change the other.
 */
export const HUE = {
  brand: "#ff2d55",
  caution: "#f5c518",
  danger: "#ef3b3b",
  warning: "#f5811f",
  info: "#3b82f6",
  success: "#22c55e",
  neutral: "#8b93a3",
} as const;

/** WCAG 2.2 relative luminance of a `#rrggbb` string. */
function luminance(hex: string): number {
  const h = hex.replace("#", "");
  const channel = (i: number) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

const contrast = (a: number, b: number) =>
  (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** The board's darkest surface, reused as the "dark ink" option. */
const INK = "#07080b";
const INK_L = luminance(INK);
const PAPER_L = 1;

/**
 * Text colour for a button filled solid with `color`.
 *
 * Every hue on the board reads best with dark ink except crash red, which is
 * exactly dark enough to fail it (4.26:1) and pass with white (4.70:1) — the
 * kind of single exception that is guaranteed to be missed if each button
 * hardcodes `text-black` and moves on, which is what used to happen on the
 * Confirm Dispatch button.
 */
export function onSolid(color: string): string {
  const l = luminance(color);
  return contrast(l, INK_L) >= contrast(l, PAPER_L) ? INK : "#ffffff";
}

/**
 * Just the text colour, for the places that need a lifted hue on its own
 * without a whole tinted surface around it — a duty label in a roster row, the
 * call number beside a dispatched unit. Same mix as `--tone-fg`, so the 76%
 * lives in exactly one place.
 */
export function toneFg(color: string): string {
  return `color-mix(in oklab, ${color} 76%, white)`;
}

/**
 * The custom-property bundle for one hue. Spread onto any element, then style
 * its subtree with `bg-[var(--tone-tint)]`, `text-[var(--tone-fg)]` and so on.
 */
export function tone(color: string): CSSProperties {
  return {
    "--tone": color,
    "--tone-tint": `color-mix(in oklab, ${color} 16%, var(--color-ops-surface))`,
    "--tone-tint-lift": `color-mix(in oklab, ${color} 24%, var(--color-ops-surface))`,
    "--tone-edge": `color-mix(in oklab, ${color} 42%, transparent)`,
    "--tone-fg": toneFg(color),
    "--tone-on": onSolid(color),
  } as CSSProperties;
}
