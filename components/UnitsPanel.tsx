"use client";

import { useOps } from "./OpsProvider";
import { DUTY_STATUSES, TEAMS } from "@/lib/constants";
import { unitName } from "@/lib/format";
import type { Profile } from "@/lib/types";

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

  return (
    <aside className="rounded-2xl border border-ops-border bg-ops-surface">
      <div className="flex items-center justify-between border-b border-ops-border px-3.5 py-2.5">
        <h2 className="text-sm font-bold">Units</h2>
        <span className="text-xs text-ops-muted">
          {onDuty.filter((p) => p.duty_status === "available").length} available
        </span>
      </div>

      <div className="p-2.5">
        {canDispatch && selectedCallId !== null && (
          <p className="mb-2 rounded-lg bg-marshal/10 px-2.5 py-2 text-[11px] font-semibold text-marshal">
            Tap an available unit to assign it to #{selectedCallId}
          </p>
        )}

        {onDuty.length === 0 && (
          <p className="px-1 py-3 text-sm text-ops-muted">Nobody on duty.</p>
        )}

        {TEAMS.map(({ role, label }) => {
          const members = onDuty.filter((p) => p.role === role);
          if (members.length === 0) return null;

          return (
            <section key={role} className="mb-2.5 last:mb-0">
              <h3 className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wider text-ops-muted">
                {label}
              </h3>
              <ul className="space-y-1">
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
          <details className="mt-2 border-t border-ops-border pt-2">
            <summary className="cursor-pointer px-1 text-[11px] font-bold uppercase tracking-wider text-ops-muted">
              Off duty ({offDuty.length})
            </summary>
            <ul className="mt-1 space-y-1">
              {offDuty.map((p) => (
                <UnitRow key={p.id} profile={p} callId={null} />
              ))}
            </ul>
          </details>
        )}
      </div>
    </aside>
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
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{ background: duty.color }}
      />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold">
        {unitName(profile)}
      </span>
      <span
        className="shrink-0 text-[11px] font-bold tabular-nums"
        style={{ color: duty.color }}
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
          className="flex w-full items-center gap-2 rounded-lg bg-ops-raised px-2.5 py-2.5 text-left transition active:scale-[0.98]"
        >
          {content}
        </button>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-2 rounded-lg px-2.5 py-2.5">
      {content}
    </li>
  );
}
