"use client";

import { useEffect, useRef, useState } from "react";
import { MapCanvas } from "./MapCanvas";
import { useOps } from "../OpsProvider";
import { measureAspect } from "@/lib/map";
import type { MapMarker, MapPoint } from "@/lib/types";

type Mode = "view" | "path" | "markers";

const MODES: { id: Mode; label: string; hint: string }[] = [
  { id: "view", label: "Look", hint: "Drag to pan, pinch or scroll to zoom." },
  {
    id: "path",
    label: "Draw track",
    hint: "Tap along the circuit to lay down the line. Tap a corner handle to delete it.",
  },
  {
    id: "markers",
    label: "Pins",
    hint: "Tap the map to drop a pin. Drag a pin to move it, tap one to rename or delete.",
  },
];

/**
 * Map Editor — staff and admins only, enforced by RLS on tracks and map_markers
 * as well as by this component being hidden.
 *
 * Several circuits can be drawn and kept; exactly one is *active*, and that is
 * the one dispatch picks locations from. Editing an inactive track is safe —
 * nothing on the board moves until it is made active.
 *
 * The track path is edited as a draft and saved in one go (drawing a circuit is
 * a dozen taps and you want an undo), while pins save as you go, because each
 * one is a single deliberate action and someone else may be dispatching against
 * them right now.
 */
