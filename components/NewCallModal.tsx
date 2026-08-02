"use client";

import { useState } from "react";
import { Modal } from "./Modal";
import { LocationPicker } from "./LocationPicker";
import { useOps } from "./OpsProvider";
import { INCIDENT_TYPES } from "@/lib/constants";
import { unitName } from "@/lib/format";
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
        <div
          className="rounded-xl px-4 py-3 font-black tracking-tight"
          style={{ background: `${meta.color}1f`, color: meta.color }}
        >
          {meta.label}
        </div>

        <div>
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ops-muted">
            Incident type
          </span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(INCIDENT_TYPES) as IncidentType[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setType(t)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition active:scale-95 ${
                  t === type ? "" : "border border-ops-border text-ops-muted"
                }`}
                style={
                  t === type
                    ? {
                        background: `${INCIDENT_TYPES[t].color}26`,
                        color: INCIDENT_TYPES[t].color,
                      }
                    : undefined
                }
              >
                {INCIDENT_TYPES[t].short}
              </button>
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
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ops-muted">
            Assign units{" "}
            {selected.length > 0 && (
              <span className="text-ops-accent">({selected.length})</span>
            )}
          </span>
          {available.length === 0 ? (
            <p className="rounded-xl border border-ops-border bg-ops-bg px-3.5 py-3 text-sm text-ops-muted">
              No units available. You can create the call now and assign later.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {available.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggle(p.id)}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition active:scale-95 ${
                    selected.includes(p.id)
                      ? "bg-clear/20 text-clear"
                      : "border border-ops-border text-ops-muted"
                  }`}
                >
                  {unitName(p)}
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-ops-muted">
            Notes (optional)
          </span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Car #14 stopped on racing line"
            className="w-full resize-none rounded-xl border border-ops-border bg-ops-bg px-3.5 py-3 text-base outline-none transition focus:border-ops-accent"
          />
        </label>
      </div>

      <div className="sticky bottom-0 border-t border-ops-border bg-ops-surface p-4 pb-safe">
        <button
          onClick={confirm}
          disabled={busy}
          className="w-full rounded-xl py-3.5 text-base font-black text-black transition active:scale-[0.98] disabled:opacity-50"
          style={{ background: meta.color }}
        >
          {busy ? "Dispatching…" : "Confirm Dispatch"}
        </button>
      </div>
    </Modal>
  );
}
