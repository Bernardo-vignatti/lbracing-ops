"use client";

import { useEffect, useRef, useState } from "react";
import { MapCanvas } from "./MapCanvas";
import { useOps } from "../OpsProvider";
import { Button } from "../ui/Button";
import { Dot, ToggleChip } from "../ui/Chip";
import { Input } from "../ui/Field";
import { EmptyState, Panel, PanelHeader } from "../ui/Surface";
import { ChevronIcon } from "../ui/icons";
import { measureAspect } from "@/lib/map";
import { HUE } from "@/lib/tone";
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
      <Panel className="p-2.5">
        <div className="flex flex-wrap gap-1.5">
          {tracks.map((t) => (
            <ToggleChip
              key={t.id}
              size="sm"
              selected={t.id === selectedTrackId}
              onClick={() => switchTrack(t.id)}
            >
              {t.name}
              {t.id === activeTrackId && (
                <span className="rounded-xs border border-clear/30 bg-clear/15 px-1.5 py-0.5 text-2xs font-bold text-clear-fg">
                  ACTIVE
                </span>
              )}
            </ToggleChip>
          ))}
          <Button
            variant="outline"
            size="sm"
            onClick={newTrack}
            className="border-dashed"
          >
            + New track
          </Button>
        </div>

        {track && (
          <div className="mt-2.5 flex flex-wrap gap-2 border-t border-ops-line pt-2.5">
            <Input
              key={track.id}
              defaultValue={track.name}
              onBlur={(e) => {
                const v = e.target.value.trim();
                if (v && v !== track.name) updateTrack(track.id, { name: v });
              }}
              placeholder="Track name"
              className="min-w-0 flex-1"
            />

            {track.id !== activeTrackId && (
              <Button
                variant="tone"
                tone={HUE.success}
                onClick={() => setActiveTrack(track.id)}
                className="shrink-0"
              >
                Set as active
              </Button>
            )}

            {confirmingDelete ? (
              <>
                <Button
                  variant="danger"
                  onClick={() => {
                    deleteTrack(track.id);
                    setConfirmingDelete(false);
                    setSelectedTrackId(null);
                  }}
                  className="shrink-0"
                >
                  Delete + pins
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setConfirmingDelete(false)}
                  className="shrink-0"
                >
                  Cancel
                </Button>
              </>
            ) : (
              <Button
                variant="outline"
                onClick={() => setConfirmingDelete(true)}
                className="shrink-0 enabled:hover:border-medical/50 enabled:hover:text-medical-fg"
              >
                Delete
              </Button>
            )}
          </div>
        )}
      </Panel>

      {!track ? (
        <EmptyState
          title="No tracks yet"
          hint="Create one above, then set a background image and start drawing."
        />
      ) : (
        <>
          {/* Mode switch. The hint below it changes with the mode, so it sits
              in a tinted strip rather than as loose grey text — it is the
              instruction for what the next tap on the map will do. */}
          <div className="flex flex-wrap items-center gap-1.5">
            {MODES.map((m) => (
              <ToggleChip
                key={m.id}
                size="sm"
                selected={mode === m.id}
                onClick={() => enterMode(m.id)}
              >
                {m.label}
              </ToggleChip>
            ))}
            <span className="ml-auto self-center font-mono text-2xs tabular-nums text-ops-dim">
              {markers.length} pin{markers.length === 1 ? "" : "s"} ·{" "}
              {(draft ?? track.path).length} corners
            </span>
          </div>

          <p className="rounded-sm border border-ops-line bg-ops-surface px-3 py-2 text-xs text-ops-muted">
            {activeHint}
          </p>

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
            <Panel className="flex gap-2 p-2.5">
              <Input
                autoFocus
                value={pinName}
                onChange={(e) => setPinName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && confirmPin()}
                placeholder="Name this pin — e.g. Turn 3"
                className="min-w-0 flex-1"
              />
              <Button
                variant="tone"
                tone={HUE.success}
                onClick={confirmPin}
                disabled={!pinName.trim()}
                className="shrink-0"
              >
                Add
              </Button>
              <Button
                variant="outline"
                onClick={() => setPendingPin(null)}
                className="shrink-0"
              >
                Cancel
              </Button>
            </Panel>
          )}

          {/* Track path controls */}
          {mode === "path" && (
            <Panel className="flex flex-wrap items-center gap-1.5 p-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDraft((d) => (d ?? []).slice(0, -1))}
                disabled={!draft?.length}
              >
                Undo point
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDraft([])}
                disabled={!draft?.length}
              >
                Clear
              </Button>
              <ToggleChip
                size="sm"
                selected={draftClosed}
                tone={HUE.info}
                onClick={() => setDraftClosed((c) => !c)}
              >
                {draftClosed ? "Closed loop" : "Open line"}
              </ToggleChip>

              <div className="ml-auto flex gap-1.5">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setDraft(null)}
                  disabled={!dirty}
                >
                  Discard
                </Button>
                <Button
                  variant="tone"
                  tone={HUE.success}
                  size="sm"
                  onClick={savePath}
                  disabled={!dirty || saving}
                >
                  {saving ? "Saving…" : "Save track"}
                </Button>
              </div>
            </Panel>
          )}

          {/* Selected pin */}
          {selected && (
            <Panel className="flex gap-2 p-2.5">
              <Input
                key={selected.id}
                defaultValue={selected.name}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (v && v !== selected.name)
                    updateMarker(selected.id, { name: v });
                }}
                className="min-w-0 flex-1"
              />
              <Button
                variant="danger"
                onClick={() => {
                  deleteMarker(selected.id);
                  setSelectedId(null);
                }}
                className="shrink-0"
              >
                Delete pin
              </Button>
            </Panel>
          )}

          {/* Background image */}
          <Panel as="details" flush className="group">
            {/* `list-none` drops the platform triangle, so the chevron has to
                put the affordance back — a summary with no marker at all reads
                as a heading nobody thinks to press. */}
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-3 text-sm font-semibold text-ops-text transition-ui hover:bg-ops-raised/60">
              Background image
              <ChevronIcon
                size={16}
                className="text-ops-dim transition-transform duration-[var(--dur-base)] group-open:rotate-90"
              />
            </summary>
            <div className="space-y-2.5 border-t border-ops-line p-3">
              <p className="max-w-[70ch] text-xs leading-relaxed text-ops-muted">
                The track photo or city map everything is drawn on. Pins and the
                track line are stored as fractions of it, so replacing this image
                with a bigger version of the same map keeps everything in place.
              </p>

              <div className="flex gap-2">
                <Input
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="Paste an image URL"
                  className="min-w-0 flex-1"
                />
                <Button
                  variant="outline"
                  onClick={() => useImage(imageUrl)}
                  disabled={!imageUrl.trim() || busyImage}
                  className="shrink-0"
                >
                  Use
                </Button>
              </div>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  onClick={() => fileInput.current?.click()}
                  disabled={busyImage}
                  className="flex-1"
                >
                  {busyImage ? "Working…" : "Upload image"}
                </Button>
                {track.image_url && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      updateTrack(track.id, { image_url: null, aspect: 1 })
                    }
                    className="shrink-0 enabled:hover:border-medical/50 enabled:hover:text-medical-fg"
                  >
                    Remove
                  </Button>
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
                <p className="truncate font-mono text-2xs text-ops-dim">
                  {track.image_url}
                </p>
              )}
            </div>
          </Panel>

          {/* All pins */}
          {markers.length > 0 && (
            <Panel flush>
              <PanelHeader
                title="Pins"
                aside={
                  <span className="font-mono text-xs tabular-nums text-ops-muted">
                    {markers.length}
                  </span>
                }
              />
              <ul className="p-1.5">
                {markers.map((m) => (
                  <li key={m.id}>
                    <button
                      onClick={() => {
                        setMode("markers");
                        setSelectedId(m.id);
                      }}
                      className={`flex min-h-11 w-full items-center gap-2.5 rounded-sm px-2.5
                        text-left transition-ui ${
                          m.id === selectedId
                            ? "bg-ops-raised text-ops-text"
                            : "hover:bg-ops-raised/60"
                        }`}
                    >
                      <Dot
                        color={m.id === selectedId ? HUE.success : HUE.brand}
                      />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                        {m.name}
                      </span>
                      <span className="shrink-0 font-mono text-2xs tabular-nums text-ops-dim">
                        {Math.round(m.x * 100)}, {Math.round(m.y * 100)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
