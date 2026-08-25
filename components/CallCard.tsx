"use client";

import { useState } from "react";
import { useOps } from "./OpsProvider";
import { MapCanvas } from "./map/MapCanvas";
import { MapThumb } from "./map/MapThumb";
import { Button } from "./ui/Button";
import { ToggleChip } from "./ui/Chip";
import { FieldLabel, Input, Textarea } from "./ui/Field";
import { CALL_STATUSES, INCIDENT_TYPES, STATUS_FLOW } from "@/lib/constants";
import { timeAgo, unitName } from "@/lib/format";
import { locationPoint } from "@/lib/map";
import { HUE, tone } from "@/lib/tone";
import type { Call, CallStatus } from "@/lib/types";

/**
 * One call on the board.
 *
 * The old card gave the call number the heaviest type on the row and painted
 * it grey, while the two things a marshal actually acts on — what happened and
 * where — competed at the same 14px. The hierarchy is now: location loudest,
 * incident type as its coloured eyebrow, call number in mono where the eye can
 * find it without it shouting, status as a pill on the right. The hue is
 * carried by the left rule, the eyebrow and the pill, so the card is
 * identifiable from across the room before a single word is read.
 */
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
      className={`overflow-hidden rounded-lg border bg-ops-surface
        transition-ui duration-[var(--dur-base)] ${
          expanded
            ? "border-ops-strong"
            : "border-ops-border hover:border-ops-strong"
        } ${pending ? "opacity-60" : ""}`}
      style={{ ...tone(type.color), borderLeft: `4px solid ${type.color}` }}
    >
      <button
        onClick={onToggle}
        aria-expanded={expanded}
        className="block w-full px-3 py-3 text-left transition-ui hover:bg-ops-raised/60"
      >
        <span className="flex items-start gap-3">
          <span className="mt-0.5 shrink-0 font-mono text-sm font-bold tabular-nums text-ops-muted">
            {pending ? "#—" : `#${call.id}`}
          </span>

          <span className="min-w-0 flex-1">
            <span className="block truncate text-2xs font-black tracking-widest uppercase text-[var(--tone-fg)]">
              {type.short}
            </span>
            <span className="mt-0.5 block truncate text-base font-semibold tracking-tight text-ops-text">
              {call.location || "Unspecified"}
            </span>
          </span>

          <span className="flex shrink-0 flex-col items-end gap-1.5">
            <span
              className="rounded-xs border px-2 py-1 text-2xs font-bold tracking-wide uppercase"
              style={{
                ...tone(status.color),
                background: "var(--tone-tint)",
                borderColor: "var(--tone-edge)",
                color: "var(--tone-fg)",
              }}
            >
              {status.label}
            </span>
            <span className="font-mono text-2xs tabular-nums text-ops-muted">
              {/* An unstaffed call is the one thing on this row that is a
                  problem rather than a fact, so it is the one thing tinted. */}
              {units.length === 0 && (
                <span className="font-semibold text-sc-fg">No units · </span>
              )}
              {timeAgo(call.created_at, now)}
            </span>
          </span>
        </span>

        {/* Who is on it, without having to open the card. */}
        {units.length > 0 && (
          <span className="mt-2.5 flex flex-wrap gap-1">
            {units.map((u) => (
              <span
                key={u.id}
                className="rounded-xs border border-marshal/30 bg-marshal/10 px-2 py-1
                  text-2xs font-bold text-marshal-fg"
              >
                {unitName(u)}
              </span>
            ))}
          </span>
        )}

        {/* And where it is. Collapses away when the card opens, because the
            expanded view has the same map at a size you can actually zoom. */}
        {!expanded && point && track && (
          <span className="mt-2.5 block">
            <MapThumb track={track} markers={markers} point={point} />
          </span>
        )}
      </button>

      {expanded && !pending && point && track && (
        <div className="border-t border-ops-line px-3 pt-3">
          <MapCanvas
            track={track}
            markers={markers}
            highlight={point}
            className="max-h-[34dvh]"
          />
        </div>
      )}

      {expanded && !pending && !canDispatch && (
        <div className="space-y-3 border-t border-ops-line px-3 py-3">
          <div>
            <FieldLabel>Units dispatched</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {units.length === 0 ? (
                <span className="py-1 text-xs text-ops-dim">None yet.</span>
              ) : (
                units.map((u) => (
                  <span
                    key={u.id}
                    className="inline-flex min-h-9 items-center rounded-sm border
                      border-marshal/30 bg-marshal/10 px-2.5 text-xs font-bold text-marshal-fg"
                  >
                    {unitName(u)}
                  </span>
                ))
              )}
            </div>
          </div>

          {call.notes && (
            <p className="rounded-sm border border-ops-line bg-ops-bg px-3 py-2.5 text-sm leading-relaxed text-ops-muted">
              {call.notes}
            </p>
          )}

          {imOnThisCall ? (
            <Button
              variant="tone"
              tone={HUE.success}
              size="block"
              onClick={() => me && unassignUnit(call.id, me.id)}
            >
              Clear me from this call
            </Button>
          ) : (
            <p className="text-center text-xs text-ops-dim">
              Race control manages this call.
            </p>
          )}
        </div>
      )}

      {expanded && !pending && canDispatch && (
        <div className="space-y-3.5 border-t border-ops-line px-3 py-3">
          {/* Status. No heading above it, same as before — the four chips read
              as a sequence on their own and the card is already labelled. */}
          <div className="flex flex-wrap gap-1.5">
            {STATUS_FLOW.map((s: CallStatus) => (
              <ToggleChip
                key={s}
                size="sm"
                selected={s === call.status}
                tone={CALL_STATUSES[s].color}
                onClick={() => setCallStatus(call.id, s)}
              >
                {CALL_STATUSES[s].label}
              </ToggleChip>
            ))}
          </div>

          {/* Units on this call */}
          <div>
            <FieldLabel>Units dispatched</FieldLabel>
            <div className="flex flex-wrap gap-1.5">
              {units.map((u) => (
                <Button
                  key={u.id}
                  variant="tone"
                  tone={HUE.info}
                  size="sm"
                  onClick={() => unassignUnit(call.id, u.id)}
                  title="Tap to clear this unit"
                >
                  {unitName(u)} <span className="opacity-60">×</span>
                </Button>
              ))}

              {adding
                ? available.map((p) => (
                    <Button
                      key={p.id}
                      variant="tone"
                      tone={HUE.success}
                      size="sm"
                      onClick={() => {
                        assignUnit(call.id, p.id);
                        setAdding(false);
                      }}
                    >
                      + {unitName(p)}
                    </Button>
                  ))
                : null}

              {adding && available.length === 0 && (
                <span className="py-2 text-xs text-ops-dim">
                  No available units.
                </span>
              )}

              <Button
                variant={adding ? "secondary" : "outline"}
                size="sm"
                onClick={() => setAdding((a) => !a)}
              >
                {adding ? "Done" : "+ Assign"}
              </Button>
            </div>
          </div>

          {/* Location + notes */}
          <div className="space-y-2">
            <Input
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
            />
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={() => {
                if (notes !== (call.notes ?? "")) {
                  updateCall(call.id, { notes: notes.trim() || null });
                }
              }}
              rows={2}
              placeholder="Notes…"
            />
          </div>

          {call.status !== "closed" && (
            <Button variant="secondary" size="block" onClick={() => setCallStatus(call.id, nextStatus)}>
              Advance to {CALL_STATUSES[nextStatus].label}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
