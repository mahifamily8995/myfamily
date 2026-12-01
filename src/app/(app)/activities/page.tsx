import { Mail, MapPin, Music, Phone, User } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import { formatInTimeZone } from "date-fns-tz";
import { APP_TZ, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { VisibilityBadge } from "@/components/shared/share-control";
import { deleteActivityAction } from "@/features/activities/actions";
import { ActivityForm } from "@/features/activities/activity-form";
import {
  ACTIVITY_TYPES,
  FEE_FREQUENCIES,
  formatTime,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  type ActivityRow,
} from "@/features/activities/schema";

export const metadata = { title: "Classes & Activities" };

export default async function ActivitiesPage() {
  const session = await requireModule("activities");
  const supabase = await createClient();
  const [{ data }, members, { data: kidsRaw }] = await Promise.all([
    supabase
      .from("activities")
      .select("*, child:children(full_name), activity_schedules(id, weekday, start_time, end_time)")
      .order("is_active", { ascending: false })
      .order("name"),
    getFamilyMembers(),
    supabase.from("children").select("id, full_name").order("full_name"),
  ]);
  const activities = (data ?? []) as ActivityRow[];
  const kids = kidsRaw ?? [];
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const canAdd = session.access.canEdit;
  const formProps = { members: memberOpts, currentUserId: session.userId, kids };

  const active = activities.filter((a) => a.is_active);
  const inactive = activities.filter((a) => !a.is_active);

  // Weekly timetable: Monday first
  const order = [1, 2, 3, 4, 5, 6, 0];
  // ISO weekday in Singapore (1 = Mon … 7 = Sun) → 0 = Sun … 6 = Sat
  const todayDow = Number(formatInTimeZone(new Date(), APP_TZ, "i")) % 7;
  const timetable = order.map((dow) => ({
    dow,
    sessions: active
      .flatMap((a) => a.activity_schedules.filter((s) => s.weekday === dow).map((s) => ({ a, s })))
      .sort((x, y) => x.s.start_time.localeCompare(y.s.start_time)),
  }));

  function ActivityCard({ a }: { a: ActivityRow }) {
    const editable = canModify(session, canAdd, a.owner_id);
    return (
      <li className="rounded-2xl border border-brand-100 bg-white p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-brand-950">{a.name}</p>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <Badge tone="brand">{ACTIVITY_TYPES[a.activity_type]}</Badge>
              {a.child && <Badge tone="gold">{a.child.full_name}</Badge>}
              {!a.is_active && <Badge tone="slate">Inactive</Badge>}
              <VisibilityBadge visibility={a.visibility} />
            </div>
          </div>
          {editable && (
            <span className="-mr-2 flex shrink-0">
              <DialogButton title="Edit class" kind="edit">
                <ActivityForm {...formProps} activity={a} />
              </DialogButton>
              <ConfirmButton action={deleteActivityAction.bind(null, a.id)} title={`Delete "${a.name}"?`} />
            </span>
          )}
        </div>
        {a.activity_schedules.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[...a.activity_schedules]
              .sort((x, y) => ((x.weekday + 6) % 7) - ((y.weekday + 6) % 7))
              .map((s) => (
                <span key={s.id} className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-800">
                  {WEEKDAYS_SHORT[s.weekday]} {formatTime(s.start_time)}–{formatTime(s.end_time)}
                </span>
              ))}
          </div>
        )}
        <dl className="mt-3 space-y-1 text-xs text-slate-600">
          {a.teacher_name && (
            <div className="flex items-center gap-1.5">
              <User className="h-3.5 w-3.5 text-slate-400" /> {a.teacher_name}
            </div>
          )}
          {a.contact_phone && (
            <a href={`tel:${a.contact_phone}`} className="flex items-center gap-1.5 text-brand-700 hover:underline">
              <Phone className="h-3.5 w-3.5 text-slate-400" /> {a.contact_phone}
            </a>
          )}
          {a.contact_email && (
            <a href={`mailto:${a.contact_email}`} className="flex items-center gap-1.5 text-brand-700 hover:underline">
              <Mail className="h-3.5 w-3.5 text-slate-400" /> {a.contact_email}
            </a>
          )}
          {a.location && (
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(a.location)}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-brand-700 hover:underline"
            >
              <MapPin className="h-3.5 w-3.5 text-slate-400" /> {a.location}
            </a>
          )}
          {a.fee_amount != null && (
            <p className="pt-1 font-medium text-brand-900">
              {formatMoney(a.fee_amount, a.currency)} {a.fee_frequency ? FEE_FREQUENCIES[a.fee_frequency] : ""}
            </p>
          )}
        </dl>
      </li>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Classes & Activities"
        icon={<Music className="h-6 w-6" />}
        actions={
          canAdd && (
            <DialogButton title="Add class / activity" label="Add class" modalSize="lg">
              <ActivityForm {...formProps} />
            </DialogButton>
          )
        }
      />

      {activities.length === 0 ? (
        <EmptyState
          icon={<Music className="h-6 w-6" />}
          title="No classes yet"
          description="Add tuition, sports, music and other classes with their weekly schedule."
        />
      ) : (
        <>
          <Card>
            <CardHeader title="Weekly timetable" />
            <div className="grid grid-cols-1 divide-y divide-brand-50 md:grid-cols-7 md:divide-x md:divide-y-0">
              {timetable.map((day) => (
                <div key={day.dow} className={cn("p-3", day.dow === todayDow && "bg-gold-50/70")}>
                  <p className={cn("mb-2 text-xs font-semibold uppercase", day.dow === todayDow ? "text-gold-700" : "text-brand-700")}>
                    <span className="md:hidden">{WEEKDAYS[day.dow]}</span>
                    <span className="hidden md:inline">{WEEKDAYS_SHORT[day.dow]}</span>
                    {day.dow === todayDow && " · today"}
                  </p>
                  {day.sessions.length === 0 ? (
                    <p className="text-xs text-slate-400">—</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {day.sessions.map(({ a, s }) => (
                        <li key={s.id} className="rounded-lg border-l-4 border-brand-500 bg-brand-50/70 px-2 py-1.5">
                          <p className="text-[11px] text-slate-500">
                            {formatTime(s.start_time)}–{formatTime(s.end_time)}
                          </p>
                          <p className="text-xs font-medium text-brand-950">{a.name}</p>
                          {a.child && <p className="text-[11px] text-gold-700">{a.child.full_name}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </Card>

          {active.length > 0 && (
            <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {active.map((a) => (
                <ActivityCard key={a.id} a={a} />
              ))}
            </ul>
          )}
          {inactive.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-slate-600">Inactive</h2>
              <ul className="grid gap-3 opacity-75 md:grid-cols-2 xl:grid-cols-3">
                {inactive.map((a) => (
                  <ActivityCard key={a.id} a={a} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
