"use client";

import { useEffect, useState } from "react";
import { useOps } from "./OpsProvider";
import { INCIDENT_TYPES } from "@/lib/constants";
import {
  armAudioUnlock,
  isAudioReady,
  isMuted,
  onAudioStateChange,
  playDispatchTone,
  setMuted,
  unlockAudio,
  vibrateAlert,
} from "@/lib/sound";

/** Repeat until acknowledged — a phone in a pocket gets one shot otherwise. */
const REPEAT_MS = 5_000;
const MAX_REPEATS = 6;

/**
 * "You have been dispatched." Sound, vibration and a banner that will not go
 * away on its own, because the whole point is that the unit might not be
 * looking at the screen when the call comes in.
 */
export function DispatchAlert() {
  const { alert, calls, acknowledgeAlert } = useOps();
  const [audioBlocked, setAudioBlocked] = useState(false);

  // Browsers stay silent until the user has interacted with the page at least
  // once. Arm the unlock on the first tap anywhere so that by the time a call
  // lands the tone can just play.
  useEffect(() => armAudioUnlock(), []);

  useEffect(() => {
    if (!alert) return;

    let fired = 0;
    const ring = () => {
      fired += 1;
      vibrateAlert();
      const played = playDispatchTone();
      setAudioBlocked(!played && !isMuted() && !isAudioReady());
      if (fired >= MAX_REPEATS) clearInterval(timer);
    };

    ring();
    const timer = setInterval(ring, REPEAT_MS);
    return () => clearInterval(timer);
  }, [alert]);

  useEffect(() => onAudioStateChange(() => setAudioBlocked(!isAudioReady())), []);

  if (!alert) return null;

  const call = calls.find((c) => c.id === alert.callId);
  const meta = call ? INCIDENT_TYPES[call.incident_type] : null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-[60] p-3 pb-safe">
      <div
        className="mx-auto max-w-md rounded-2xl border p-3.5 backdrop-blur"
        style={{
          borderColor: meta ? `${meta.color}66` : undefined,
          background: meta ? `${meta.color}1f` : undefined,
        }}
      >
        <p
          className="text-[11px] font-black uppercase tracking-widest"
          style={{ color: meta?.color }}
        >
          You are dispatched
        </p>
        <p className="mt-1 text-lg font-black leading-tight">
          #{alert.callId} · {meta?.short ?? "CALL"}
        </p>
        <p className="text-sm text-ops-text">{call?.location || "Location TBC"}</p>

        {audioBlocked && (
          <p className="mt-2 text-[11px] text-ops-muted">
            Sound is blocked until you tap — this button counts.
          </p>
        )}

        <button
          onClick={() => {
            unlockAudio();
            acknowledgeAlert();
          }}
          className="mt-3 w-full rounded-xl bg-ops-text py-3 text-sm font-black text-ops-bg transition active:scale-[0.98]"
        >
          Acknowledge
        </button>
      </div>
    </div>
  );
}

/** Per-device mute, for the person who is at their desk with speakers on. */
export function SoundToggle({ className }: { className?: string }) {
  const [muted, setMutedState] = useState(false);

  // localStorage is not available during the server render, so read it after.
  useEffect(() => setMutedState(isMuted()), []);

  return (
    <button
      onClick={() => {
        const next = !muted;
        setMutedState(next);
        setMuted(next);
        if (!next) unlockAudio();
      }}
      title={muted ? "Alert sound off" : "Alert sound on"}
      aria-label={muted ? "Turn alert sound on" : "Turn alert sound off"}
      className={
        className ??
        "rounded-lg border border-ops-border px-2.5 py-2 text-sm transition hover:text-ops-text"
      }
    >
      {muted ? "🔕" : "🔔"}
    </button>
  );
}
