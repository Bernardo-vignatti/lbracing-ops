"use client";

import { useState } from "react";
import { Modal } from "./Modal";
import { LocationPicker } from "./LocationPicker";
import { useOps } from "./OpsProvider";
import { Button } from "./ui/Button";
import { ToggleChip } from "./ui/Chip";
import { Field, FieldLabel, Textarea } from "./ui/Field";
import { INCIDENT_TYPES } from "@/lib/constants";
import { unitName } from "@/lib/format";
import { HUE, tone } from "@/lib/tone";
import type { IncidentType, MapPoint } from "@/lib/types";

export function NewCallModal({
  incidentType,
  onClose,
}: {
  incidentType: IncidentType;
  onClose: () => void;
}) {
  const { profiles, createCall } = useOps();
  const [type, setType] = useState<IncidentType>(incidentType);
  const [location, setLocation] = useState("");
  // Set only when the location came off the map, so the board can show it there.
  const [point, setPoint] = useState<MapPoint | null>(null);
  const [notes, setNotes] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const meta = INCIDENT_TYPES[type];
  const available = profiles.filter((p) => p.duty_status === "available");

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function confirm() {
    setBusy(true);
    const id = await createCall({
      incident_type: type,
      location: location.trim() || "Unspecified",
      point,
      notes: notes.trim() || undefined,
      unitIds: selected,
    });
    setBusy(false);
    if (id !== null) onClose();
  }

  return (
    <Modal title="New Call" onClose={onClose}>
      <div className="space-y-4 p-4">
        {/* The banner restates the type in full while the chips below stay
            abbreviated — it is the sheet's subject line, and it tracks the
            chips live so a mis-tap is obvious before Confirm is reached. */}
        <div
          className="rounded-md border-l-4 px-4 py-3 text-base font-black tracking-tight"
          style={{
            ...tone(meta.color),
            background: "var(--tone-tint)",
            borderColor: "var(--tone)",
            color: "var(--tone-fg)",
          }}
        >
          {meta.label}
        </div>

        <div>
          <FieldLabel>Incident type</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(INCIDENT_TYPES) as IncidentType[]).map((t) => (
              <ToggleChip
                key={t}
                size="sm"
                selected={t === type}
                tone={INCIDENT_TYPES[t].color}
                onClick={() => setType(t)}
              >
                {INCIDENT_TYPES[t].short}
              </ToggleChip>
            ))}
          </div>
        </div>

        <LocationPicker
          value={location}
          onChange={(v, pt) => {
            setLocation(v);
            setPoint(pt ?? null);
          }}
        />

        <div>
          <FieldLabel>
            Assign units{" "}
            {selected.length > 0 && (
              <span className="text-ops-accent-fg">({selected.length})</span>
            )}
          </FieldLabel>
          {available.length === 0 ? (
            <p className="rounded-sm border border-ops-border bg-ops-bg px-3.5 py-3 text-sm leading-relaxed text-ops-muted">
              No units available. You can create the call now and assign later.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {available.map((p) => (
                <ToggleChip
                  key={p.id}
                  selected={selected.includes(p.id)}
                  tone={HUE.success}
                  onClick={() => toggle(p.id)}
                >
                  {unitName(p)}
                </ToggleChip>
              ))}
            </div>
          )}
        </div>

        <Field label="Notes (optional)">
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Car #14 stopped on racing line"
          />
        </Field>
      </div>

      <div className="sticky bottom-0 border-t border-ops-line bg-ops-surface p-4 pb-safe">
        {/* `toneSolid` picks its own ink by luminance. The old button hardcoded
            black, which fails AA on crash red — the one incident hue dark
            enough to need white. */}
        <Button
          variant="toneSolid"
          tone={meta.color}
          size="block"
          onClick={confirm}
          disabled={busy}
          className="text-base font-black"
        >
          {busy ? "Dispatching…" : "Confirm Dispatch"}
        </Button>
      </div>
    </Modal>
  );
}
