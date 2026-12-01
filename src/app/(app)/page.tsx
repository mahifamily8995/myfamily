import Link from "next/link";
import { ArrowRight, CalendarDays, ShieldAlert } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MODULE_UI } from "@/lib/modules";
import { daysUntil, formatShortDay, todayISO } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { PushSetup } from "@/features/push/push-setup";
import type { CalendarItem } from "@/types/db";

export const metadata = { title: "Dashboard" };

const TYPE_TONE: Record<string, BadgeTone> = {
  emi: "red",
  emi_paid: "green",
  fee: "red",
  birthday: "gold",
  anniversary: "gold",
  trip: "blue",
  activity: "brand",
  child_date: "gold",
};
const TYPE_LABEL: Record<string, string> = {
  emi: "EMI",
  emi_paid: "EMI paid",
  fee: "Fee",
  birthday: "Birthday",
  anniversary: "Anniversary",
  trip: "Trip",
  activity: "Class",
  child_date: "School",
  event: "Event",
  appointment: "Appointment",
  holiday: "Holiday",
};

function greeting() {
  const h = Number(
    new Intl.DateTimeFormat("en-SG", { hour: "numeric", hour12: false, timeZone: "Asia/Singapore" }).format(
      new Date(),
    ),
  );
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string }>;
}) {
  const { denied } = await searchParams;
  const session = await requireUser();
  const supabase = await createClient();

  const from = todayISO();
  const to = new Date(new Date(from + "T00:00:00Z").getTime() + 14 * 86_400_000).toISOString().slice(0, 10);
  const { data: upcomingRaw } = await supabase.rpc("calendar_items", { p_from: from, p_to: to });
  const upcoming = ((upcomingRaw ?? []) as CalendarItem[])
    .filter((i) => i.item_type !== "activity" && i.item_type !== "emi_paid")
    .slice(0, 8);

  const firstName = (session.profile.full_name || "there").split(" ")[0];

  return (
    <div className="space-y-6">
      {/* Welcome banner */}
      <section className="bg-brand-gradient relative overflow-hidden rounded-2xl px-5 py-6 text-white shadow-lg sm:px-7 sm:py-8">
        <div className="pointer-events-none absolute -top-16 -right-10 h-56 w-56 rounded-full bg-gold-400/20 blur-3xl" />
        <div className="pointer-events-none absolute right-0 bottom-0 h-px w-2/3 bg-gradient-to-l from-gold-400/80 to-transparent" />
        <p className="text-sm text-gold-300">{greeting()},</p>
        <h1 className="font-display mt-1 text-2xl font-bold tracking-wide text-gold-gradient sm:text-3xl">
          {firstName}
        </h1>
        <p className="mt-2 text-sm text-brand-100">Your Life. Your Family. Your Future.</p>
      </section>

      <PushSetup compact />

      {denied && (
        <div className="flex items-center gap-2 rounded-xl border border-gold-300 bg-gold-50 px-4 py-3 text-sm text-gold-800">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          You don&apos;t have access to that page. Ask the Admin if you need it.
        </div>
      )}

      {/* Module tiles */}
      {session.modules.length === 0 ? (
        <EmptyState
          title="No modules yet"
          description="The Admin hasn't given you access to any modules yet. Please ask them to turn some on for you."
        />
      ) : (
        <section aria-label="Modules" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-3">
          {session.modules.map((m) => {
            const ui = MODULE_UI[m.key];
            const Icon = ui.icon;
            return (
              <Link
                key={m.key}
                href={ui.route}
                className="group relative flex flex-col rounded-2xl border border-brand-100 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-gold-400 hover:shadow-md sm:p-5"
              >
                <span className="bg-brand-gradient mb-3 flex h-11 w-11 items-center justify-center rounded-full ring-2 ring-gold-400/70">
                  <Icon className="h-5 w-5 text-gold-300" />
                </span>
                <span className="font-semibold text-brand-900">{m.name}</span>
                <span className="mt-1 line-clamp-2 hidden text-xs text-slate-500 sm:block">
                  {m.description}
                </span>
                {!m.canEdit && (
                  <Badge tone="slate" className="absolute top-3 right-3">
                    View only
                  </Badge>
                )}
                <ArrowRight className="absolute right-4 bottom-4 hidden h-4 w-4 text-gold-600 opacity-0 transition group-hover:opacity-100 sm:block" />
              </Link>
            );
          })}
        </section>
      )}

      {/* Upcoming */}
      <Card>
        <CardHeader
          title="Coming up (next 14 days)"
          action={
            session.modules.some((m) => m.key === "calendar") ? (
              <Link href="/calendar" className="text-sm font-medium text-brand-600 hover:text-brand-800">
                Calendar →
              </Link>
            ) : null
          }
        />
        {upcoming.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            <CalendarDays className="mx-auto mb-2 h-6 w-6 text-gold-500" />
            Nothing scheduled in the next two weeks.
          </div>
        ) : (
          <ul className="divide-y divide-brand-50">
            {upcoming.map((item) => {
              const d = daysUntil(item.start_value);
              return (
                <li key={item.id}>
                  <Link
                    href={item.link ?? "/calendar"}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-brand-50/50 sm:px-5"
                  >
                    <div className="w-20 shrink-0 text-xs">
                      <p className="font-semibold text-brand-800">{formatShortDay(item.start_value)}</p>
                      <p className={d <= 1 ? "text-red-600" : "text-slate-500"}>
                        {d === 0 ? "Today" : d === 1 ? "Tomorrow" : `in ${d} days`}
                      </p>
                    </div>
                    <p className="min-w-0 flex-1 truncate text-sm text-brand-950">{item.title}</p>
                    <Badge tone={TYPE_TONE[item.item_type] ?? "slate"}>
                      {TYPE_LABEL[item.item_type] ?? item.item_type}
                    </Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
