import type { ComponentPropsWithoutRef, CSSProperties } from "react";
import { cx } from "./cx";
import { tone as toneVars } from "@/lib/tone";

/**
 * The one button.
 *
 * The board had this control written out by hand in about twenty places, each
 * with its own padding, radius, text size and disabled opacity — three
 * different opacities, in fact, on three buttons that meant the same thing.
 * Everything here is presentation: the component takes the same `onClick`,
 * `disabled`, `title` and `type` a `<button>` always took and passes them
 * straight through.
 *
 * Variants, and when each one is right:
 *
 *   primary     the single most important action on the screen. One per view.
 *   inverse     louder than primary, and only for the dispatch alert.
 *   secondary   a real action that is not the point of the screen.
 *   outline     the unselected half of a set — status chips, type chips, roles.
 *   ghost       an action that should not draw the eye until looked for.
 *   danger      destructive, and visually separated from anything next to it.
 *   tone        the selected half of a set, carrying an incident/status hue.
 *   toneSolid   a filled call to action in an incident hue.
 *
 * `tone` and `toneSolid` take the hue as a prop and derive tint, border, text
 * and ink from it in `lib/tone.ts`, so a chip is guaranteed to clear AA no
 * matter which of the nine hues it is handed.
 */

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger"
  | "inverse"
  | "tone"
  | "toneSolid";

/**
 * Every size except `iconSm` is 44px tall. `sm` is not a smaller target — it is
 * a *tighter* one: 12px type and less horizontal padding, so a row of status
 * chips stays compact without any of them becoming hard to hit. An audit of the
 * running board caught these at 36px, which clears WCAG 2.5.8's 24px minimum
 * but not the floor this product needs — mis-tapping "Closed" instead of "On
 * Scene" on a phone at a trackside is a real cost.
 *
 * `iconSm` is the one exception, reserved for controls that duplicate a gesture
 * the user already has: the map zoom buttons, where pinch and wheel do the same
 * job. That is 2.5.8's equivalent-control exception, not an oversight.
 */
export type ButtonSize = "sm" | "md" | "lg" | "block" | "icon" | "iconSm";

const BASE =
  "inline-flex select-none items-center justify-center gap-2 rounded-md " +
  "font-semibold tracking-tight " +
  "transition-ui " +
  "enabled:active:scale-[0.97] " +
  "disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-[0.6]";

const VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-ops-accent text-ops-bg enabled:hover:brightness-110 " +
    "enabled:active:brightness-95",
  secondary:
    "border border-ops-border bg-ops-raised text-ops-text " +
    "enabled:hover:border-ops-strong enabled:hover:bg-ops-elevated",
  outline:
    "border border-ops-border text-ops-muted " +
    "enabled:hover:border-ops-strong enabled:hover:bg-ops-raised " +
    "enabled:hover:text-ops-text",
  ghost:
    "text-ops-muted enabled:hover:bg-ops-raised enabled:hover:text-ops-text",
  danger:
    "border border-medical/40 bg-medical/10 text-medical-fg " +
    "enabled:hover:border-medical/60 enabled:hover:bg-medical/20",
  inverse:
    "bg-ops-text text-ops-bg enabled:hover:brightness-95 " +
    "enabled:active:brightness-90",
  tone:
    "border border-[var(--tone-edge)] bg-[var(--tone-tint)] " +
    "text-[var(--tone-fg)] enabled:hover:bg-[var(--tone-tint-lift)]",
  toneSolid:
    "bg-[var(--tone)] text-[var(--tone-on)] enabled:hover:brightness-110 " +
    "enabled:active:brightness-95",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "min-h-11 px-2.5 text-xs",
  md: "min-h-11 px-3 text-sm",
  lg: "min-h-12 px-4 text-base",
  block: "w-full min-h-12 px-4 text-sm",
  icon: "min-h-11 w-11",
  iconSm: "min-h-9 w-9",
};

export interface ButtonProps extends ComponentPropsWithoutRef<"button"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** Hex hue for the `tone` and `toneSolid` variants. Ignored otherwise. */
  tone?: string;
}

export function Button({
  variant = "secondary",
  size = "md",
  tone,
  className,
  style,
  type = "button",
  ...rest
}: ButtonProps) {
  const toned = variant === "tone" || variant === "toneSolid";

  return (
    <button
      type={type}
      className={cx(BASE, VARIANTS[variant], SIZES[size], className)}
      style={
        toned && tone
          ? ({ ...toneVars(tone), ...style } as CSSProperties)
          : style
      }
      {...rest}
    />
  );
}

/**
 * A square button whose whole label is an icon.
 *
 * `label` is not optional, because an icon on its own says nothing to a screen
 * reader and this board has a mute toggle, a close button and three map
 * controls that are exactly that.
 */
export interface IconButtonProps extends Omit<ButtonProps, "size" | "children"> {
  label: string;
  size?: "sm" | "md";
  children: React.ReactNode;
}

export function IconButton({
  label,
  size = "md",
  variant = "ghost",
  className,
  children,
  ...rest
}: IconButtonProps) {
  return (
    <Button
      variant={variant}
      size={size === "sm" ? "iconSm" : "icon"}
      aria-label={label}
      title={rest.title ?? label}
      className={className}
      {...rest}
    >
      {children}
    </Button>
  );
}
