import type { ComponentPropsWithoutRef, CSSProperties } from "react";
import { cx } from "./cx";
import { HUE, tone as toneVars } from "@/lib/tone";
import { Button, type ButtonProps, type ButtonSize } from "./Button";

/**
 * Small labels and the one-of-many chip.
 *
 * The "selected chip, otherwise outlined chip" pattern was written out six
 * separate times on the old board — call status, incident type, race state,
 * admin role, track picker and map mode — with a different padding and text
 * size each time, which is why the same idea read as four different controls
 * depending on which screen you were on.
 */

export interface ToggleChipProps extends Omit<ButtonProps, "variant"> {
  /** Drives the whole appearance. Also mirrored to `aria-pressed`. */
  selected: boolean;
  /** Hue to wear when selected. Falls back to the brand accent. */
  tone?: string;
}

export function ToggleChip({
  selected,
  tone,
  size = "md",
  className,
  ...rest
}: ToggleChipProps) {
  return (
    <Button
      variant={selected ? "tone" : "outline"}
      tone={tone ?? HUE.brand}
      size={size}
      aria-pressed={selected}
      className={className}
      {...rest}
    />
  );
}

/**
 * A status label you cannot click: call status, race state, role.
 *
 * Carries a dot as well as a tint, so the state is still legible to someone
 * who cannot separate the hues — colour is never the only signal here.
 */
export function Pill({
  tone,
  dot = false,
  className,
  children,
  style,
  ...rest
}: ComponentPropsWithoutRef<"span"> & {
  tone: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-sm border px-2 py-1",
        "border-[var(--tone-edge)] bg-[var(--tone-tint)] text-[var(--tone-fg)]",
        "text-2xs font-bold tracking-wide uppercase",
        className
      )}
      style={{ ...toneVars(tone), ...style } as CSSProperties}
      {...rest}
    >
      {dot && <Dot />}
      {children}
    </span>
  );
}

/**
 * A neutral label for a value rather than a state — a unit name in the log, a
 * count, a coordinate.
 */
export function Tag({
  className,
  ...rest
}: ComponentPropsWithoutRef<"span">) {
  return (
    <span
      className={cx(
        "inline-flex items-center rounded-xs border border-ops-border",
        "bg-ops-raised px-1.5 py-0.5 text-2xs font-semibold text-ops-muted",
        className
      )}
      {...rest}
    />
  );
}

/**
 * The status dot.
 *
 * Decorative on purpose: it is always next to the words it is colouring, and a
 * screen reader reading "green circle, Available" twice helps nobody. When a
 * dot has no text beside it, the control around it carries the name.
 *
 * `color` is optional so the dot can inherit `--tone` from a parent Pill.
 */
export function Dot({
  color,
  pulse = false,
  className,
  style,
  ...rest
}: ComponentPropsWithoutRef<"span"> & {
  color?: string;
  /** For states that are happening right now — race live, connecting. */
  pulse?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-block size-2 shrink-0 rounded-full bg-[var(--tone,currentColor)]",
        pulse && "animate-pulse-slow",
        className
      )}
      style={
        color ? ({ ...toneVars(color), ...style } as CSSProperties) : style
      }
      {...rest}
    />
  );
}

/** Re-exported so a screen can size a chip row without importing Button too. */
export type { ButtonSize };
