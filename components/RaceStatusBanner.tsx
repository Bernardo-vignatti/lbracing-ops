"use client";

import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { useOps } from "./OpsProvider";
import { Button } from "./ui/Button";
import { Dot } from "./ui/Chip";
import { Field, Input } from "./ui/Field";
import { RACE_STATES, RACE_STATE_FLOW } from "@/lib/constants";
import { timeAgo } from "@/lib/format";
import { tone } from "@/lib/tone";
import type { RaceState } from "@/lib/types";

/**
 * The one line that tells Staff, TSS and RRT whether cars are on track right
 * now. Read-only for everybody except admins, who get the same strip as a
 * button. It sits in the sticky header, so it is on screen on every page.
 *
 * The strip now carries a rule in the race colour along its top edge, which
 * gives the state somewhere to live that does not depend on reading an
 * 11px word — at a glance, from a metre away, the header is green or it is
 * not. For admins "Change" is a real chip instead of a bold word floating at
 * the end of a timestamp.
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
      <Dot pulse={meta.live} />
      <span className="shrink-0 text-2xs font-black tracking-widest uppercase text-[var(--tone-fg)]">
        {meta.short}
      </span>
      {race.label && (
        <span className="min-w-0 flex-1 truncate text-xs text-ops-text">
          {race.label}
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-2.5">
        <span className="font-mono text-2xs tabular-nums text-ops-muted">
          {timeAgo(race.updated_at, now)}
        </span>
        {canSetRaceStatus && (
          <span
            className="rounded-xs border border-ops-border bg-ops-surface px-2 py-1
              text-2xs font-bold text-ops-muted transition-ui group-hover:border-ops-strong
              group-hover:text-ops-text"
          >
            Change
          </span>
        )}
      </span>
    </>
  );

  const skin = {
    ...tone(meta.color),
    background: "var(--tone-tint)",
    borderTopColor: "var(--tone-edge)",
  };

  return (
    <>
      <div className="border-t-2" style={skin}>
        {canSetRaceStatus ? (
          <button
            onClick={() => setEditing(true)}
            className="group ops-container flex min-h-11 items-center gap-2 py-2 text-left
              transition-ui hover:bg-[var(--tone-tint-lift)]"
          >
            {strip}
          </button>
        ) : (
          <div className="ops-container flex items-center gap-2 py-2">{strip}</div>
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
        <p className="text-sm leading-relaxed text-ops-muted">
          Everyone signed in sees this at the top of their screen the moment you
          set it.
        </p>

        <Field label="Session name (optional)">
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Round 4 — Feature Race"
          />
        </Field>

        <div className="space-y-2">
          {RACE_STATE_FLOW.map((s) => {
            const meta = RACE_STATES[s];
            const current = race?.state === s;
            return (
              <Button
                key={s}
                variant={current ? "tone" : "outline"}
                tone={meta.color}
                size="block"
                onClick={() => choose(s)}
                className="justify-start gap-3 text-left"
              >
                <Dot color={meta.color} />
                {meta.label}
                {current && (
                  <span className="ml-auto text-2xs font-semibold opacity-80">
                    current
                  </span>
                )}
              </Button>
            );
          })}
        </div>

        {setBy && (
          <p className="text-xs text-ops-dim">
            Last set by {setBy.callsign || setBy.display_name || setBy.email}.
          </p>
        )}
      </div>
    </Modal>
  );
}
