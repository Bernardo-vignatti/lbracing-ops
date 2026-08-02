"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function SignOutButton({ className }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    const supabase = createClient();

    // Presence would take us off duty a few seconds from now anyway, but a
    // deliberate sign-out shouldn't leave the panel showing us as available
    // even for that long — and this write needs the session, which is about to
    // be thrown away.
    const { data } = await supabase.auth.getUser();
    if (data.user) {
      await supabase
        .from("profiles")
        .update({ duty_status: "off_duty" })
        .eq("id", data.user.id);
    }

    await supabase.auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <button
      onClick={signOut}
      disabled={busy}
      className={
        className ??
        "rounded-lg border border-ops-border px-3 py-2 text-sm font-medium text-ops-muted transition hover:text-ops-text"
      }
    >
      {busy ? "Signing out…" : "Sign Out"}
    </button>
  );
}
