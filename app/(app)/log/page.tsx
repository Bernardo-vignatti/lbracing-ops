"use client";

import { useMemo, useState } from "react";
import { useOps } from "@/components/OpsProvider";
import { Button } from "@/components/ui/Button";
import { Tag } from "@/components/ui/Chip";
import { Field, Input, Select } from "@/components/ui/Field";
import { EmptyState, Panel, SectionHeader } from "@/components/ui/Surface";
import { CALL_STATUSES, INCIDENT_TYPES, TEAMS } from "@/lib/constants";
import { dateTime, duration, unitName } from "@/lib/format";
import { tone } from "@/lib/tone";
import type { IncidentType, Role } from "@/lib/types";

export default function LogPage() {
  const { closedCalls, callUnits, profileById, unitsOnCall } = useOps();

  const [type, setType] = useState<IncidentType | "all">("all");
  const [team, setTeam] = useState<Role | "all">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const filtered = useMemo(() => {
    return closedCalls.filter((c) => {
      if (type !== "all" && c.incident_type !== type) return false;

      if (team !== "all") {
        // A call belongs to a team if any unit that responded was on that team.
        const hadTeam = callUnits
          .filter((cu) => cu.call_id === c.id)
          .some((cu) => profileById(cu.profile_id)?.role === team);
        if (!hadTeam) return false;
      }

      const created = new Date(c.created_at);
      if (from && created < new Date(`${from}T00:00:00`)) return false;
      if (to && created > new Date(`${to}T23:59:59`)) return false;

      return true;
    });
  }, [closedCalls, type, team, from, to, callUnits, profileById]);

  const clearable = type !== "all" || team !== "all" || from || to;

  return (
    <div className="space-y-3">
      <SectionHeader title="Incident Log" count={filtered.length} />

      <Panel className="p-3">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Field label="Type">
            <Select
              value={type}
              onChange={(e) => setType(e.target.value as IncidentType | "all")}
            >
              <option value="all">All types</option>
              {(Object.keys(INCIDENT_TYPES) as IncidentType[]).map((t) => (
                <option key={t} value={t}>
                  {INCIDENT_TYPES[t].label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Team">
            <Select
              value={team}
              onChange={(e) => setTeam(e.target.value as Role | "all")}
            >
              <option value="all">All teams</option>
              {TEAMS.map((t) => (
                <option key={t.role} value={t.role}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="From">
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>

          <Field label="To">
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
        </div>

        {clearable && (
          <Button
            variant="ghost"
            size="block"
            onClick={() => {
              setType("all");
              setTeam("all");
              setFrom("");
              setTo("");
            }}
            className="mt-2.5 text-xs"
          >
            Clear filters
          </Button>
        )}
      </Panel>

      {filtered.length === 0 ? (
        <EmptyState title="No closed calls match these filters." />
      ) : (
        <ul className="space-y-2">
          {filtered.map((c) => {
            const meta = INCIDENT_TYPES[c.incident_type];
            const units = unitsOnCall(c.id);
            const opener = c.created_by ? profileById(c.created_by) : undefined;

            return (
              <li
                key={c.id}
                className="rounded-lg border border-ops-border bg-ops-surface px-3 py-3
                  transition-ui hover:border-ops-strong"
                style={{ ...tone(meta.color), borderLeft: `4px solid ${meta.color}` }}
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 shrink-0 font-mono text-sm font-bold tabular-nums text-ops-muted">
                    #{c.id}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-2xs font-black tracking-widest uppercase text-[var(--tone-fg)]">
                      {meta.short}
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-semibold text-ops-text">
                      {c.location || "Unspecified"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-mono text-2xs tabular-nums text-ops-dim">
                      {dateTime(c.created_at)}
                    </span>
                    {/* How long it ran is the number people scan this page for,
                        so it is the one set in the primary ink. */}
                    <span className="block font-mono text-sm font-bold tabular-nums text-ops-text">
                      {duration(c.created_at, c.closed_at)}
                    </span>
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-2xs text-ops-dim">
                  <span
                    className="rounded-xs border px-1.5 py-0.5 font-bold"
                    style={{
                      ...tone(CALL_STATUSES.closed.color),
                      background: "var(--tone-tint)",
                      borderColor: "var(--tone-edge)",
                      color: "var(--tone-fg)",
                    }}
                  >
                    Closed
                  </span>
                  {units.length > 0 ? (
                    units.map((u) => (
                      <Tag key={u.id} className="text-ops-text">
                        {unitName(u)}
                      </Tag>
                    ))
                  ) : (
                    <span>No units logged</span>
                  )}
                  {opener && <span>· opened by {unitName(opener)}</span>}
                </div>

                {c.notes && (
                  <p className="mt-2 text-sm leading-relaxed text-ops-muted">
                    {c.notes}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
