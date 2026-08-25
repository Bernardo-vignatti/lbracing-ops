import type { ComponentPropsWithoutRef, ElementType, ReactNode } from "react";
import { cx } from "./cx";

/**
 * Containers and the states a container can be in.
 *
 * Between them, `Panel`, `SectionHeader`, `EmptyState` and `Skeleton` cover
 * every framed region on the board. The old screens each grew their own
 * version — five near-identical dashed empty states with four different
 * paddings, and a section heading rewritten on Dispatch, Roster, Log, Admin
 * and Map with the same six utility classes typed out each time.
 */

/** A framed region: card, sidebar, filter bar, list container. */
export function Panel({
  as: Tag = "section",
  flush = false,
  className,
  ...rest
}: ComponentPropsWithoutRef<"section"> & {
  as?: ElementType;
  /** Drop the inner padding when the panel holds its own header and rows. */
  flush?: boolean;
}) {
  return (
    <Tag
      className={cx(
        "rounded-lg border border-ops-border bg-ops-surface",
        !flush && "p-4",
        className
      )}
      {...rest}
    />
  );
}

/** The bar across the top of a flush Panel. */
export function PanelHeader({
  title,
  aside,
  className,
  ...rest
}: Omit<ComponentPropsWithoutRef<"div">, "title"> & {
  title: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div
      className={cx(
        "flex items-center justify-between gap-3 border-b border-ops-line",
        "px-3 py-2.5",
        className
      )}
      {...rest}
    >
      <h2 className="text-sm font-semibold text-ops-text">{title}</h2>
      {aside}
    </div>
  );
}

/**
 * The heading above a list — "Active Calls · 4".
 *
 * The count is set in the mono face and sized up rather than down: on a
 * dispatch board "how many are open right now" is a number people look for
 * from across a room, and it used to be 14px grey tucked in a corner.
 */
export function SectionHeader({
  title,
  count,
  level = 1,
  aside,
  className,
  ...rest
}: Omit<ComponentPropsWithoutRef<"div">, "title"> & {
  title: ReactNode;
  count?: number;
  /** 1 renders an h1, 2 an h2. Keeps the document outline in order. */
  level?: 1 | 2;
  aside?: ReactNode;
}) {
  const Heading = level === 1 ? "h1" : "h2";

  return (
    <div
      className={cx("flex items-center justify-between gap-3 px-1", className)}
      {...rest}
    >
      <Heading className="text-2xs font-bold tracking-widest text-ops-muted uppercase">
        {title}
      </Heading>
      {aside ??
        (count === undefined ? null : (
          <span className="font-mono text-sm font-semibold text-ops-muted tabular-nums">
            {count}
          </span>
        ))}
    </div>
  );
}

/** Nothing to show, and why — never a blank rectangle. */
export function EmptyState({
  title,
  hint,
  action,
  className,
  ...rest
}: Omit<ComponentPropsWithoutRef<"div">, "title"> & {
  title: ReactNode;
  hint?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      className={cx(
        "rounded-lg border border-dashed border-ops-border px-6 py-10",
        "text-center",
        className
      )}
      {...rest}
    >
      <p className="text-sm font-semibold text-ops-text">{title}</p>
      {hint && (
        <p className="mx-auto mt-1.5 max-w-[46ch] text-xs leading-relaxed text-ops-muted">
          {hint}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/**
 * Loading placeholder.
 *
 * Sized by the caller to match whatever it stands in for, so the board does
 * not reflow the moment real rows arrive.
 */
export function Skeleton({
  className,
  ...rest
}: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      aria-hidden="true"
      className={cx(
        "animate-pulse-slow rounded-lg border border-ops-line bg-ops-surface",
        className
      )}
      {...rest}
    />
  );
}
