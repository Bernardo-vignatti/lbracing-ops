"use client";

import { useEffect, useState } from "react";
import { useOps } from "@/components/OpsProvider";
import { MapCanvas } from "@/components/map/MapCanvas";
import { MapEditor } from "@/components/map/MapEditor";
import { ToggleChip } from "@/components/ui/Chip";
import { EmptyState, Panel, PanelHeader, SectionHeader, Skeleton } from "@/components/ui/Surface";
import { canEditMap } from "@/lib/permissions";
import { HUE } from "@/lib/tone";

export default function MapPage() {
  const { me, ready } = useOps();
  const editable = canEditMap(me?.role);

  return (
    <div className="space-y-3 pb-4">
      <SectionHeader
        title="Track Map"
        aside={
          <span className="font-mono text-xs text-ops-dim">
            {editable ? "Editor" : "View only"}
          </span>
        }
      />

      {!ready ? (
        <Skeleton className="h-[50dvh]" />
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
      <EmptyState
        title="No map yet"
        hint="Race control sets the track map up from this page."
      />
    );
  }

  return (
    <div className="space-y-3">
      {tracks.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {tracks.map((t) => (
            <ToggleChip
              key={t.id}
              size="sm"
              selected={t.id === shownTrackId}
              onClick={() => {
                setShownTrackId(t.id);
                setSelectedId(null);
              }}
            >
              {t.name}
              {t.id === activeTrackId && (
                <span className="rounded-xs border border-clear/30 bg-clear/15 px-1.5 py-0.5 text-2xs font-bold text-clear-fg">
                  ACTIVE
                </span>
              )}
            </ToggleChip>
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
        <Panel flush>
          <PanelHeader title="Locations" />
          <ul className="flex flex-wrap gap-1.5 p-2.5">
            {markers.map((m) => (
              <li key={m.id}>
                <ToggleChip
                  size="sm"
                  selected={m.id === selectedId}
                  tone={HUE.success}
                  onClick={() =>
                    setSelectedId((id) => (id === m.id ? null : m.id))
                  }
                >
                  {m.name}
                </ToggleChip>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
