"use client";

import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { useOps } from "./OpsProvider";
import { RACE_STATES, RACE_STATE_FLOW } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import type { RaceState } from "@/lib/types";

/**
 * The one line that tells Staff, TSS and RRT whether cars are on track right
 * now. Read-only for everybody except admins, who get the same strip as a
 * button. It sits in the sticky header, so it is on screen on every page.
 */
export function RaceStatusBanner() {
  const { race, canSetRaceStatus } = useOps();
  const [editing, setEditing] = useState(false);

  // Keeps the "· 12m" honest without the whole board re-rendering for it.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (!race) return null;

  const meta = RACE_STATES[race.state];

  const strip = (
    <>
      <span
        className={`h-2 w-2 shrink-0 rounded-full ${meta.live ? "animate-pulse" : ""}`}
        style={{ background: meta.color }}
      />
      <span
        className="shrink-0 text-[11px] font-black uppercase tracking-wider"
        style={{ color: meta.color }}
      >
        {meta.short}
      </span>
      {race.label && (
        <span className="min-w-0 flex-1 truncate text-xs text-ops-text">
          {race.label}
        </span>
      )}
      <span className="ml-auto shrink-0 text-[11px] tabular-nums text-ops-muted">
        {timeAgo(race.updated_at, now)}
        {canSetRaceStatus && <span className="ml-2 font-bold">Change</span>}
      </span>
    </>
  );

  return (
    <>
      <div
        className="border-t border-ops-border"
        style={{ background: `${meta.color}14` }}
      >
        {canSetRaceStatus ? (
          <button
            onClick={() => setEditing(true)}
            className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-2 text-left transition active:scale-[0.99]"
          >
            {strip}
          </button>
        ) : (
          <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-2">
            {strip}
          </div>
        )}
      </div>

      {editing && <RaceStatusModal onClose={() => setEditing(false)} />}
    </>
  );
}

function RaceStatusModal({ onClose }: { onClose: () => void }) {
  const { race, setRaceStatus, profileById } = useOps();
  const [label, setLabel] = useState(race?.label ?? "");

  const setBy = race?.updated_by ? profileById(race.updated_by) : undefined;

  async function choose(state: RaceState) {
    await setRaceStatus(state, label);
    onClose();
  }

  return (
    <Modal title="Race Status" onClose={onClose}>
      <div className="space-y-4 p-4">
        <p className="text-sm text-ops-muted">
          Everyone signed in sees this at the top of their screen the moment you
          set it.
        </p>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ops-muted">
            Session name (optional)
          </span>
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Round 4 — Feature Race"
            className="w-full rounded-xl border border-ops-border bg-ops-bg px-3.5 py-3 text-base outline-none transition focus:border-ops-accent"
          />
        </label>

        <div className="space-y-2">
          {RACE_STATE_FLOW.map((s) => {
            const meta = RACE_STATES[s];
            const current = race?.state === s;
            return (
              <button
                key={s}
                onClick={() => choose(s)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-left text-sm font-bold transition active:scale-[0.98] ${
                  current ? "" : "border border-ops-border text-ops-muted"
                }`}
                style={
                  current
                    ? { background: `${meta.color}26`, color: meta.color }
                    : undefined
                }
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ background: meta.color }}
                />
                {meta.label}
                {current && <span className="ml-auto text-xs">current</span>}
              </button>
            );
          })}
        </div>

        {setBy && (
          <p className="text-xs text-ops-muted">
            Last set by {setBy.callsign || setBy.display_name || setBy.email}.
          </p>
        )}
      </div>
    </Modal>
  );
}
