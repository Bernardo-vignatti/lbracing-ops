"use client";

import { useState } from "react";
import { useOps } from "@/components/OpsProvider";
import { ROLE_LABELS } from "@/lib/constants";
import { unitName } from "@/lib/format";
import type { Profile, Role } from "@/lib/types";

const ASSIGNABLE: Role[] = ["staff", "tss", "rrt", "admin"];

export default function AdminPage() {
  const { profiles, me } = useOps();

  const pending = profiles.filter((p) => p.role === "pending");
  const active = profiles.filter((p) => p.role !== "pending");

  return (
    <div className="space-y-4">
      <section>
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h1 className="text-sm font-bold uppercase tracking-wider text-ops-muted">
            Pending Approval
          </h1>
          <span className="text-sm tabular-nums text-ops-muted">
            {pending.length}
          </span>
        </div>

        {pending.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ops-border py-8 text-center text-sm text-ops-muted">
            No one is waiting.
          </div>
        ) : (
          <ul className="space-y-2">
            {pending.map((p) => (
              <UserRow key={p.id} profile={p} isMe={p.id === me?.id} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-baseline justify-between px-1">
          <h2 className="text-sm font-bold uppercase tracking-wider text-ops-muted">
            Team
          </h2>
          <span className="text-sm tabular-nums text-ops-muted">
            {active.length}
          </span>
        </div>
        <ul className="space-y-2">
          {active.map((p) => (
            <UserRow key={p.id} profile={p} isMe={p.id === me?.id} />
          ))}
        </ul>
      </section>

      <p className="px-1 pb-4 text-xs leading-relaxed text-ops-muted">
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
    <li className="rounded-2xl border border-ops-border bg-ops-surface p-3.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">
            {unitName(profile)}
            {isMe && <span className="ml-1.5 text-xs text-ops-accent">you</span>}
          </p>
          <p className="truncate text-xs text-ops-muted">{profile.email}</p>
        </div>
        <span
          className={`shrink-0 rounded-md px-2 py-1 text-[11px] font-bold ${
            profile.role === "pending"
              ? "bg-sc/20 text-sc"
              : "bg-ops-raised text-ops-muted"
          }`}
        >
          {ROLE_LABELS[profile.role]}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {ASSIGNABLE.map((r) => (
          <button
            key={r}
            onClick={() => updateProfile(profile.id, { role: r })}
            disabled={profile.role === r || isMe}
            className={`rounded-lg px-2.5 py-2 text-xs font-bold transition active:scale-95 disabled:cursor-not-allowed ${
              profile.role === r
                ? "bg-clear/20 text-clear"
                : "border border-ops-border text-ops-muted disabled:opacity-40"
            }`}
          >
            {ROLE_LABELS[r]}
          </button>
        ))}
      </div>

      {isMe && (
        <p className="mt-2 text-xs text-ops-muted">
          You can&apos;t change your own role — that&apos;s how an admin locks
          themselves out. Another admin has to do it.
        </p>
      )}

      <div className="mt-2 flex gap-2">
        <input
          value={callsign}
          onChange={(e) => setCallsign(e.target.value)}
          onBlur={() => {
            const v = callsign.trim();
            if (v !== (profile.callsign ?? "")) {
              updateProfile(profile.id, { callsign: v || null });
            }
          }}
          placeholder="Callsign"
          className="min-w-0 flex-1 rounded-lg border border-ops-border bg-ops-bg px-3 py-2 text-sm outline-none focus:border-ops-accent"
        />

        {!isMe &&
          (confirming ? (
            <>
              <button
                onClick={() => deleteProfile(profile.id)}
                className="shrink-0 rounded-lg bg-medical/20 px-3 py-2 text-xs font-bold text-medical"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirming(false)}
                className="shrink-0 rounded-lg border border-ops-border px-3 py-2 text-xs font-bold text-ops-muted"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setConfirming(true)}
              className="shrink-0 rounded-lg border border-ops-border px-3 py-2 text-xs font-bold text-ops-muted transition hover:text-medical"
            >
              Remove
            </button>
          ))}
      </div>
    </li>
  );
}
