import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cx } from "./cx";
import { ChevronIcon } from "./icons";

/**
 * Form controls.
 *
 * Two things drive the sizing here.
 *
 * First, 44px minimum height, because this board is used one-handed on a phone
 * in a pit lane and several of the old inputs came in at 38.
 *
 * Second, `text-base sm:text-sm`: iOS Safari zooms the viewport when a field
 * under 16px takes focus. The old layout suppressed that with
 * `maximum-scale=1`, which also took away the user's own pinch-zoom and failed
 * WCAG 1.4.4. Now the fields are 16px where it matters and drop to 14 on
 * pointer-sized screens, so nothing zooms and nothing is locked.
 */

const CONTROL =
  "w-full rounded-sm border border-ops-control bg-ops-bg " +
  "px-3 text-base sm:text-sm text-ops-text " +
  "placeholder:text-ops-dim " +
  "transition-ui " +
  "hover:border-ops-strong " +
  "disabled:cursor-not-allowed disabled:opacity-50 " +
  "read-only:border-ops-border read-only:text-ops-muted";

export function Input({
  className,
  ...rest
}: ComponentPropsWithoutRef<"input">) {
  return <input className={cx(CONTROL, "min-h-11", className)} {...rest} />;
}

export function Textarea({
  className,
  ...rest
}: ComponentPropsWithoutRef<"textarea">) {
  return (
    <textarea
      className={cx(CONTROL, "min-h-11 resize-none py-2.5 leading-normal", className)}
      {...rest}
    />
  );
}

/**
 * Native `<select>` with the platform arrow replaced.
 *
 * The stock control renders its own chrome per OS, which on a dark board meant
 * the Log filters looked like they had been pasted in from a different
 * application. The element itself is untouched — same value, same change
 * event, same keyboard behaviour, same mobile picker.
 */
export function Select({
  className,
  children,
  ...rest
}: ComponentPropsWithoutRef<"select">) {
  return (
    <span className="relative block">
      <select
        className={cx(CONTROL, "min-h-11 appearance-none pr-9", className)}
        {...rest}
      >
        {children}
      </select>
      <ChevronIcon
        size={16}
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rotate-90 text-ops-muted"
      />
    </span>
  );
}

/** The small caps label above a control. */
export function FieldLabel({
  className,
  ...rest
}: ComponentPropsWithoutRef<"span">) {
  return (
    <span
      className={cx(
        "mb-1.5 block text-2xs font-bold tracking-wider text-ops-muted uppercase",
        className
      )}
      {...rest}
    />
  );
}

/**
 * Label plus control, wired together by wrapping — so the label is clickable
 * and announced without either side needing to invent an id.
 */
export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: ReactNode;
  /** Persistent helper text, shown under the control rather than inside it. */
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cx("block", className)}>
      <FieldLabel>{label}</FieldLabel>
      {children}
      {hint && <span className="mt-1.5 block text-2xs text-ops-dim">{hint}</span>}
    </label>
  );
}
