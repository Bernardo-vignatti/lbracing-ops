"use client";

import { useEffect, useState } from "react";
import { useOps } from "@/components/OpsProvider";
import { MapCanvas } from "@/components/map/MapCanvas";
import { MapEditor } from "@/components/map/MapEditor";
import { canEditMap } from "@/lib/permissions";

export default function MapPage() {
  const { me, ready } = useOps();
  const editable = canEditMap(me?.role);

  return (
    <div className="space-y-3 pb-4">
      <div className="flex items-baseline justify-between px-1">
        <h1 className="text-sm font-bold uppercase tracking-wider text-ops-muted">
          Track Map
        </h1>
        <span className="text-xs text-ops-muted">
          {editable ? "Editor" : "View only"}
        </span>
      </div>

      {!ready ? (
        <div className="h-[50dvh] animate-pulse rounded-2xl border border-ops-border bg-ops-surface" />
      ) : editable ? (
        <MapEditor />
      ) : (
        <MapViewer />
      )}
    </div>
  );
}

/** What TSS and RRT see: the same maps, without the tools to change them. */
function MapViewer() {
  const { tracks, activeTrackId, markersForTrack } = useOps();
  const [shownTrackId, setShownTrackId] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    if (shownTrackId === null && tracks.length > 0) {
      setShownTrackId(activeTrackId ?? tracks[0].id);
    }
  }, [tracks, activeTrackId, shownTrackId]);

  const track = tracks.find((t) => t.id === shownTrackId) ?? null;
  const markers = markersForTrack(shownTrackId);

  if (!track) {
    return (
      <div className="rounded-2xl border border-dashed border-ops-border py-12 text-center">
        <p className="text-sm font-semibold text-ops-muted">No map yet</p>
        <p className="mt-1 text-xs text-ops-muted">
          Race control sets the track map up from this page.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {tracks.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {tracks.map((t) => (
            <button
              key={t.id}
              onClick={() => {
                setShownTrackId(t.id);
                setSelectedId(null);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition active:scale-95 ${
                t.id === shownTrackId
                  ? "bg-ops-accent/20 text-ops-accent"
                  : "border border-ops-border text-ops-muted"
              }`}
            >
              {t.name}
              {t.id === activeTrackId && (
                <span className="rounded bg-clear/20 px-1.5 py-0.5 text-[10px] text-clear">
                  ACTIVE
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      <MapCanvas
        track={track}
        markers={markers}
        selectedMarkerId={selectedId}
        onMarkerTap={(m) => setSelectedId((id) => (id === m.id ? null : m.id))}
        className="max-h-[60dvh]"
      />

      {markers.length > 0 && (
        <div className="rounded-2xl border border-ops-border bg-ops-surface">
          <h2 className="border-b border-ops-border px-3.5 py-2.5 text-sm font-bold">
            Locations
          </h2>
          <ul className="flex flex-wrap gap-1.5 p-2.5">
            {markers.map((m) => (
              <li key={m.id}>
                <button
                  onClick={() => setSelectedId((id) => (id === m.id ? null : m.id))}
                  className={`rounded-lg px-2.5 py-2 text-xs font-semibold transition active:scale-95 ${
                    m.id === selectedId
                      ? "bg-clear/20 text-clear"
                      : "border border-ops-border text-ops-muted"
                  }`}
                >
                  {m.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
