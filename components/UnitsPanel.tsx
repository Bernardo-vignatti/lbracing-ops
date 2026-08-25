"use client";

import { useOps } from "./OpsProvider";
import { Dot } from "./ui/Chip";
import { Panel, PanelHeader } from "./ui/Surface";
import { ChevronIcon } from "./ui/icons";
import { toneFg } from "@/lib/tone";
import { DUTY_STATUSES, TEAMS } from "@/lib/constants";
import { unitName } from "@/lib/format";
import type { Profile } from "@/lib/types";

/**
 * Who is on shift, and who is free right now.
 *
 * Sticky from `lg` up: on a desk monitor this is the half of the screen a
 * dispatcher's eye keeps returning to, and having it scroll away with the
 * board meant scrolling back up to answer "who can I send".
 */
export function UnitsPanel({
  selectedCallId,
}: {
  /** When a call is open on the board, tapping an available unit assigns it. */
  selectedCallId: number | null;
}) {
  const { profiles, assignUnit, canDispatch } = useOps();

  const onDuty = profiles.filter(
    (p) => p.role !== "pending" && p.duty_status !== "off_duty"
  );
  const offDuty = profiles.filter(
    (p) => p.role !== "pending" && p.duty_status === "off_duty"
  );
  const availableCount = onDuty.filter(
    (p) => p.duty_status === "available"
  ).length;

  return (
    <Panel
      as="aside"
      flush
      className="lg:sticky lg:top-[var(--header-h)]
        lg:max-h-[calc(100dvh-var(--header-h)-2rem)] lg:overflow-y-auto"
    >
      <PanelHeader
        title="Units"
        aside={
          <span className="font-mono text-xs tabular-nums text-ops-muted">
            {availableCount} available
          </span>
        }
      />

      <div className="p-2">
        {canDispatch && selectedCallId !== null && (
          <p
            className="mb-2 rounded-sm border border-marshal/30 bg-marshal/10 px-2.5 py-2
              text-2xs font-semibold text-marshal-fg"
          >
            Tap an available unit to assign it to #{selectedCallId}
          </p>
        )}

        {onDuty.length === 0 && (
          <p className="px-1 py-3 text-sm text-ops-dim">Nobody on duty.</p>
        )}

        {TEAMS.map(({ role, label }) => {
          const members = onDuty.filter((p) => p.role === role);
          if (members.length === 0) return null;

          return (
            <section key={role} className="mb-3 last:mb-0">
              <h3 className="mb-1 px-1.5 text-2xs font-bold tracking-widest text-ops-muted uppercase">
                {label}
              </h3>
              <ul className="space-y-0.5">
                {members.map((p) => (
                  <UnitRow
                    key={p.id}
                    profile={p}
                    callId={p.current_call_id}
                    assignable={
                      canDispatch &&
                      selectedCallId !== null &&
                      p.duty_status === "available"
                    }
                    onAssign={() =>
                      selectedCallId !== null && assignUnit(selectedCallId, p.id)
                    }
                  />
                ))}
              </ul>
            </section>
          );
        })}

        {offDuty.length > 0 && (
          <details className="group mt-2 border-t border-ops-line pt-2">
            <summary
              className="flex min-h-11 cursor-pointer list-none items-center gap-1.5
                rounded-sm px-1.5 text-2xs font-bold tracking-widest text-ops-muted
                uppercase transition-ui
                hover:text-ops-text"
            >
              <ChevronIcon
                size={14}
                className="transition-transform duration-[var(--dur-base)] group-open:rotate-90"
              />
              Off duty ({offDuty.length})
            </summary>
            <ul className="mt-1 space-y-0.5">
              {offDuty.map((p) => (
                <UnitRow key={p.id} profile={p} callId={null} />
              ))}
            </ul>
          </details>
        )}
      </div>
    </Panel>
  );
}

function UnitRow({
  profile,
  callId,
  assignable = false,
  onAssign,
}: {
  profile: Profile;
  callId: number | null;
  assignable?: boolean;
  onAssign?: () => void;
}) {
  const duty = DUTY_STATUSES[profile.duty_status];

  const content = (
    <>
      <Dot color={duty.color} />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">
        {unitName(profile)}
      </span>
      {/* Dispatched units show the call they are on, in the same mono face the
          call cards use, so the two read as the same identifier. */}
      <span
        className="shrink-0 font-mono text-2xs font-bold tabular-nums text-[var(--tone-fg)]"
        style={{ "--tone-fg": toneFg(duty.color) } as React.CSSProperties}
      >
        {profile.duty_status === "dispatched" && callId
          ? `#${callId}`
          : duty.label}
      </span>
    </>
  );

  if (assignable) {
    return (
      <li>
        <button
          onClick={onAssign}
          className="flex min-h-11 w-full items-center gap-2.5 rounded-sm border
            border-ops-border bg-ops-raised px-2.5 text-left
            transition-ui
            hover:border-clear/50 hover:bg-ops-elevated active:scale-[0.98]"
        >
          {content}
        </button>
      </li>
    );
  }

  return (
    <li className="flex min-h-11 items-center gap-2.5 rounded-sm px-2.5">
      {content}
    </li>
  );
}
