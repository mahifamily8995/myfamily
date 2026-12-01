import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, Download, ExternalLink, FileText, GraduationCap, Music, Receipt, Target } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import { daysUntil, formatDate, formatMoney, sumByCurrency, todayISO } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { MoneyTotals, PageHeader } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { VisibilityBadge } from "@/components/shared/share-control";
import {
  deleteChildAction,
  deleteChildDateAction,
  deleteDocumentAction,
  deleteFeeAction,
} from "@/features/children/actions";
import { ChildDateForm, ChildForm, DocumentForm, FeeForm, FeePaidToggle } from "@/features/children/forms";
import {
  ageFrom,
  type ChildDateRow,
  type ChildDocRow,
  type ChildRow,
  type FeeRow,
} from "@/features/children/schema";
import { GoalCard } from "@/features/goals/goal-card";
import { GoalForm } from "@/features/goals/forms";
import { loadGoals } from "@/features/goals/queries";
import { WEEKDAYS_SHORT, formatTime } from "@/features/activities/schema";

export const metadata = { title: "Child" };

function fileSize(n: number | null) {
  if (!n) return "";
  return n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`;
}

export default async function ChildPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireModule("children");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await createClient();
  const { data: child } = await supabase.from("children").select("*").eq("id", id).maybeSingle<ChildRow>();
  if (!child) notFound();

  const hasGoals = session.modules.some((m) => m.key === "goals");
  const goalsAccess = session.modules.find((m) => m.key === "goals");
  const hasActivities = session.modules.some((m) => m.key === "activities");

  const [{ data: fees }, { data: dates }, { data: docs }, members, goals, { data: acts }] = await Promise.all([
    supabase.from("child_fees").select("*").eq("child_id", id).order("is_paid").order("due_date", { nullsFirst: false }),
    supabase.from("child_dates").select("*").eq("child_id", id).order("event_date"),
    supabase.from("child_documents").select("*").eq("child_id", id).order("created_at", { ascending: false }),
    getFamilyMembers(),
    hasGoals ? loadGoals(id) : Promise.resolve([]),
    hasActivities
      ? supabase
          .from("activities")
          .select("id, name, activity_type, teacher_name, location, activity_schedules(weekday, start_time, end_time)")
          .eq("child_id", id)
          .eq("is_active", true)
      : Promise.resolve({ data: [] }),
  ]);

  const editable = canModify(session, session.access.canEdit, child.owner_id);
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const feeRows = (fees ?? []) as FeeRow[];
  const unpaidTotals = sumByCurrency(feeRows.filter((f) => !f.is_paid), (f) => f.amount, (f) => f.currency);
  const today = todayISO();
  const dateRows = (dates ?? []) as ChildDateRow[];
  const upcomingDates = dateRows.filter((d) => d.event_date >= today);
  const pastDates = dateRows.filter((d) => d.event_date < today).reverse().slice(0, 5);
  const age = ageFrom(child.date_of_birth);
  type Act = {
    id: string;
    name: string;
    activity_type: string;
    teacher_name: string | null;
    location: string | null;
    activity_schedules: { weekday: number; start_time: string; end_time: string }[];
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={child.full_name}
        icon={<GraduationCap className="h-6 w-6" />}
        backHref="/children"
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {age !== null && <span>{age} years{child.date_of_birth && ` · born ${formatDate(child.date_of_birth)}`}</span>}
            <VisibilityBadge visibility={child.visibility} />
          </span>
        }
        actions={
          editable && (
            <>
              <DialogButton title="Edit child" label="Edit" kind="outline" size="sm">
                <ChildForm child={child} members={memberOpts} currentUserId={session.userId} accounts={memberOpts} />
              </DialogButton>
              <ConfirmButton
                action={deleteChildAction.bind(null, child.id)}
                title={`Delete ${child.full_name}?`}
                message="All fees, dates and documents for this child will be permanently deleted."
                variant="danger-outline"
                size="sm"
              >
                Delete
              </ConfirmButton>
            </>
          )
        }
      />

      <Card>
        <CardBody className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">School</p>
            <p className="font-medium">{child.school ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Grade</p>
            <p className="font-medium">{child.grade ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Academic year</p>
            <p className="font-medium">{child.academic_year ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Unpaid fees</p>
            <MoneyTotals className="font-medium text-red-700" totals={unpaidTotals} empty="None" />
          </div>
          {child.notes && (
            <p className="col-span-full rounded-lg bg-brand-50/60 px-3 py-2 text-sm whitespace-pre-line text-slate-700">
              {child.notes}
            </p>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* Fees */}
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Receipt className="h-4 w-4 text-gold-600" /> Fees
              </span>
            }
            action={
              editable && (
                <DialogButton title="Add fee" label="Fee" size="sm">
                  <FeeForm childId={child.id} />
                </DialogButton>
              )
            }
          />
          {feeRows.length === 0 ? (
            <p className="px-5 py-6 text-center text-sm text-slate-500">No fees recorded.</p>
          ) : (
            <ul className="divide-y divide-brand-50">
              {feeRows.map((f) => {
                const overdue = !f.is_paid && f.due_date && f.due_date < today;
                return (
                  <li key={f.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{f.title}</p>
                      <p className={overdue ? "text-xs font-medium text-red-600" : "text-xs text-slate-500"}>
                        {f.is_paid
                          ? `Paid ${formatDate(f.paid_on)}`
                          : f.due_date
                            ? `${overdue ? "Overdue · " : "Due "}${formatDate(f.due_date)}`
                            : "No due date"}
                      </p>
                    </div>
                    <span className="text-sm font-semibold tabular-nums">{formatMoney(f.amount, f.currency)}</span>
                    <FeePaidToggle id={f.id} paid={f.is_paid} editable={editable} />
                    {editable && (
                      <span className="-mr-2 flex">
                        <DialogButton title="Edit fee" kind="edit">
                          <FeeForm childId={child.id} fee={f} />
                        </DialogButton>
                        <ConfirmButton action={deleteFeeAction.bind(null, f.id)} title="Delete this fee?" />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {/* Important dates */}
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-gold-600" /> Important dates
              </span>
            }
            action={
              editable && (
                <DialogButton title="Add important date" label="Date" size="sm">
                  <ChildDateForm childId={child.id} />
                </DialogButton>
              )
            }
          />
          {dateRows.length === 0 ? (
            <p className="px-5 py-6 text-center text-sm text-slate-500">Exams, meetings, school events…</p>
          ) : (
            <ul className="divide-y divide-brand-50">
              {[...upcomingDates, ...pastDates].map((d) => {
                const n = daysUntil(d.event_date);
                return (
                  <li key={d.id} className={`flex items-center gap-3 px-4 py-2.5 sm:px-5 ${n < 0 ? "opacity-60" : ""}`}>
                    <div className="w-24 shrink-0 text-xs">
                      <p className="font-semibold text-brand-800">{formatDate(d.event_date)}</p>
                      <p className={n >= 0 && n <= 7 ? "text-gold-700" : "text-slate-500"}>
                        {n < 0 ? "Past" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : `in ${n} days`}
                      </p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{d.title}</p>
                      {d.notes && <p className="truncate text-xs text-slate-500">{d.notes}</p>}
                    </div>
                    {editable && (
                      <span className="-mr-2 flex">
                        <DialogButton title="Edit date" kind="edit">
                          <ChildDateForm childId={child.id} item={d} />
                        </DialogButton>
                        <ConfirmButton action={deleteChildDateAction.bind(null, d.id)} title="Delete this date?" />
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Documents */}
      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-gold-600" /> Documents & notes
            </span>
          }
          description="Stored privately — only people who can see this child can open them."
          action={
            editable && (
              <DialogButton title="Add document" label="Document" size="sm">
                <DocumentForm childId={child.id} />
              </DialogButton>
            )
          }
        />
        {(docs ?? []).length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-slate-500">Birth certificate, report cards, passport copy…</p>
        ) : (
          <ul className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5">
            {((docs ?? []) as ChildDocRow[]).map((d) => (
              <li key={d.id} className="flex items-center gap-3 rounded-xl border border-brand-100 px-3 py-2.5">
                <FileText className="h-8 w-8 shrink-0 text-brand-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{d.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    {d.file_name ? `${d.file_name} · ${fileSize(d.size_bytes)}` : "Note only"} · {formatDate(d.created_at)}
                  </p>
                  {d.notes && <p className="truncate text-xs text-slate-500">{d.notes}</p>}
                </div>
                {d.file_path && (
                  <>
                    <a
                      href={`/children/documents/${d.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg p-2 text-brand-700 hover:bg-brand-50"
                      aria-label={`Open ${d.title}`}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <a
                      href={`/children/documents/${d.id}?download=1`}
                      className="hidden rounded-lg p-2 text-brand-700 hover:bg-brand-50 sm:block"
                      aria-label={`Download ${d.title}`}
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  </>
                )}
                {editable && (
                  <ConfirmButton action={deleteDocumentAction.bind(null, d.id)} title={`Delete "${d.title}"?`} />
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Education goals */}
      {hasGoals && (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold text-brand-900">
              <Target className="h-4 w-4 text-gold-600" /> Education savings goals
            </h2>
            {goalsAccess?.canEdit && (
              <DialogButton title="Add education goal" label="Goal" size="sm">
                <GoalForm
                  members={memberOpts}
                  currentUserId={session.userId}
                  kids={[{ id: child.id, full_name: child.full_name }]}
                  defaultChildId={child.id}
                />
              </DialogButton>
            )}
          </div>
          {goals.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-brand-200 px-5 py-6 text-center text-sm text-slate-500">
              No education goals for {child.full_name} yet.
            </p>
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {goals.map((g) => (
                <GoalCard
                  key={g.id}
                  goal={g}
                  editable={canModify(session, !!goalsAccess?.canEdit, g.owner_id)}
                  members={memberOpts}
                  currentUserId={session.userId}
                  kids={[{ id: child.id, full_name: child.full_name }]}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Classes */}
      {hasActivities && (
        <Card>
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <Music className="h-4 w-4 text-gold-600" /> Classes & activities
              </span>
            }
            action={
              <Link href="/activities" className="text-sm font-medium text-brand-600 hover:text-brand-800">
                Manage →
              </Link>
            }
          />
          {((acts ?? []) as Act[]).length === 0 ? (
            <p className="px-5 py-6 text-center text-sm text-slate-500">No active classes.</p>
          ) : (
            <ul className="divide-y divide-brand-50">
              {((acts ?? []) as Act[]).map((a) => (
                <li key={a.id} className="px-4 py-2.5 sm:px-5">
                  <p className="text-sm font-medium">{a.name}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {a.activity_schedules
                      .sort((x, y) => x.weekday - y.weekday || x.start_time.localeCompare(y.start_time))
                      .map((s, i) => (
                        <Badge key={i} tone="brand">
                          {WEEKDAYS_SHORT[s.weekday]} {formatTime(s.start_time)}–{formatTime(s.end_time)}
                        </Badge>
                      ))}
                    {a.location && <span className="text-xs text-slate-500">· {a.location}</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
