"use client";

import { MAP_INK } from "./palette";
import { CANVAS_W, canvasHeight, pathD } from "@/lib/map";
import type { MapMarker, MapPoint, Track } from "@/lib/types";

/**
 * The crop of the map that goes on a call card: "Turn 12" as a picture, so a
 * marshal reading the board knows where to go without knowing the corner names
 * by heart.
 *
 * Not the same component as MapCanvas on purpose — this one is inert. No
 * gestures, no state, nothing to capture a scroll on a board that is being
 * flicked through, and cheap enough to have one on every card.
 *
 * `preserveAspectRatio="slice"` fills whatever strip it is given by cropping
 * rather than letterboxing, so the pin stays dead centre at any card width.
 */
export function MapThumb({
  track,
  markers,
  point,
  zoom = 3.5,
  className = "h-24",
}: {
  track: Track;
  markers: MapMarker[];
  point: MapPoint;
  /** How far in to crop. 1 is the whole map. */
  zoom?: number;
  className?: string;
}) {
  const H = canvasHeight(track.aspect);
  const w = CANVAS_W / zoom;
  const h = H / zoom;

  const clamp = (v: number, lo: number, hi: number) =>
    Math.min(hi, Math.max(lo, v));

  const x = clamp(point.x * CANVAS_W - w / 2, 0, Math.max(0, CANVAS_W - w));
  const y = clamp(point.y * H - h / 2, 0, Math.max(0, H - h));

  // Keeps pins and labels roughly the size they are on the full map.
  const k = 1 / zoom;
  const d = pathD(track.path, track.closed, CANVAS_W, H);

  return (
    <svg
      viewBox={`${x} ${y} ${w} ${h}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={`w-full rounded-sm border border-ops-border bg-ops-bg ${className}`}
    >
      {track.image_url && (
        <image
          href={track.image_url}
          x={0}
          y={0}
          width={CANVAS_W}
          height={H}
          preserveAspectRatio="none"
        />
      )}

      {d && (
        <>
          <path
            d={d}
            fill="none"
            style={{ stroke: MAP_INK.casing }}
            strokeWidth={6}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            opacity={0.55}
          />
          <path
            d={d}
            fill="none"
            style={{ stroke: MAP_INK.track }}
            strokeWidth={2.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}

      {markers.map((m) => (
        <circle
          key={m.id}
          cx={m.x * CANVAS_W}
          cy={m.y * H}
          r={4 * k}
          style={{ fill: MAP_INK.pin, stroke: MAP_INK.casing }}
          strokeWidth={1.5 * k}
          opacity={0.75}
        />
      ))}

      <circle
        cx={point.x * CANVAS_W}
        cy={point.y * H}
        r={16 * k}
        fill="none"
        style={{ stroke: MAP_INK.active }}
        strokeWidth={2.5 * k}
        className="animate-pulse-slow"
      />
      <circle
        cx={point.x * CANVAS_W}
        cy={point.y * H}
        r={7 * k}
        style={{ fill: MAP_INK.active, stroke: MAP_INK.casing }}
        strokeWidth={2 * k}
      />
    </svg>
  );
}
