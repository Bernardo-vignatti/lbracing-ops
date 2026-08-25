"use client";

import { useState } from "react";
import { useOps } from "@/components/OpsProvider";
import { Button } from "@/components/ui/Button";
import { Pill } from "@/components/ui/Chip";
import { Input } from "@/components/ui/Field";
import { EmptyState, SectionHeader } from "@/components/ui/Surface";
import { ROLE_LABELS } from "@/lib/constants";
import { unitName } from "@/lib/format";
import { HUE } from "@/lib/tone";
import type { Profile, Role } from "@/lib/types";

const ASSIGNABLE: Role[] = ["staff", "tss", "rrt", "admin"];

export default function AdminPage() {
  const { profiles, me } = useOps();

  const pending = profiles.filter((p) => p.role === "pending");
  const active = profiles.filter((p) => p.role !== "pending");

  return (
    <div className="space-y-5">
      <section>
        <div className="mb-2">
          <SectionHeader title="Pending Approval" count={pending.length} />
        </div>

        {pending.length === 0 ? (
          <EmptyState title="No one is waiting." />
        ) : (
          <ul className="grid gap-2 lg:grid-cols-2">
            {pending.map((p) => (
              <UserRow key={p.id} profile={p} isMe={p.id === me?.id} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2">
          <SectionHeader title="Team" count={active.length} level={2} />
        </div>
        <ul className="grid gap-2 lg:grid-cols-2">
          {active.map((p) => (
            <UserRow key={p.id} profile={p} isMe={p.id === me?.id} />
          ))}
        </ul>
      </section>

      <p className="max-w-[70ch] px-1 pb-4 text-xs leading-relaxed text-ops-dim">
        Removing a user deletes their profile and revokes all access, but their
        login still exists in Supabase. To delete the account itself, go to
        Authentication → Users in the Supabase dashboard.
      </p>
    </div>
  );
}

function UserRow({ profile, isMe }: { profile: Profile; isMe: boolean }) {
  const { updateProfile, deleteProfile } = useOps();
  const [callsign, setCallsign] = useState(profile.callsign ?? "");
  const [confirming, setConfirming] = useState(false);

  return (
    <li
      className={`rounded-lg border bg-ops-surface p-3 transition-ui ${
          // Someone waiting on you is a task, not a row — the card carries the
          // same amber the board uses for "open and unattended".
          profile.role === "pending"
            ? "border-sc/40 hover:border-sc/60"
            : "border-ops-border hover:border-ops-strong"
        }`}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold tracking-tight">
            {unitName(profile)}
            {isMe && (
              <span className="ml-1.5 text-xs font-semibold text-ops-accent-fg">
                you
              </span>
            )}
          </p>
          <p className="truncate font-mono text-xs text-ops-dim">
            {profile.email}
          </p>
        </div>
        <Pill tone={profile.role === "pending" ? HUE.caution : HUE.neutral}>
          {ROLE_LABELS[profile.role]}
        </Pill>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {ASSIGNABLE.map((r) => (
          <Button
            key={r}
            variant={profile.role === r ? "tone" : "outline"}
            tone={HUE.success}
            size="sm"
            onClick={() => updateProfile(profile.id, { role: r })}
            disabled={profile.role === r || isMe}
          >
            {ROLE_LABELS[r]}
          </Button>
        ))}
      </div>

      {isMe && (
        <p className="mt-2 text-xs leading-relaxed text-ops-dim">
          You can&apos;t change your own role — that&apos;s how an admin locks
          themselves out. Another admin has to do it.
        </p>
      )}

      <div className="mt-2.5 flex gap-2">
        <Input
          value={callsign}
          onChange={(e) => setCallsign(e.target.value)}
          onBlur={() => {
            const v = callsign.trim();
            if (v !== (profile.callsign ?? "")) {
              updateProfile(profile.id, { callsign: v || null });
            }
          }}
          placeholder="Callsign"
          className="min-w-0 flex-1"
        />

        {!isMe &&
          (confirming ? (
            <>
              <Button
                variant="danger"
                onClick={() => deleteProfile(profile.id)}
                className="shrink-0"
              >
                Confirm
              </Button>
              <Button
                variant="outline"
                onClick={() => setConfirming(false)}
                className="shrink-0"
              >
                Cancel
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => setConfirming(true)}
              className="shrink-0 enabled:hover:border-medical/50 enabled:hover:text-medical-fg"
            >
              Remove
            </Button>
          ))}
      </div>
    </li>
  );
}
