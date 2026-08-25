"use client";

import { useOps } from "@/components/OpsProvider";
import { Button } from "@/components/ui/Button";
import { Dot } from "@/components/ui/Chip";
import { EmptyState, Panel, SectionHeader } from "@/components/ui/Surface";
import { DUTY_STATUSES, TEAMS } from "@/lib/constants";
import { unitName } from "@/lib/format";
import { HUE, toneFg } from "@/lib/tone";

export default function RosterPage() {
  const { profiles, me, setMyDuty } = useOps();

  const onDuty = profiles.filter(
    (p) => p.role !== "pending" && p.duty_status !== "off_duty"
  );

  return (
    <div className="space-y-5">
      {/* Your own state gets a panel to itself and the largest type on the
          page: it is the one thing here you can change, and the one thing the
          rest of the team is relying on being accurate. */}
      <Panel className="max-w-xl">
        <h1 className="text-2xs font-bold tracking-widest text-ops-muted uppercase">
          Your status
        </h1>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2 text-xl font-black tracking-tight">
          {me ? unitName(me) : ""}{" "}
          <span
            style={{
              color: me ? toneFg(DUTY_STATUSES[me.duty_status].color) : undefined,
            }}
          >
            · {me ? DUTY_STATUSES[me.duty_status].label : ""}
          </span>
        </p>

        {me?.duty_status === "dispatched" ? (
          <p className="mt-3 rounded-sm border border-tow/30 bg-tow/10 px-3 py-2.5 text-sm leading-relaxed text-tow-fg">
            You&apos;re on call #{me.current_call_id}. Clear yourself from the
            call on the dispatch board to go available.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button
              variant={me?.duty_status === "available" ? "tone" : "outline"}
              tone={HUE.success}
              size="block"
              onClick={() => setMyDuty("available")}
            >
              On Duty
            </Button>
            <Button
              variant={me?.duty_status === "off_duty" ? "secondary" : "outline"}
              size="block"
              onClick={() => setMyDuty("off_duty")}
            >
              Off Duty
            </Button>
          </div>
        )}
      </Panel>

      <section>
        <div className="mb-2">
          <SectionHeader title="On Duty" count={onDuty.length} level={2} />
        </div>

        {onDuty.length === 0 ? (
          <EmptyState title="Nobody is on duty right now." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {TEAMS.map(({ role, label }) => {
              const members = onDuty.filter((p) => p.role === role);
              if (members.length === 0) return null;

              return (
                <Panel key={role} flush>
                  <h3 className="flex items-baseline justify-between border-b border-ops-line px-3 py-2.5 text-2xs font-bold tracking-widest text-ops-muted uppercase">
                    {label}{" "}
                    <span className="font-mono tabular-nums text-ops-dim">
                      · {members.length}
                    </span>
                  </h3>
                  <ul className="p-1.5">
                    {members.map((p) => {
                      const duty = DUTY_STATUSES[p.duty_status];
                      return (
                        <li
                          key={p.id}
                          className="flex min-h-11 items-center gap-2.5 rounded-sm px-2"
                        >
                          <Dot color={duty.color} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">
                              {unitName(p)}
                            </span>
                            {p.callsign && p.display_name && (
                              <span className="block truncate text-xs text-ops-dim">
                                {p.display_name}
                              </span>
                            )}
                          </span>
                          <span
                            className="shrink-0 font-mono text-2xs font-bold tabular-nums"
                            style={{
                              color: toneFg(duty.color),
                            }}
                          >
                            {p.duty_status === "dispatched" && p.current_call_id
                              ? `#${p.current_call_id}`
                              : duty.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </Panel>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
