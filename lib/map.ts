import type { MapMarker, MapPoint, Track } from "@/lib/types";

/**
 * Geometry for the track map. The map is drawn in its own coordinate space:
 * 1000 units wide, as tall as the background image's aspect ratio makes it.
 * Everything stored in the database is a 0–1 fraction of that box, so swapping
 * the background for a bigger scan of the same circuit leaves the track and
 * every pin exactly where they were.
 *
 * Loading and saving lives in OpsProvider — the board needs the map now, so it
 * shares the one realtime channel with everything else.
 */
export const CANVAS_W = 1000;

/** Storage bucket for background images, created by supabase/schema.sql. */
export const MAP_BUCKET = "track-map";

export function canvasHeight(aspect: number): number {
  return CANVAS_W / (aspect > 0 ? aspect : 1);
}

/** Stand-in for "no track set up yet", so the canvas always has something. */
export const BLANK_TRACK: Track = {
  id: 0,
  name: "Untitled",
  image_url: null,
  aspect: 1,
  path: [],
  closed: true,
  created_by: null,
  created_at: new Date(0).toISOString(),
  updated_at: new Date(0).toISOString(),
};

/** SVG `d` for the drawn circuit, in canvas units. */
export function pathD(
  points: MapPoint[],
  closed: boolean,
  w: number,
  h: number
): string {
  if (points.length < 2) return "";
  const d = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x * w} ${p.y * h}`)
    .join(" ");
  return closed ? `${d} Z` : d;
}

/**
 * Closest pin to a tap, if there is one near enough to be what they meant.
 * `within` is a fraction of the map's width — 0.05 is a comfortable thumb.
 */
export function nearestMarker(
  markers: MapMarker[],
  pt: MapPoint,
  within = 0.05
): MapMarker | null {
  let best: MapMarker | null = null;
  let bestDist = within;

  for (const m of markers) {
    const dist = Math.hypot(m.x - pt.x, m.y - pt.y);
    if (dist <= bestDist) {
      best = m;
      bestDist = dist;
    }
  }
  return best;
}

const GRID_CELLS = 10;

/**
 * Fallback name for a tap in the middle of nowhere: "Grid E4". Short enough to
 * read out over comms, and it lands in the same square on everyone's screen.
 */
export function gridRef(pt: MapPoint): string {
  const cell = (v: number) =>
    Math.min(GRID_CELLS - 1, Math.max(0, Math.floor(v * GRID_CELLS)));
  return `Grid ${String.fromCharCode(65 + cell(pt.x))}${cell(pt.y) + 1}`;
}

/**
 * The other direction, for calls saved before coordinates were recorded: turns
 * "Grid E4" back into the middle of that square so the board can still show it.
 */
export function parseGridRef(label: string): MapPoint | null {
  const match = /^grid\s*([a-j])\s*(\d{1,2})$/i.exec(label.trim());
  if (!match) return null;

  const col = match[1].toUpperCase().charCodeAt(0) - 65;
  const row = Number(match[2]) - 1;
  if (row < 0 || row >= GRID_CELLS) return null;

  return {
    x: (col + 0.5) / GRID_CELLS,
    y: (row + 0.5) / GRID_CELLS,
  };
}

/**
 * Where a call happened, best effort: the coordinates it was saved with, else a
 * pin with that exact name, else a grid reference. Null means "we only have
 * text" and the board skips the map for that call.
 */
export function locationPoint(
  location: string,
  saved: { x: number | null; y: number | null },
  markers: MapMarker[]
): MapPoint | null {
  if (saved.x !== null && saved.y !== null) return { x: saved.x, y: saved.y };

  const named = markers.find(
    (m) => m.name.toLowerCase() === location.trim().toLowerCase()
  );
  if (named) return { x: named.x, y: named.y };

  return parseGridRef(location);
}

/** Reads an image's aspect ratio, so the canvas can match it exactly. */
export function measureAspect(url: string): Promise<number> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () =>
      resolve(img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1);
    img.onerror = () => resolve(1);
    img.src = url;
  });
}
