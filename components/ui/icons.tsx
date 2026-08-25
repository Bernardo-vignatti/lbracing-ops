/**
 * The icon set.
 *
 * Inline SVG rather than emoji, because emoji are whatever the operating
 * system decides they are: 🔔 is gold on iOS, flat grey on Windows, a
 * different silhouette on Android, and none of them take a colour token. On a
 * board where colour carries meaning that is not a small thing.
 *
 * Inline rather than an icon package, because the whole set is nine glyphs and
 * this project's dependency list is worth keeping at five.
 *
 * House rules, so the set stays coherent as it grows:
 *   - 24×24 box, 1.75 stroke, round caps and joins, no fills
 *   - `currentColor` only — an icon takes the colour of the text beside it
 *   - decorative by default: `aria-hidden`, never focusable. An icon-only
 *     control carries its name on the button, not on the glyph.
 */

type IconProps = {
  /** Pixel size of the square box. Matches the text it sits beside. */
  size?: number;
  className?: string;
};

function Icon({
  size = 20,
  className = "",
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}

/** Folded track map — the "pick a location on the map" affordance. */
export function MapIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9 4 3 6.5v13L9 17l6 3 6-2.5v-13L15 7Z" />
      <path d="M9 4v13" />
      <path d="M15 7v13" />
    </Icon>
  );
}

/** Alert sound on. */
export function BellIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M18 8.5a6 6 0 1 0-12 0c0 6.5-2.5 8-2.5 8h17S18 15 18 8.5Z" />
      <path d="M13.9 20a2.2 2.2 0 0 1-3.8 0" />
    </Icon>
  );
}

/** Alert sound muted. */
export function BellSlashIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M18 8.5a6 6 0 0 0-9.2-5.1" />
      <path d="M6.2 6.4A6 6 0 0 0 6 8.5c0 6.5-2.5 8-2.5 8h13" />
      <path d="M13.9 20a2.2 2.2 0 0 1-3.8 0" />
      <path d="m3.5 3.5 17 17" />
    </Icon>
  );
}

/** Waiting on someone else — the pending-approval screen. */
export function HourglassIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M7 3h10M7 21h10" />
      <path d="M8 3v3.6a4 4 0 0 0 1.6 3.2L12 12l-2.4 2.2A4 4 0 0 0 8 17.4V21" />
      <path d="M16 3v3.6a4 4 0 0 1-1.6 3.2L12 12l2.4 2.2a4 4 0 0 1 1.6 3.2V21" />
    </Icon>
  );
}

/** Dismiss — modals, sheets. */
export function XIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m6 6 12 12M18 6 6 18" />
    </Icon>
  );
}

/** Zoom in. */
export function PlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  );
}

/** Zoom out. */
export function MinusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M5 12h14" />
    </Icon>
  );
}

/** Reset the map view to fit. */
export function FitIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 4h5v5M9 4H4v5M15 20h5v-5M9 20H4v-5" />
    </Icon>
  );
}

/** Disclosure arrow — collapsed sections, expandable rows. */
export function ChevronIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="m9 6 6 6-6 6" />
    </Icon>
  );
}
