import Link from "next/link";
import { Bell, CheckCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { ConfirmButton } from "@/components/ui/confirm-button";
import type { NotificationRow } from "@/types/db";
import { clearReadAction, markAllReadAction, markReadAction } from "./actions";
import { ActionButton } from "./action-button";
import { PushSetup } from "@/features/push/push-setup";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const session = await requireUser();
  const supabase = await createClient();
  const { data } = await supabase
    .from("notifications")
    .select("id, user_id, title, body, link, source_type, is_read, created_at")
    .eq("user_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(100);
  const items = (data ?? []) as NotificationRow[];
  const unread = items.filter((n) => !n.is_read).length;

  return (
    <div>
      <PageHeader
        title="Notifications"
        icon={<Bell className="h-6 w-6" />}
        description={unread ? `${unread} unread` : "You're all caught up"}
        actions={
          items.length > 0 && (
            <>
              {unread > 0 && (
                <ActionButton action={markAllReadAction} variant="outline" size="sm">
                  <CheckCheck className="h-4 w-4" /> Mark all read
                </ActionButton>
              )}
              <ConfirmButton
                action={clearReadAction}
                title="Clear read notifications?"
                message="All notifications you've already read will be removed."
                confirmLabel="Clear"
                variant="outline"
                size="sm"
              >
                Clear read
              </ConfirmButton>
            </>
          )
        }
      />
      <div className="mb-5">
        <PushSetup />
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="No notifications yet"
          description="Reminders, EMI due dates and upcoming events will show up here."
        />
      ) : (
        <Card>
          <ul className="divide-y divide-brand-50">
            {items.map((n) => (
              <li key={n.id} className={cn("flex items-start gap-3 px-4 py-3 sm:px-5", !n.is_read && "bg-gold-50/60")}>
                <span
                  className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.is_read ? "bg-transparent" : "bg-gold-500")}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm text-brand-950", !n.is_read && "font-semibold")}>{n.title}</p>
                  {n.body && <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>}
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    <span>{formatDateTime(n.created_at)}</span>
                    {n.link && (
                      <Link href={n.link} className="font-medium text-brand-600 hover:text-brand-800">
                        Open →
                      </Link>
                    )}
                  </div>
                </div>
                {!n.is_read && (
                  <ActionButton action={markReadAction.bind(null, n.id)} variant="ghost" size="sm">
                    Mark read
                  </ActionButton>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
