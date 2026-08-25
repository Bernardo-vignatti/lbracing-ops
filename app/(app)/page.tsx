"use client";

import { useEffect, useState } from "react";
import { useOps } from "@/components/OpsProvider";
import { CallCard } from "@/components/CallCard";
import { UnitsPanel } from "@/components/UnitsPanel";
import { QuickDeployBar } from "@/components/QuickDeployBar";
import { EmptyState, SectionHeader, Skeleton } from "@/components/ui/Surface";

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
      className={`grid gap-4 md:grid-cols-[minmax(0,1fr)_300px] md:pb-4 lg:gap-5 lg:grid-cols-[minmax(0,1fr)_340px] ${
        canDispatch ? "pb-28" : "pb-4"
      }`}
    >
      <div className="min-w-0">
        {canDispatch && (
          <div className="mb-4 hidden md:block">
            <QuickDeployBar />
          </div>
        )}

        <div className="mb-2">
          <SectionHeader title="Active Calls" count={activeCalls.length} />
        </div>

        {!ready ? (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[76px]" />
            ))}
          </div>
        ) : activeCalls.length === 0 ? (
          <EmptyState
            title="Board clear"
            hint={
              canDispatch
                ? "Use a Quick Deploy button to open a call."
                : "Nothing active. Calls will appear here as race control opens them."
            }
          />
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
