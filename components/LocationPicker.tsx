"use client";

import { useState } from "react";
import Link from "next/link";
import { MapCanvas } from "./map/MapCanvas";
import { useOps } from "./OpsProvider";
import { Button } from "./ui/Button";
import { FieldLabel, Input } from "./ui/Field";
import { Skeleton } from "./ui/Surface";
import { MapIcon } from "./ui/icons";
import { COMMON_LOCATIONS } from "@/lib/constants";
import { gridRef, nearestMarker } from "@/lib/map";
import type { MapPoint } from "@/lib/types";

/**
 * Location entry for a new call.
 *
 * The map is ours now, drawn in the Map tab and stored in Supabase, so a tap on
 * a pin *is* the location — no typing, no third-party site to be down when the
 * race is on. Tapping bare track picks the nearest pin if there is one close by
 * and falls back to a grid square, which is still something you can say out
 * loud. The text field stays: some calls happen somewhere nobody has pinned.
 *
 * Anything picked off the map also reports its coordinates, which is what lets
 * the board draw the crop of the map on the call card afterwards.
 */
export function LocationPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string, point?: MapPoint | null) => void;
}) {
  const { activeTrack, markersForTrack, canDispatch, ready } = useOps();
  const [showMap, setShowMap] = useState(false);

  const markers = markersForTrack(activeTrack?.id ?? null);
  const selected = markers.find((m) => m.name === value) ?? null;

  // Once the map has pins, they are the names dispatch should be using — the
  // generic list is only there to fill the gap before anyone has drawn one.
  const chipSource = markers.length
    ? markers.map((m) => m.name)
    : COMMON_LOCATIONS;

  const query = value.trim().toLowerCase();
  const suggestions = query
    ? chipSource
        .filter((l) => l.toLowerCase().includes(query) && l.toLowerCase() !== query)
        .slice(0, 6)
    : chipSource.slice(0, 8);

  /** A chip carries its pin's coordinates when the name matches one. */
  function pickByName(name: string) {
    const marker = markers.find((m) => m.name === name);
    onChange(name, marker ? { x: marker.x, y: marker.y } : null);
  }

  function pickOnMap(pt: MapPoint) {
    const near = nearestMarker(markers, pt);
    if (near) onChange(near.name, { x: near.x, y: near.y });
    else onChange(gridRef(pt), pt);
  }

  return (
    <div>
      <FieldLabel>Location</FieldLabel>
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value, null)}
        placeholder="e.g. Turn 3, Pit Exit, Bay Harbor Bridge"
      />

      <div className="mt-2 flex flex-wrap gap-1.5">
        {suggestions.map((l) => (
          <Button
            key={l}
            variant="outline"
            size="sm"
            onClick={() => pickByName(l)}
            className={
              l === value ? "border-clear/50 bg-clear/10 text-clear-fg" : undefined
            }
          >
            {l}
          </Button>
        ))}
      </div>

      <div className="mt-3">
        {!showMap ? (
          <Button
            variant="outline"
            size="block"
            onClick={() => setShowMap(true)}
          >
            <MapIcon size={18} />
            Pick on track map
          </Button>
        ) : (
          <div className="overflow-hidden rounded-md border border-ops-border">
            <div className="flex items-center justify-between gap-2 border-b border-ops-line bg-ops-raised px-3 py-2">
              <span className="min-w-0 truncate text-xs text-ops-muted">
                {selected ? (
                  <span className="font-semibold text-clear-fg">
                    {selected.name}
                  </span>
                ) : (
                  `Tap a pin, or anywhere on ${activeTrack?.name ?? "the track"}.`
                )}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowMap(false)}
                className="-mr-1.5 shrink-0 text-ops-accent-fg hover:text-ops-accent-fg"
              >
                Hide
              </Button>
            </div>

            {!ready ? (
              <Skeleton className="h-[38dvh] rounded-none border-0" />
            ) : !activeTrack ? (
              <div className="p-4 text-center">
                <p className="text-sm text-ops-muted">
                  No track map has been set up yet.
                </p>
                {canDispatch && (
                  <Link
                    href="/map"
                    className="mt-3 inline-flex min-h-11 items-center justify-center
                      rounded-md border border-ops-border bg-ops-raised px-4 text-sm
                      font-semibold transition-ui
                      hover:border-ops-strong hover:bg-ops-elevated"
                  >
                    Open Map Editor
                  </Link>
                )}
              </div>
            ) : (
              <MapCanvas
                track={activeTrack}
                markers={markers}
                selectedMarkerId={selected?.id ?? null}
                onMarkerTap={(m) => onChange(m.name, { x: m.x, y: m.y })}
                onMapTap={pickOnMap}
                className="max-h-[42dvh]"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
