"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { IconButton } from "../ui/Button";
import { FitIcon, MinusIcon, PlusIcon } from "../ui/icons";
import { MAP_INK } from "./palette";
import { CANVAS_W, canvasHeight, pathD } from "@/lib/map";
import type { MapMarker, MapPoint, Track } from "@/lib/types";

const MIN_SCALE = 1;
const MAX_SCALE = 10;
/** Under this much finger travel it was a tap, not a drag. */
const TAP_SLOP_PX = 8;

interface View {
  x: number;
  y: number;
  scale: number;
}

export interface MapCanvasProps {
  track: Track;
  markers: MapMarker[];
  /** Overrides the saved track — the editor passes the path being drawn. */
  path?: MapPoint[];
  closed?: boolean;
  selectedMarkerId?: number | null;
  /** A loose point to flag, e.g. where a call is. Not a marker. */
  highlight?: MapPoint | null;
  /** Draws a handle on every corner of the track path (editor only). */
  showVertices?: boolean;
  draggableMarkers?: boolean;
  onMapTap?: (pt: MapPoint) => void;
  onMarkerTap?: (marker: MapMarker) => void;
  onMarkerMove?: (marker: MapMarker, pt: MapPoint) => void;
  onMarkerMoveEnd?: (marker: MapMarker, pt: MapPoint) => void;
  onVertexTap?: (index: number) => void;
  /** Tailwind height cap, e.g. "max-h-[55dvh]". */
  className?: string;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * The track map itself: background image, the drawn circuit, the pins — plus
 * pan, pinch and wheel zoom. One component for both jobs, because the editor
 * and the dispatch picker have to agree pixel-for-pixel on where things are.
 *
 * SVG rather than a canvas library: the whole map is a path and a few dozen
 * circles, `vectorEffect` keeps the lines crisp at any zoom, and it keeps the
 * project's dependency list at zero.
 */
export function MapCanvas({
  track,
  markers,
  path,
  closed,
  selectedMarkerId = null,
  highlight = null,
  showVertices = false,
  draggableMarkers = false,
  onMapTap,
  onMarkerTap,
  onMarkerMove,
  onMarkerMoveEnd,
  onVertexTap,
  className = "",
}: MapCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const H = canvasHeight(track.aspect);

  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 1 });
  const viewRef = useRef(view);

  const apply = useCallback(
    (next: View) => {
      const scale = clamp(next.scale, MIN_SCALE, MAX_SCALE);
      const w = CANVAS_W / scale;
      const h = H / scale;
      const clamped: View = {
        scale,
        x: clamp(next.x, 0, CANVAS_W - w),
        y: clamp(next.y, 0, H - h),
      };
      viewRef.current = clamped;
      setView(clamped);
    },
    [H]
  );

  // A new background image means a new shape of canvas; start over rather than
  // leaving the view parked somewhere that no longer exists.
  useEffect(() => {
    apply({ x: 0, y: 0, scale: 1 });
  }, [apply, track.id, track.image_url]);

  /**
   * The visible slice of the canvas inside the element. `preserveAspectRatio`
   * letterboxes whenever the element box and the viewBox disagree, so measure
   * the drawn area instead of assuming it fills the element — every tap
   * coordinate depends on getting this right.
   */
  const contentRect = useCallback(() => {
    const rect = svgRef.current!.getBoundingClientRect();
    const boxAspect = CANVAS_W / H;
    const elementAspect = rect.width / rect.height;

    if (elementAspect > boxAspect) {
      const width = rect.height * boxAspect;
      return {
        left: rect.left + (rect.width - width) / 2,
        top: rect.top,
        width,
        height: rect.height,
      };
    }
    const height = rect.width / boxAspect;
    return {
      left: rect.left,
      top: rect.top + (rect.height - height) / 2,
      width: rect.width,
      height,
    };
  }, [H]);

  const toPoint = useCallback(
    (clientX: number, clientY: number): MapPoint => {
      const box = contentRect();
      const v = viewRef.current;
      const ux = v.x + ((clientX - box.left) / box.width) * (CANVAS_W / v.scale);
      const uy = v.y + ((clientY - box.top) / box.height) * (H / v.scale);
      return { x: clamp(ux / CANVAS_W, 0, 1), y: clamp(uy / H, 0, 1) };
    },
    [contentRect, H]
  );

  /** Zoom by `factor`, keeping whatever is under the pointer under it. */
  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const v = viewRef.current;
      const scale = clamp(v.scale * factor, MIN_SCALE, MAX_SCALE);
      if (scale === v.scale) return;

      const box = contentRect();
      const fx =
        clientX === undefined ? 0.5 : clamp((clientX - box.left) / box.width, 0, 1);
      const fy =
        clientY === undefined ? 0.5 : clamp((clientY - box.top) / box.height, 0, 1);

      apply({
        scale,
        x: v.x + (CANVAS_W / v.scale - CANVAS_W / scale) * fx,
        y: v.y + (H / v.scale - H / scale) * fy,
      });
    },
    [apply, contentRect, H]
  );

  // React registers wheel handlers as passive, which cannot preventDefault —
  // without this the page scrolls away underneath the map.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  // --- gestures ------------------------------------------------------------
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    kind: "pan" | "marker";
    marker: MapMarker | null;
    startClient: { x: number; y: number };
    startView: View;
    moved: boolean;
  } | null>(null);
  const pinch = useRef<{
    dist: number;
    center: { x: number; y: number };
  } | null>(null);

  function hitMarker(target: EventTarget | null): MapMarker | null {
    const el = (target as Element | null)?.closest?.("[data-marker-id]");
    if (!el) return null;
    const id = Number(el.getAttribute("data-marker-id"));
    return markers.find((m) => m.id === id) ?? null;
  }

  function onPointerDown(e: React.PointerEvent) {
    // Keeps a drag alive when the finger leaves the map. Throws if the pointer
    // is already gone, which is not a reason to drop the gesture.
    try {
      svgRef.current?.setPointerCapture(e.pointerId);
    } catch {
      /* no capture, still usable */
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = null;
      pinch.current = {
        dist: Math.hypot(a.x - b.x, a.y - b.y),
        center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      };
      return;
    }
    if (pointers.current.size > 2) return;

    const marker = hitMarker(e.target);
    gesture.current = {
      kind: draggableMarkers && marker ? "marker" : "pan",
      marker,
      startClient: { x: e.clientX, y: e.clientY },
      startView: viewRef.current,
      moved: false,
    };
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pinch.current && pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.dist > 0 && dist > 0) {
        zoomAt(
          dist / pinch.current.dist,
          pinch.current.center.x,
          pinch.current.center.y
        );
        pinch.current.dist = dist;
      }
      return;
    }

    const g = gesture.current;
    if (!g) return;

    const dx = e.clientX - g.startClient.x;
    const dy = e.clientY - g.startClient.y;
    if (!g.moved && Math.hypot(dx, dy) > TAP_SLOP_PX) g.moved = true;
    if (!g.moved) return;

    if (g.kind === "marker" && g.marker) {
      onMarkerMove?.(g.marker, toPoint(e.clientX, e.clientY));
      return;
    }

    const box = contentRect();
    apply({
      ...g.startView,
      x: g.startView.x - (dx / box.width) * (CANVAS_W / g.startView.scale),
      y: g.startView.y - (dy / box.height) * (H / g.startView.scale),
    });
  }

  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;

    const g = gesture.current;
    gesture.current = null;
    if (!g) return;

    if (g.moved) {
      if (g.kind === "marker" && g.marker) {
        onMarkerMoveEnd?.(g.marker, toPoint(e.clientX, e.clientY));
      }
      return;
    }

    if (g.marker) {
      onMarkerTap?.(g.marker);
      return;
    }

    const vertex = (e.target as Element | null)?.closest?.("[data-vertex]");
    if (vertex) {
      onVertexTap?.(Number(vertex.getAttribute("data-vertex")));
      return;
    }

    onMapTap?.(toPoint(e.clientX, e.clientY));
  }

  function onPointerCancel(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    gesture.current = null;
  }

  // --- render --------------------------------------------------------------
  // Pins and labels are drawn at 1/scale so they stay the same size on screen
  // however far in you zoom.
  const k = 1 / view.scale;
  const points = path ?? track.path;
  const isClosed = closed ?? track.closed;
  const d = pathD(points, isClosed, CANVAS_W, H);

  return (
    <div className="relative overflow-hidden rounded-md border border-ops-border bg-ops-bg">
      <svg
        ref={svgRef}
        viewBox={`${view.x} ${view.y} ${CANVAS_W / view.scale} ${H / view.scale}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ aspectRatio: `${CANVAS_W} / ${H}`, touchAction: "none" }}
        className={`block w-full select-none ${className}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <defs>
          <pattern
            id="map-grid"
            width={CANVAS_W / 10}
            height={CANVAS_W / 10}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${CANVAS_W / 10} 0 L 0 0 0 ${CANVAS_W / 10}`}
              fill="none"
              style={{ stroke: MAP_INK.grid }}
              strokeWidth="1"
            />
          </pattern>
        </defs>

        {track.image_url ? (
          <image
            href={track.image_url}
            x={0}
            y={0}
            width={CANVAS_W}
            height={H}
            preserveAspectRatio="none"
          />
        ) : (
          <rect x={0} y={0} width={CANVAS_W} height={H} fill="url(#map-grid)" />
        )}

        {d && (
          <>
            {/* Dark casing under the line so it reads over a pale track map. */}
            <path
              d={d}
              fill="none"
              style={{ stroke: MAP_INK.casing }}
              strokeWidth={7}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              opacity={0.55}
            />
            <path
              d={d}
              fill="none"
              style={{ stroke: MAP_INK.track }}
              strokeWidth={3}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}

        {showVertices &&
          points.map((p, i) => (
            <rect
              key={i}
              data-vertex={i}
              x={p.x * CANVAS_W - 5 * k}
              y={p.y * H - 5 * k}
              width={10 * k}
              height={10 * k}
              style={{
                fill: i === 0 ? MAP_INK.active : MAP_INK.vertex,
                stroke: MAP_INK.casing,
              }}
              strokeWidth={1.5 * k}
              className="cursor-pointer"
            />
          ))}

        {highlight && (
          <g style={{ pointerEvents: "none" }}>
            <circle
              cx={highlight.x * CANVAS_W}
              cy={highlight.y * H}
              r={18 * k}
              fill="none"
              style={{ stroke: MAP_INK.active }}
              strokeWidth={2.5 * k}
              opacity={0.7}
            />
            <circle
              cx={highlight.x * CANVAS_W}
              cy={highlight.y * H}
              r={7 * k}
              style={{ fill: MAP_INK.active, stroke: MAP_INK.casing }}
              strokeWidth={2 * k}
            />
          </g>
        )}

        {markers.map((m) => {
          const cx = m.x * CANVAS_W;
          const cy = m.y * H;
          const selected = m.id === selectedMarkerId;
          return (
            <g
              key={m.id}
              data-marker-id={m.id}
              className={draggableMarkers ? "cursor-grab" : "cursor-pointer"}
            >
              {/* Invisible thumb-sized target over the visible dot. */}
              <circle cx={cx} cy={cy} r={16 * k} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={(selected ? 8 : 6) * k}
                style={{
                  fill: selected ? MAP_INK.active : MAP_INK.pin,
                  stroke: MAP_INK.casing,
                }}
                strokeWidth={2 * k}
              />
              <text
                x={cx}
                y={cy - 13 * k}
                textAnchor="middle"
                fontSize={17 * k}
                fontWeight={700}
                strokeWidth={4 * k}
                paintOrder="stroke"
                style={{
                  pointerEvents: "none",
                  fill: selected ? MAP_INK.activeLabel : MAP_INK.label,
                  stroke: MAP_INK.casing,
                }}
              >
                {m.name}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Laid out in a row rather than a column: three 44px controls stacked
          vertically ate a third of the height of a map on a phone. Pinch and
          wheel are still the primary way in — these are the fallback. */}
      <div className="absolute right-2 bottom-2 flex gap-1 rounded-md border border-ops-border bg-ops-surface/85 p-1 backdrop-blur-md">
        <IconButton
          label="Zoom in"
          size="sm"
          variant="ghost"
          onClick={() => zoomAt(1.5)}
        >
          <PlusIcon size={18} />
        </IconButton>
        <IconButton
          label="Zoom out"
          size="sm"
          variant="ghost"
          onClick={() => zoomAt(1 / 1.5)}
        >
          <MinusIcon size={18} />
        </IconButton>
        <IconButton
          label="Fit"
          size="sm"
          variant="ghost"
          onClick={() => apply({ x: 0, y: 0, scale: 1 })}
        >
          <FitIcon size={18} />
        </IconButton>
      </div>
    </div>
  );
}
