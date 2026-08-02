import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Wordmark } from "@/components/Wordmark";
import { SignOutButton } from "@/components/SignOutButton";

export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, display_name")
    .eq("id", user.id)
    .single();

  // Already approved — no reason to sit on this screen.
  if (profile && profile.role !== "pending") redirect("/");

  return (
    <div className="flex min-h-dvh items-center justify-center px-5">
      <div className="w-full max-w-sm text-center">
        <Wordmark size="lg" />

        <div className="mt-8 rounded-2xl border border-ops-border bg-ops-surface p-6">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-sc/15 text-2xl">
            ⏳
          </div>
          <h1 className="text-lg font-bold">Awaiting approval</h1>
          <p className="mt-2 text-sm leading-relaxed text-ops-muted">
            Your account was created{profile?.display_name ? `, ${profile.display_name}` : ""}.
            An admin needs to assign you to a team before you can see the
            dispatch board. Ping them in Discord if it&apos;s urgent.
          </p>

          <div className="mt-6">
            <SignOutButton className="w-full rounded-xl border border-ops-border py-3 text-sm font-semibold text-ops-muted transition hover:text-ops-text" />
          </div>
        </div>
      </div>
    </div>
  );
}
