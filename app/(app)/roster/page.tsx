"use client";

import { useOps } from "@/components/OpsProvider";
import { DUTY_STATUSES, TEAMS } from "@/lib/constants";
import { unitName } from "@/lib/format";

export default function RosterPage() {
  const { profiles, me, setMyDuty } = useOps();

  const onDuty = profiles.filter(
    (p) => p.role !== "pending" && p.duty_status !== "off_duty"
  );

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-ops-border bg-ops-surface p-4">
        <h1 className="text-sm font-bold uppercase tracking-wider text-ops-muted">
          Your status
        </h1>
        <p className="mt-1 text-lg font-black">
          {me ? unitName(me) : ""}{" "}
          <span
            style={{
              color: me ? DUTY_STATUSES[me.duty_status].color : undefined,
            }}
          >
            · {me ? DUTY_STATUSES[me.duty_status].label : ""}
          </span>
        </p>

        {me?.duty_status === "dispatched" ? (
          <p className="mt-3 rounded-xl bg-tow/10 px-3 py-2.5 text-sm text-tow">
            You&apos;re on call #{me.current_call_id}. Clear yourself from the
            call on the dispatch board to go available.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              onClick={() => setMyDuty("available")}
              className={`rounded-xl py-3 text-sm font-bold transition active:scale-[0.98] ${
                me?.duty_status === "available"
                  ? "bg-clear/20 text-clear"
                  : "border border-ops-border text-ops-muted"
              }`}
            >
              On Duty
            </button>
            <button
              onClick={() => setMyDuty("off_duty")}
              className={`rounded-xl py-3 text-sm font-bold transition active:scale-[0.98] ${
                me?.duty_status === "off_duty"
                  ? "bg-ops-raised text-ops-text"
                  : "border border-ops-border text-ops-muted"
              }`}
            >
              Off Duty
            </button>
          </div>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ops-muted">
            On Duty
          </h2>
          <span className="text-sm tabular-nums text-ops-muted">
            {onDuty.length}
          </span>
        </div>

        {onDuty.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ops-border py-10 text-center text-sm text-ops-muted">
            Nobody is on duty right now.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {TEAMS.map(({ role, label }) => {
              const members = onDuty.filter((p) => p.role === role);
              if (members.length === 0) return null;

              return (
                <div
                  key={role}
                  className="rounded-2xl border border-ops-border bg-ops-surface"
                >
                  <h3 className="border-b border-ops-border px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider text-ops-muted">
                    {label} · {members.length}
                  </h3>
                  <ul className="p-2">
                    {members.map((p) => {
                      const duty = DUTY_STATUSES[p.duty_status];
                      return (
                        <li
                          key={p.id}
                          className="flex items-center gap-2.5 rounded-lg px-2 py-2.5"
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: duty.color }}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                              {unitName(p)}
                            </span>
                            {p.callsign && p.display_name && (
                              <span className="block truncate text-xs text-ops-muted">
                                {p.display_name}
                              </span>
                            )}
                          </span>
                          <span
                            className="shrink-0 text-[11px] font-bold"
                            style={{ color: duty.color }}
                          >
                            {p.duty_status === "dispatched" && p.current_call_id
                              ? `#${p.current_call_id}`
                              : duty.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
