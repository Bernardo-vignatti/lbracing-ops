"use client";

import { useEffect, useState } from "react";
import { useOps } from "./OpsProvider";
import { Button, IconButton } from "./ui/Button";
import { BellIcon, BellSlashIcon } from "./ui/icons";
import { INCIDENT_TYPES } from "@/lib/constants";
import { HUE, tone } from "@/lib/tone";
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
 *
 * This is the loudest thing the product ever says, and it used to be drawn as
 * a modest tinted card the same size as everything else at the bottom of the
 * screen. It now takes the full width, sits on its own scrim, carries the call
 * number at display size in the mono face, and is the only surface in the app
 * with a coloured edge on all four sides.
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
        className="mx-auto max-w-md overflow-hidden rounded-xl border-2 shadow-alert
          backdrop-blur-md"
        style={{
          ...tone(meta?.color ?? HUE.brand),
          borderColor: "var(--tone-edge)",
          background: "var(--tone-tint)",
        }}
      >
        <p
          className="border-b px-4 py-2 text-2xs font-black tracking-widest uppercase"
          style={{
            color: "var(--tone-fg)",
            borderColor: "var(--tone-edge)",
            background: "var(--tone-tint-lift)",
          }}
        >
          You are dispatched
        </p>

        <div className="px-4 pt-3 pb-4">
          <p className="flex items-baseline gap-2 leading-none">
            <span className="font-mono text-2xl font-bold tabular-nums text-ops-text">
              #{alert.callId}
            </span>
            <span
              className="text-lg font-black tracking-tight"
              style={{ color: "var(--tone-fg)" }}
            >
              · {meta?.short ?? "CALL"}
            </span>
          </p>
          <p className="mt-1.5 text-sm text-ops-text">
            {call?.location || "Location TBC"}
          </p>

          {audioBlocked && (
            <p className="mt-2 text-2xs text-ops-muted">
              Sound is blocked until you tap — this button counts.
            </p>
          )}

          <Button
            variant="inverse"
            size="block"
            onClick={() => {
              unlockAudio();
              acknowledgeAlert();
            }}
            className="mt-3 text-base font-black"
          >
            Acknowledge
          </Button>
        </div>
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
    <IconButton
      label={muted ? "Turn alert sound on" : "Turn alert sound off"}
      title={muted ? "Alert sound off" : "Alert sound on"}
      variant="outline"
      onClick={() => {
        const next = !muted;
        setMutedState(next);
        setMuted(next);
        if (!next) unlockAudio();
      }}
      className={className}
    >
      {muted ? (
        <BellSlashIcon className="text-medical-fg" />
      ) : (
        <BellIcon />
      )}
    </IconButton>
  );
}
