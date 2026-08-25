"use client";

import { useState } from "react";
import { NewCallModal } from "./NewCallModal";
import { INCIDENT_TYPES, QUICK_DEPLOY_TYPES } from "@/lib/constants";
import { tone } from "@/lib/tone";
import type { IncidentType } from "@/lib/types";

/**
 * The one-tap deploy row. Pinned to the bottom of the screen on phones so it
 * stays inside thumb reach while the board scrolls behind it.
 *
 * These five are the fastest thing anyone does in the product, so they are
 * drawn as instruments rather than buttons: a rule in the incident colour
 * along the top of each tile, the label under it, nothing else competing. The
 * hue is the button — you learn the positions in a session and stop reading
 * the words.
 */
export function QuickDeployBar() {
  const [pendingType, setPendingType] = useState<IncidentType | null>(null);

  return (
    <>
      <div
        className="fixed inset-x-0 bottom-0 z-20 border-t border-ops-border
          bg-ops-bg/92 px-3 pt-3 pb-safe backdrop-blur-md
          md:static md:border-0 md:bg-transparent md:p-0 md:pb-0! md:backdrop-blur-none"
      >
        {/* The cap only bites in the pinned phone/tablet case; on desktop this
            already sits inside the board's left column. Matches .ops-container
            so the first tile lines up with the first call card above it. */}
        <div className="mx-auto grid w-full max-w-[88rem] grid-cols-5 gap-1.5 md:gap-2">
          {QUICK_DEPLOY_TYPES.map((t) => {
            const meta = INCIDENT_TYPES[t];
            return (
              <button
                key={t}
                onClick={() => setPendingType(t)}
                className="group relative flex min-h-[62px] flex-col items-center
                  justify-center overflow-hidden rounded-md border
                  border-[var(--tone-edge)] bg-[var(--tone-tint)] px-1 py-2
                  text-center text-2xs font-black leading-tight tracking-tight
                  text-[var(--tone-fg)]
                  transition-ui
                  hover:bg-[var(--tone-tint-lift)] active:scale-[0.97]
                  md:min-h-[72px] md:text-xs"
                style={tone(meta.color)}
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-0.5 bg-[var(--tone)]"
                />
                {meta.short.split(" ").map((w) => (
                  <span key={w}>{w}</span>
                ))}
              </button>
            );
          })}
        </div>
      </div>

      {pendingType && (
        <NewCallModal
          incidentType={pendingType}
          onClose={() => setPendingType(null)}
        />
      )}
    </>
  );
}
