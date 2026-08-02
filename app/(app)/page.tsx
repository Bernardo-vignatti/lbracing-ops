"use client";

import { useEffect, useState } from "react";
import { useOps } from "@/components/OpsProvider";
import { CallCard } from "@/components/CallCard";
import { UnitsPanel } from "@/components/UnitsPanel";
import { QuickDeployBar } from "@/components/QuickDeployBar";

export default function DispatchPage() {
  const { activeCalls, ready, canDispatch } = useOps();
  const [expanded, setExpanded] = useState<number | null>(null);

  // One ticker for the whole board so every "4m ago" advances together
  // instead of each card running its own timer.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className={`grid gap-4 md:grid-cols-[1fr_300px] md:pb-4 ${
        canDispatch ? "pb-28" : "pb-4"
      }`}
    >
      <div className="min-w-0">
        {canDispatch && (
          <div className="mb-3 hidden md:block">
            <QuickDeployBar />
          </div>
        )}

        <div className="mb-2 flex items-baseline justify-between px-1">
          <h1 className="text-sm font-bold uppercase tracking-wider text-ops-muted">
            Active Calls
          </h1>
          <span className="text-sm tabular-nums text-ops-muted">
            {activeCalls.length}
          </span>
        </div>

        {!ready ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-[68px] animate-pulse rounded-2xl border border-ops-border bg-ops-surface"
              />
            ))}
          </div>
        ) : activeCalls.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ops-border py-12 text-center">
            <p className="text-sm font-semibold text-ops-muted">Board clear</p>
            <p className="mt-1 text-xs text-ops-muted">
              {canDispatch
                ? "Use a Quick Deploy button to open a call."
                : "Nothing active. Calls will appear here as race control opens them."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {activeCalls.map((call) => (
              <CallCard
                key={call.id}
                call={call}
                now={now}
                expanded={expanded === call.id}
                onToggle={() =>
                  setExpanded((e) => (e === call.id ? null : call.id))
                }
              />
            ))}
          </div>
        )}
      </div>

      <UnitsPanel selectedCallId={expanded} />

      {canDispatch && (
        <div className="md:hidden">
          <QuickDeployBar />
        </div>
      )}
    </div>
  );
}
