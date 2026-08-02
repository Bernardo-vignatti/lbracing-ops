"use client";

import { useMemo, useState } from "react";
import { useOps } from "@/components/OpsProvider";
import { CALL_STATUSES, INCIDENT_TYPES, TEAMS } from "@/lib/constants";
import { dateTime, duration, unitName } from "@/lib/format";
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
      <div className="flex items-baseline justify-between px-1">
        <h1 className="text-sm font-bold uppercase tracking-wider text-ops-muted">
          Incident Log
        </h1>
        <span className="text-sm tabular-nums text-ops-muted">
          {filtered.length}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-ops-border bg-ops-surface p-3 sm:grid-cols-4">
        <Select
          label="Type"
          value={type}
          onChange={(v) => setType(v as IncidentType | "all")}
          options={[
            { value: "all", label: "All types" },
            ...(Object.keys(INCIDENT_TYPES) as IncidentType[]).map((t) => ({
              value: t,
              label: INCIDENT_TYPES[t].label,
            })),
          ]}
        />
        <Select
          label="Team"
          value={team}
          onChange={(v) => setTeam(v as Role | "all")}
          options={[
            { value: "all", label: "All teams" },
            ...TEAMS.map((t) => ({ value: t.role, label: t.label })),
          ]}
        />
        <DateField label="From" value={from} onChange={setFrom} />
        <DateField label="To" value={to} onChange={setTo} />

        {clearable && (
          <button
            onClick={() => {
              setType("all");
              setTeam("all");
              setFrom("");
              setTo("");
            }}
            className="col-span-2 rounded-lg border border-ops-border py-2 text-xs font-semibold text-ops-muted transition hover:text-ops-text sm:col-span-4"
          >
            Clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ops-border py-12 text-center text-sm text-ops-muted">
          No closed calls match these filters.
        </div>
      ) : (
        <ul className="space-y-2">
          {filtered.map((c) => {
            const meta = INCIDENT_TYPES[c.incident_type];
            const units = unitsOnCall(c.id);
            const opener = c.created_by ? profileById(c.created_by) : undefined;

            return (
              <li
                key={c.id}
                className="rounded-2xl border border-ops-border bg-ops-surface px-3.5 py-3"
                style={{ borderLeft: `4px solid ${meta.color}` }}
              >
                <div className="flex items-center gap-3">
                  <span className="shrink-0 text-base font-black tabular-nums text-ops-muted">
                    #{c.id}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className="block truncate text-xs font-black tracking-tight"
                      style={{ color: meta.color }}
                    >
                      {meta.short}
                    </span>
                    <span className="block truncate text-sm">
                      {c.location || "Unspecified"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-xs tabular-nums text-ops-muted">
                      {dateTime(c.created_at)}
                    </span>
                    <span className="block text-xs font-bold tabular-nums text-ops-text">
                      {duration(c.created_at, c.closed_at)}
                    </span>
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ops-muted">
                  <span
                    className="rounded px-1.5 py-0.5 font-bold"
                    style={{
                      background: `${CALL_STATUSES.closed.color}26`,
                      color: CALL_STATUSES.closed.color,
                    }}
                  >
                    Closed
                  </span>
                  {units.length > 0 ? (
                    units.map((u) => (
                      <span
                        key={u.id}
                        className="rounded bg-ops-raised px-1.5 py-0.5 font-semibold text-ops-text"
                      >
                        {unitName(u)}
                      </span>
                    ))
                  ) : (
                    <span>No units logged</span>
                  )}
                  {opener && <span>· opened by {unitName(opener)}</span>}
                </div>

                {c.notes && (
                  <p className="mt-2 text-sm text-ops-muted">{c.notes}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-ops-muted">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-ops-border bg-ops-bg px-2.5 py-2 text-sm outline-none focus:border-ops-accent"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-ops-muted">
        {label}
      </span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-ops-border bg-ops-bg px-2.5 py-2 text-sm outline-none focus:border-ops-accent"
      />
    </label>
  );
}
