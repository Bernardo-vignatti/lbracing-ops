"use client";

import { useState } from "react";
import { useOps } from "./OpsProvider";
import { MapCanvas } from "./map/MapCanvas";
import { MapThumb } from "./map/MapThumb";
import { CALL_STATUSES, INCIDENT_TYPES, STATUS_FLOW } from "@/lib/constants";
import { timeAgo, unitName } from "@/lib/format";
import { locationPoint } from "@/lib/map";
import type { Call, CallStatus } from "@/lib/types";

export function CallCard({
  call,
  expanded,
  onToggle,
  now,
}: {
  call: Call;
  expanded: boolean;
  onToggle: () => void;
  now: number;
}) {
  const {
    unitsOnCall,
    profiles,
    assignUnit,
    unassignUnit,
    setCallStatus,
    updateCall,
    canDispatch,
    me,
    trackById,
    activeTrack,
    markersForTrack,
  } = useOps();

  const [notes, setNotes] = useState(call.notes ?? "");
  const [adding, setAdding] = useState(false);

  const type = INCIDENT_TYPES[call.incident_type];
  const status = CALL_STATUSES[call.status];
  const units = unitsOnCall(call.id);
  const pending = call.id < 0; // optimistic placeholder, no real Call # yet
  const imOnThisCall = Boolean(me && units.some((u) => u.id === me.id));

  // Calls saved before a track existed, or typed in as free text, have no
  // coordinates — `locationPoint` still finds them by pin name or grid square.
  const track = trackById(call.track_id) ?? activeTrack;
  const markers = markersForTrack(track?.id ?? null);
  const point = track
    ? locationPoint(
        call.location,
        { x: call.location_x, y: call.location_y },
        markers
      )
    : null;

  const available = profiles.filter(
    (p) => p.duty_status === "available" && !units.some((u) => u.id === p.id)
  );

  const nextStatus =
    STATUS_FLOW[Math.min(STATUS_FLOW.indexOf(call.status) + 1, STATUS_FLOW.length - 1)];

  return (
    <article
      className={`overflow-hidden rounded-2xl border bg-ops-surface transition ${
        expanded ? "border-ops-muted/40" : "border-ops-border"
      } ${pending ? "opacity-60" : ""}`}
      style={{ borderLeft: `4px solid ${type.color}` }}
    >
      <button
        onClick={onToggle}
        className="block w-full px-3.5 py-3 text-left"
      >
        <span className="flex items-center gap-3">
          <span className="shrink-0 text-lg font-black tabular-nums text-ops-muted">
            {pending ? "#—" : `#${call.id}`}
          </span>

          <span className="min-w-0 flex-1">
            <span
              className="block truncate text-sm font-black tracking-tight"
              style={{ color: type.color }}
            >
              {type.short}
            </span>
            <span className="block truncate text-sm text-ops-text">
              {call.location || "Unspecified"}
            </span>
          </span>

          <span className="flex shrink-0 flex-col items-end gap-1">
            <span
              className="rounded-md px-2 py-0.5 text-[11px] font-bold"
              style={{ background: `${status.color}26`, color: status.color }}
            >
              {status.label}
            </span>
            <span className="text-[11px] tabular-nums text-ops-muted">
              {units.length === 0 && "No units · "}
              {timeAgo(call.created_at, now)}
            </span>
          </span>
        </span>

        {/* Who is on it, without having to open the card. */}
        {units.length > 0 && (
          <span className="mt-2 flex flex-wrap gap-1">
            {units.map((u) => (
              <span
                key={u.id}
                className="rounded-md bg-marshal/20 px-2 py-1 text-[11px] font-bold text-marshal"
              >
                {unitName(u)}
              </span>
            ))}
          </span>
        )}

        {/* And where it is. Collapses away when the card opens, because the
            expanded view has the same map at a size you can actually zoom. */}
        {!expanded && point && track && (
          <span className="mt-2 block">
            <MapThumb track={track} markers={markers} point={point} />
          </span>
        )}
      </button>

      {expanded && !pending && point && track && (
        <div className="border-t border-ops-border px-3.5 pt-3">
          <MapCanvas
            track={track}
            markers={markers}
            highlight={point}
            className="max-h-[34dvh]"
          />
        </div>
      )}

      {expanded && !pending && !canDispatch && (
        <div className="space-y-3 border-t border-ops-border px-3.5 py-3">
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ops-muted">
              Units dispatched
            </span>
            <div className="flex flex-wrap gap-1.5">
              {units.length === 0 ? (
                <span className="py-1 text-xs text-ops-muted">None yet.</span>
              ) : (
                units.map((u) => (
                  <span
                    key={u.id}
                    className="rounded-lg bg-marshal/20 px-2.5 py-2 text-xs font-bold text-marshal"
                  >
                    {unitName(u)}
                  </span>
                ))
              )}
            </div>
          </div>

          {call.notes && (
            <p className="rounded-xl bg-ops-bg px-3 py-2.5 text-sm text-ops-muted">
              {call.notes}
            </p>
          )}

          {imOnThisCall ? (
            <button
              onClick={() => me && unassignUnit(call.id, me.id)}
              className="w-full rounded-xl bg-clear/15 py-3 text-sm font-bold text-clear transition active:scale-[0.98]"
            >
              Clear me from this call
            </button>
          ) : (
            <p className="text-center text-xs text-ops-muted">
              Race control manages this call.
            </p>
          )}
        </div>
      )}

      {expanded && !pending && canDispatch && (
        <div className="space-y-3 border-t border-ops-border px-3.5 py-3">
          {/* Status */}
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FLOW.map((s: CallStatus) => (
              <button
                key={s}
                onClick={() => setCallStatus(call.id, s)}
                className={`rounded-lg px-2.5 py-2 text-xs font-bold transition active:scale-95 ${
                  s === call.status ? "" : "border border-ops-border text-ops-muted"
                }`}
                style={
                  s === call.status
                    ? {
                        background: `${CALL_STATUSES[s].color}26`,
                        color: CALL_STATUSES[s].color,
                      }
                    : undefined
                }
              >
                {CALL_STATUSES[s].label}
              </button>
            ))}
          </div>

          {/* Units on this call */}
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-ops-muted">
              Units dispatched
            </span>
            <div className="flex flex-wrap gap-1.5">
              {units.map((u) => (
                <button
                  key={u.id}
                  onClick={() => unassignUnit(call.id, u.id)}
                  title="Tap to clear this unit"
                  className="rounded-lg bg-marshal/20 px-2.5 py-2 text-xs font-bold text-marshal transition active:scale-95"
                >
                  {unitName(u)} <span className="opacity-60">×</span>
                </button>
              ))}

              {adding
                ? available.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        assignUnit(call.id, p.id);
                        setAdding(false);
                      }}
                      className="rounded-lg bg-clear/15 px-2.5 py-2 text-xs font-bold text-clear transition active:scale-95"
                    >
                      + {unitName(p)}
                    </button>
                  ))
                : null}

              {adding && available.length === 0 && (
                <span className="py-2 text-xs text-ops-muted">
                  No available units.
                </span>
              )}

              <button
                onClick={() => setAdding((a) => !a)}
                className="rounded-lg border border-ops-border px-2.5 py-2 text-xs font-bold text-ops-muted transition active:scale-95"
              >
                {adding ? "Done" : "+ Assign"}
              </button>
            </div>
          </div>

          {/* Location + notes */}
          <input
            defaultValue={call.location}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (!v || v === call.location) return;

              // Typing a pin's name re-pins the call; anything else drops the
              // coordinates rather than leaving the map pointing at the old spot.
              const marker = markers.find(
                (m) => m.name.toLowerCase() === v.toLowerCase()
              );
              updateCall(call.id, {
                location: v,
                location_x: marker?.x ?? null,
                location_y: marker?.y ?? null,
                track_id: marker?.track_id ?? null,
              });
            }}
            placeholder="Location"
            className="w-full rounded-xl border border-ops-border bg-ops-bg px-3 py-2.5 text-sm outline-none focus:border-ops-accent"
          />
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => {
              if (notes !== (call.notes ?? "")) {
                updateCall(call.id, { notes: notes.trim() || null });
              }
            }}
            rows={2}
            placeholder="Notes…"
            className="w-full resize-none rounded-xl border border-ops-border bg-ops-bg px-3 py-2.5 text-sm outline-none focus:border-ops-accent"
          />

          {call.status !== "closed" && (
            <button
              onClick={() => setCallStatus(call.id, nextStatus)}
              className="w-full rounded-xl bg-ops-raised py-3 text-sm font-bold transition active:scale-[0.98]"
            >
              Advance to {CALL_STATUSES[nextStatus].label}
            </button>
          )}
        </div>
      )}
    </article>
  );
}
