import { AppShell } from "@/components/layout/app-shell";
import { ServiceWorkerRegister } from "@/features/push/push-setup";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const session = await requireUser();
  const supabase = await createClient();
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", session.userId)
    .eq("is_read", false);

  return (
    <AppShell
      user={{ name: session.profile.full_name || session.profile.email, role: session.profile.role }}
      modules={session.modules.map((m) => ({ key: m.key, name: m.name }))}
      isAdmin={session.isAdmin}
      unread={count ?? 0}
    >
      <ServiceWorkerRegister />
      {children}
    </AppShell>
  );
}
