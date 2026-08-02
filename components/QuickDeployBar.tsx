"use client";

import { useState } from "react";
import { NewCallModal } from "./NewCallModal";
import { INCIDENT_TYPES, QUICK_DEPLOY_TYPES } from "@/lib/constants";
import type { IncidentType } from "@/lib/types";

/**
 * The one-tap deploy row. Pinned to the bottom of the screen on phones so it
 * stays inside thumb reach while the board scrolls behind it.
 */
export function QuickDeployBar() {
  const [pendingType, setPendingType] = useState<IncidentType | null>(null);

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-ops-border bg-ops-bg/95 px-3 pt-3 pb-safe backdrop-blur md:static md:rounded-2xl md:border-0 md:bg-transparent md:p-0 md:pb-0! md:backdrop-blur-none">
        <div className="mx-auto grid max-w-6xl grid-cols-5 gap-1.5 md:gap-2">
          {QUICK_DEPLOY_TYPES.map((t) => {
            const meta = INCIDENT_TYPES[t];
            return (
              <button
                key={t}
                onClick={() => setPendingType(t)}
                className="flex min-h-[58px] flex-col items-center justify-center rounded-xl px-1 py-2 text-center text-[10px] font-black leading-tight tracking-tight transition active:scale-95 md:min-h-[64px] md:text-xs"
                style={{ background: `${meta.color}1f`, color: meta.color }}
              >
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
