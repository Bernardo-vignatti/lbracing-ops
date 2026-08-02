"use client";

/**
 * The dispatch alert tone.
 *
 * Synthesised with WebAudio instead of shipping an mp3: no asset to download on
 * a phone that is already on race-day mobile data, nothing to 404, and it still
 * works with the service worker being network-only.
 *
 * Browsers refuse to make noise until the user has interacted with the page, so
 * the context is created lazily and unlocked by the first tap anywhere — see
 * `armAudioUnlock`.
 */

const MUTE_KEY = "lbracing.sound.muted";

let ctx: AudioContext | null = null;
let armed = false;
const listeners = new Set<() => void>();

type AudioWindow = Window &
  typeof globalThis & { webkitAudioContext?: typeof AudioContext };

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (ctx) return ctx;

  const Ctor =
    window.AudioContext ?? (window as AudioWindow).webkitAudioContext;
  if (!Ctor) return null;

  ctx = new Ctor();
  return ctx;
}

function notify() {
  listeners.forEach((fn) => fn());
}

/** True once the browser will actually let us make a sound. */
export function isAudioReady(): boolean {
  return ctx !== null && ctx.state === "running";
}

export function onAudioStateChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Call from a real user gesture (a click handler), or via `armAudioUnlock`. */
export async function unlockAudio(): Promise<boolean> {
  const audio = getContext();
  if (!audio) return false;

  if (audio.state === "suspended") {
    try {
      await audio.resume();
    } catch {
      return false;
    }
  }

  notify();
  return audio.state === "running";
}

/**
 * Unlocks on the first tap/keypress anywhere in the app, so that by the time a
 * unit is actually dispatched the tone can play without asking for anything.
 */
export function armAudioUnlock(): () => void {
  if (typeof window === "undefined" || armed) return () => {};
  armed = true;

  const events = ["pointerdown", "keydown", "touchstart"] as const;
  const once = () => {
    unlockAudio().then((ok) => {
      if (ok) events.forEach((e) => window.removeEventListener(e, once));
    });
  };

  events.forEach((e) => window.addEventListener(e, once, { passive: true }));

  return () => {
    armed = false;
    events.forEach((e) => window.removeEventListener(e, once));
  };
}

export function isMuted(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(MUTE_KEY) === "1";
}

/** Muting is per device: the phone in your pocket, not your account. */
export function setMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  notify();
}

function beep(audio: AudioContext, at: number, freq: number, ms: number) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();

  osc.type = "square";
  osc.frequency.setValueAtTime(freq, at);

  // Ramped rather than switched, otherwise every note starts with a click.
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(0.22, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + ms / 1000);

  osc.connect(gain).connect(audio.destination);
  osc.start(at);
  osc.stop(at + ms / 1000 + 0.02);
}

/** Two rising double-beeps — reads as "you specifically" and not as a notification. */
export function playDispatchTone(): boolean {
  if (isMuted()) return false;

  const audio = getContext();
  if (!audio || audio.state !== "running") return false;

  const t = audio.currentTime;
  beep(audio, t, 880, 140);
  beep(audio, t + 0.18, 1320, 140);
  beep(audio, t + 0.5, 880, 140);
  beep(audio, t + 0.68, 1320, 220);
  return true;
}

/** Long-short-long, the pattern used by pager-style alerts. */
export function vibrateAlert() {
  if (typeof navigator === "undefined" || !("vibrate" in navigator)) return;
  if (isMuted()) return;
  navigator.vibrate([220, 90, 220, 90, 340]);
}