export function MapEditor() {
  const {
    tracks,
    activeTrackId,
    markersForTrack,
    createTrack,
    updateTrack,
    deleteTrack,
    setActiveTrack,
    uploadTrackImage,
    addMarker,
    updateMarker,
    deleteMarker,
  } = useOps();

  const [selectedTrackId, setSelectedTrackId] = useState<number | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState<MapPoint[] | null>(null);
  const [draftClosed, setDraftClosed] = useState(true);
  const [saving, setSaving] = useState(false);

  const [pendingPin, setPendingPin] = useState<MapPoint | null>(null);
  const [pinName, setPinName] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dragging, setDragging] = useState<{
    id: number;
    x: number;
    y: number;
  } | null>(null);

  const [imageUrl, setImageUrl] = useState("");
  const [busyImage, setBusyImage] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  // Land on whatever the server is racing on; the picker is right there to
  // switch to another one.
  useEffect(() => {
    if (selectedTrackId === null && tracks.length > 0) {
      setSelectedTrackId(activeTrackId ?? tracks[0].id);
    }
  }, [tracks, activeTrackId, selectedTrackId]);

  const track = tracks.find((t) => t.id === selectedTrackId) ?? null;
  const markers = markersForTrack(selectedTrackId);
  const dirty = draft !== null;

  function switchTrack(id: number) {
    setSelectedTrackId(id);
    setDraft(null);
    setPendingPin(null);
    setSelectedId(null);
    setConfirmingDelete(false);
    setMode("view");
  }

  async function newTrack() {
    const id = await createTrack(`Track ${tracks.length + 1}`);
    if (id !== null) switchTrack(id);
  }

  function enterMode(next: Mode) {
    if (next === "path" && draft === null && track) {
      setDraft(track.path);
      setDraftClosed(track.closed);
    }
    setPendingPin(null);
    setSelectedId(null);
    setMode(next);
  }

  // --- background ----------------------------------------------------------
  async function useImage(url: string) {
    const trimmed = url.trim();
    if (!trimmed || !track) return;
    setBusyImage(true);
    const aspect = await measureAspect(trimmed);
    await updateTrack(track.id, { image_url: trimmed, aspect });
    setImageUrl("");
    setBusyImage(false);
  }

  async function onFile(file: File | undefined) {
    if (!file || !track) return;
    setBusyImage(true);
    const url = await uploadTrackImage(file);
    if (url) {
      const aspect = await measureAspect(url);
      await updateTrack(track.id, { image_url: url, aspect });
    }
    setBusyImage(false);
    if (fileInput.current) fileInput.current.value = "";
  }

  // --- track path ----------------------------------------------------------
  function onMapTap(pt: MapPoint) {
    if (mode === "path") {
      setDraft((d) => [...(d ?? []), pt]);
      return;
    }
    if (mode === "markers") {
      setPendingPin(pt);
      setPinName("");
      setSelectedId(null);
    }
  }

  async function savePath() {
    if (draft === null || !track) return;
    setSaving(true);
    await updateTrack(track.id, { path: draft, closed: draftClosed });
    setSaving(false);
    setDraft(null);
  }

  async function confirmPin() {
    if (!pendingPin || !pinName.trim() || !track) return;
    await addMarker(track.id, pinName, pendingPin);
    setPendingPin(null);
    setPinName("");
  }

  const shownMarkers: MapMarker[] = dragging
    ? markers.map((m) =>
        m.id === dragging.id ? { ...m, x: dragging.x, y: dragging.y } : m
      )
    : markers;

  const selected = markers.find((m) => m.id === selectedId) ?? null;
  const activeHint = MODES.find((m) => m.id === mode)!.hint;

  return (
    <div className="space-y-3">
      {/* Which circuit */}
      <div className="rounded-2xl border border-ops-border bg-ops-surface p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {tracks.map((t) => (
            <button
              key={t.id}
              onClick={() => switchTrack(t.id)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition active:scale-95 ${
                t.id === selectedTrackId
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
          <button
            onClick={newTrack}
            className="rounded-lg border border-dashed border-ops-border px-3 py-2 text-xs font-bold text-ops-muted transition active:scale-95 hover:text-ops-text"
          >
            + New track
          </button>
        </div>

        {track && (
          <div className="mt-2.5 flex flex-wrap gap-2 border-t border-ops-border pt-2.5">
            <input
              key={track.id}
              defaultValue={track.name}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== track.name) updateTrack(track.id, { name: v });
              }}
              placeholder="Track name"
              className="min-w-0 flex-1 rounded-lg border border-ops-border bg-ops-bg px-3 py-2 text-sm outline-none focus:border-ops-accent"
            />

            {track.id !== activeTrackId && (
              <button
                onClick={() => setActiveTrack(track.id)}
                className="shrink-0 rounded-lg bg-clear/20 px-3 py-2 text-xs font-bold text-clear transition active:scale-95"
              >
                Set as active
              </button>
            )}

            {confirmingDelete ? (
              <>
                <button
                  onClick={() => {
                    deleteTrack(track.id);
                    setConfirmingDelete(false);
                    setSelectedTrackId(null);
                  }}
                  className="shrink-0 rounded-lg bg-medical/20 px-3 py-2 text-xs font-bold text-medical"
                >
                  Delete + pins
                </button>
                <button
                  onClick={() => setConfirmingDelete(false)}
                  className="shrink-0 rounded-lg border border-ops-border px-3 py-2 text-xs font-bold text-ops-muted"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                onClick={() => setConfirmingDelete(true)}
                className="shrink-0 rounded-lg border border-ops-border px-3 py-2 text-xs font-bold text-ops-muted transition hover:text-medical"
              >
                Delete
              </button>
            )}
          </div>
        )}
      </div>

      {!track ? (
        <div className="rounded-2xl border border-dashed border-ops-border py-12 text-center">
          <p className="text-sm font-semibold text-ops-muted">No tracks yet</p>
          <p className="mt-1 text-xs text-ops-muted">
            Create one above, then set a background image and start drawing.
          </p>
        </div>
      ) : (
        <>
          {/* Mode switch */}
          <div className="flex flex-wrap gap-1.5">
            {MODES.map((m) => (
              <button
                key={m.id}
                onClick={() => enterMode(m.id)}
                className={`rounded-lg px-3 py-2 text-xs font-bold transition active:scale-95 ${
                  mode === m.id
                    ? "bg-ops-accent/20 text-ops-accent"
                    : "border border-ops-border text-ops-muted"
                }`}
              >
                {m.label}
              </button>
            ))}
            <span className="ml-auto self-center text-[11px] text-ops-muted">
              {markers.length} pin{markers.length === 1 ? "" : "s"} ·{" "}
              {(draft ?? track.path).length} corners
            </span>
          </div>

          <p className="px-1 text-xs text-ops-muted">{activeHint}</p>

          <MapCanvas
            track={track}
            markers={shownMarkers}
            path={draft ?? undefined}
            closed={draft !== null ? draftClosed : undefined}
            selectedMarkerId={selectedId}
            showVertices={mode === "path"}
            draggableMarkers={mode === "markers"}
            onMapTap={onMapTap}
            onMarkerTap={(m) => {
              if (mode === "markers")
                setSelectedId((id) => (id === m.id ? null : m.id));
            }}
            onMarkerMove={(m, pt) => setDragging({ id: m.id, x: pt.x, y: pt.y })}
            onMarkerMoveEnd={(m, pt) => {
              setDragging(null);
              updateMarker(m.id, { x: pt.x, y: pt.y });
            }}
            onVertexTap={(i) =>
              mode === "path" &&
              setDraft((d) => (d ?? []).filter((_, idx) => idx !== i))
            }
            className="max-h-[52dvh]"
          />

          {/* Naming a freshly dropped pin */}
          {pendingPin && (
            <div className="flex gap-2 rounded-xl border border-ops-border bg-ops-surface p-2.5">
              <input
                autoFocus
                value={pinName}
                onChange={(e) => setPinName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && confirmPin()}
                placeholder="Name this pin — e.g. Turn 3"
                className="min-w-0 flex-1 rounded-lg border border-ops-border bg-ops-bg px-3 py-2.5 text-sm outline-none focus:border-ops-accent"
              />
              <button
                onClick={confirmPin}
                disabled={!pinName.trim()}
                className="shrink-0 rounded-lg bg-clear/20 px-3 py-2.5 text-xs font-bold text-clear disabled:opacity-40"
              >
                Add
              </button>
              <button
                onClick={() => setPendingPin(null)}
                className="shrink-0 rounded-lg border border-ops-border px-3 py-2.5 text-xs font-bold text-ops-muted"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Track path controls */}
          {mode === "path" && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-ops-border bg-ops-surface p-2.5">
              <button
                onClick={() => setDraft((d) => (d ?? []).slice(0, -1))}
                disabled={!draft?.length}
                className="rounded-lg border border-ops-border px-3 py-2 text-xs font-bold text-ops-muted disabled:opacity-40"
              >
                Undo point
              </button>
              <button
                onClick={() => setDraft([])}
                disabled={!draft?.length}
                className="rounded-lg border border-ops-border px-3 py-2 text-xs font-bold text-ops-muted disabled:opacity-40"
              >
                Clear
              </button>
              <button
                onClick={() => setDraftClosed((c) => !c)}
                className={`rounded-lg px-3 py-2 text-xs font-bold ${
                  draftClosed
                    ? "bg-marshal/20 text-marshal"
                    : "border border-ops-border text-ops-muted"
                }`}
              >
                {draftClosed ? "Closed loop" : "Open line"}
              </button>

              <div className="ml-auto flex gap-1.5">
                <button
                  onClick={() => setDraft(null)}
                  disabled={!dirty}
                  className="rounded-lg border border-ops-border px-3 py-2 text-xs font-bold text-ops-muted disabled:opacity-40"
                >
                  Discard
                </button>
                <button
                  onClick={savePath}
                  disabled={!dirty || saving}
                  className="rounded-lg bg-clear/20 px-3 py-2 text-xs font-bold text-clear disabled:opacity-40"
                >
                  {saving ? "Saving…" : "Save track"}
                </button>
              </div>
            </div>
          )}

          {/* Selected pin */}
          {selected && (
            <div className="flex gap-2 rounded-xl border border-ops-border bg-ops-surface p-2.5">
              <input
                key={selected.id}
                defaultValue={selected.name}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && v !== selected.name)
                    updateMarker(selected.id, { name: v });
                }}
                className="min-w-0 flex-1 rounded-lg border border-ops-border bg-ops-bg px-3 py-2.5 text-sm outline-none focus:border-ops-accent"
              />
              <button
                onClick={() => {
                  deleteMarker(selected.id);
                  setSelectedId(null);
                }}
                className="shrink-0 rounded-lg bg-medical/20 px-3 py-2.5 text-xs font-bold text-medical"
              >
                Delete pin
              </button>
            </div>
          )}

          {/* Background image */}
          <details className="rounded-2xl border border-ops-border bg-ops-surface">
            <summary className="cursor-pointer px-3.5 py-3 text-sm font-bold">
              Background image
            </summary>
            <div className="space-y-2.5 border-t border-ops-border p-3.5">
              <p className="text-xs leading-relaxed text-ops-muted">
                The track photo or city map everything is drawn on. Pins and the
                track line are stored as fractions of it, so replacing this image
                with a bigger version of the same map keeps everything in place.
              </p>

              <div className="flex gap-2">
                <input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Paste an image URL"
                  className="min-w-0 flex-1 rounded-lg border border-ops-border bg-ops-bg px-3 py-2.5 text-sm outline-none focus:border-ops-accent"
                />
                <button
                  onClick={() => useImage(imageUrl)}
                  disabled={!imageUrl.trim() || busyImage}
                  className="shrink-0 rounded-lg border border-ops-border px-3 py-2.5 text-xs font-bold text-ops-muted disabled:opacity-40"
                >
                  Use
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => fileInput.current?.click()}
                  disabled={busyImage}
                  className="flex-1 rounded-lg border border-ops-border px-3 py-2.5 text-xs font-bold text-ops-muted disabled:opacity-40"
                >
                  {busyImage ? "Working…" : "Upload image"}
                </button>
                {track.image_url && (
                  <button
                    onClick={() =>
                      updateTrack(track.id, { image_url: null, aspect: 1 })
                    }
                    className="shrink-0 rounded-lg border border-ops-border px-3 py-2.5 text-xs font-bold text-ops-muted transition hover:text-medical"
                  >
                    Remove
                  </button>
                )}
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
              </div>

              {track.image_url && (
                <p className="truncate text-[11px] text-ops-muted">
                  {track.image_url}
                </p>
              )}
            </div>
          </details>

          {/* All pins */}
          {markers.length > 0 && (
            <div className="rounded-2xl border border-ops-border bg-ops-surface">
              <h2 className="border-b border-ops-border px-3.5 py-2.5 text-sm font-bold">
                Pins
              </h2>
              <ul className="p-2">
                {markers.map((m) => (
                  <li key={m.id}>
                    <button
                      onClick={() => {
                        setMode("markers");
                        setSelectedId(m.id);
                      }}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 text-left transition ${
                        m.id === selectedId ? "bg-ops-raised" : ""
                      }`}
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full bg-ops-accent" />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                        {m.name}
                      </span>
                      <span className="shrink-0 text-[11px] tabular-nums text-ops-muted">
                        {Math.round(m.x * 100)}, {Math.round(m.y * 100)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </div>
  );
}
