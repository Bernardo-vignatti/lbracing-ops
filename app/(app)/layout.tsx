import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { OpsProvider } from "@/components/OpsProvider";
import { AppShell } from "@/components/AppShell";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // No row yet means the signup trigger has not fired for this account.
  if (!profile || profile.role === "pending") redirect("/pending");

  return (
    <OpsProvider userId={user.id} initialProfile={profile as Profile}>
      <AppShell>{children}</AppShell>
    </OpsProvider>
  );
}
