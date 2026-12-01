import Link from "next/link";
import { notFound } from "next/navigation";
import { Backpack, CalendarRange, Clock, MapPin, Plane, Wallet } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import { formatDate, formatMoney, formatShortDay, sumByCurrency, todayISO } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, StatCard } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { MoneyTotals, PageHeader, ProgressBar } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { VisibilityBadge } from "@/components/shared/share-control";
import { deleteTripAction, deleteTripItemAction } from "@/features/trips/actions";
import { ItineraryForm, PackedToggle, PackingAdd, TripExpenseForm, TripForm } from "@/features/trips/forms";
import {
  TRIP_EXPENSE_CATEGORIES,
  TRIP_STATUS,
  type ItineraryRow,
  type PackingRow,
  type TripExpenseRow,
  type TripRow,
} from "@/features/trips/schema";
import { formatTime } from "@/features/activities/schema";

export const metadata = { title: "Trip" };

const TABS = [
  { key: "itinerary", label: "Itinerary", icon: CalendarRange },
  { key: "budget", label: "Budget", icon: Wallet },
  { key: "packing", label: "Packing", icon: Backpack },
] as const;

function daysBetween(from: string, to: string) {
  const out: string[] = [];
  const d = new Date(from + "T00:00:00Z");
  const end = new Date(to + "T00:00:00Z");
  while (d <= end && out.length < 60) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export default async function TripPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ id }, { tab: tabParam }] = await Promise.all([params, searchParams]);
  const session = await requireModule("trips");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const tab = TABS.some((t) => t.key === tabParam) ? tabParam! : "itinerary";

  const supabase = await createClient();
  const { data: trip } = await supabase.from("trips").select("*").eq("id", id).maybeSingle<TripRow>();
  if (!trip) notFound();

  const [{ data: exp }, { data: itin }, { data: pack }, members] = await Promise.all([
    supabase.from("trip_expenses").select("*").eq("trip_id", id).order("expense_date", { ascending: false }),
    supabase.from("itinerary_items").select("*").eq("trip_id", id).order("item_date").order("start_time", { nullsFirst: true }).order("sort_order"),
    supabase
      .from("packing_items")
      .select("*, assignee:profiles!packing_items_assigned_to_fkey(full_name)")
      .eq("trip_id", id)
      .order("is_packed")
      .order("created_at"),
    getFamilyMembers(),
  ]);
  const expenses = (exp ?? []) as TripExpenseRow[];
  const itinerary = (itin ?? []) as ItineraryRow[];
  const packing = (pack ?? []) as unknown as PackingRow[];

  const editable = canModify(session, session.access.canEdit, trip.owner_id);
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));
  const spentTotals = sumByCurrency(expenses, (e) => e.amount, (e) => e.currency);
  const spentSame = spentTotals[trip.currency] ?? 0;
  const remaining = trip.budget - spentSame;
  const otherCurrency = Object.keys(spentTotals).some((c) => c !== trip.currency);
  const defaultDate = trip.start_date > todayISO() ? trip.start_date : todayISO() > trip.end_date ? trip.start_date : todayISO();
  const days = daysBetween(trip.start_date, trip.end_date);
  const packedCount = packing.filter((p) => p.is_packed).length;

  const byCat = Object.entries(
    expenses
      .filter((e) => e.currency === trip.currency)
      .reduce<Record<string, number>>((a, e) => ((a[e.category] = (a[e.category] ?? 0) + Number(e.amount)), a), {}),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-5">
      <PageHeader
        title={trip.title}
        icon={<Plane className="h-6 w-6" />}
        backHref="/trips"
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {trip.destination}
            </span>
            <span>
              {formatDate(trip.start_date)} – {formatDate(trip.end_date)} · {days.length} day{days.length === 1 ? "" : "s"}
            </span>
            <Badge tone="gold">{TRIP_STATUS[trip.status]}</Badge>
            <VisibilityBadge visibility={trip.visibility} />
          </span>
        }
        actions={
          editable && (
            <>
              <DialogButton title="Edit trip" label="Edit" kind="outline" size="sm">
                <TripForm trip={trip} members={memberOpts} currentUserId={session.userId} />
              </DialogButton>
              <ConfirmButton
                action={deleteTripAction.bind(null, trip.id)}
                title={`Delete "${trip.title}"?`}
                message="The itinerary, spend and packing list will be deleted too."
                variant="danger-outline"
                size="sm"
              >
                Delete
              </ConfirmButton>
            </>
          )
        }
      />

      {trip.notes && (
        <p className="rounded-xl border border-brand-100 bg-white px-4 py-3 text-sm whitespace-pre-line text-slate-700">{trip.notes}</p>
      )}

      <nav className="flex gap-1 rounded-xl border border-brand-100 bg-white p-1" aria-label="Trip sections">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <Link
              key={t.key}
              href={`/trips/${trip.id}?tab=${t.key}`}
              scroll={false}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm",
                tab === t.key ? "bg-gold-gradient font-semibold text-brand-900 shadow-sm" : "text-slate-600 hover:bg-brand-50",
              )}
              aria-current={tab === t.key ? "page" : undefined}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {t.key === "packing" && packing.length > 0 && (
                <span className="text-xs opacity-75">
                  {packedCount}/{packing.length}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {tab === "itinerary" && (
        <Card>
          <CardHeader
            title="Day by day"
            action={
              editable && (
                <DialogButton title="Add to itinerary" label="Plan" size="sm">
                  <ItineraryForm tripId={trip.id} defaultDate={trip.start_date} />
                </DialogButton>
              )
            }
          />
          <CardBody className="space-y-4">
            {days.map((day, i) => {
              const items = itinerary.filter((x) => x.item_date === day);
              return (
                <section key={day} className="flex gap-3">
                  <div className="w-14 shrink-0 text-center">
                    <p className="text-[11px] font-semibold text-gold-700 uppercase">Day {i + 1}</p>
                    <p className="text-xs text-slate-500">{formatShortDay(day)}</p>
                  </div>
                  <div className="min-w-0 flex-1 border-l-2 border-brand-100 pl-3">
                    {items.length === 0 ? (
                      <p className="py-1 text-xs text-slate-400">Free day</p>
                    ) : (
                      <ul className="space-y-2">
                        {items.map((it) => (
                          <li key={it.id} className="flex items-start gap-2 rounded-lg bg-brand-50/60 px-3 py-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-brand-950">{it.title}</p>
                              <p className="flex flex-wrap gap-x-2 text-xs text-slate-500">
                                {it.start_time && (
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" /> {formatTime(it.start_time)}
                                  </span>
                                )}
                                {it.location && (
                                  <a
                                    href={`https://maps.google.com/?q=${encodeURIComponent(it.location)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="flex items-center gap-1 text-brand-700 hover:underline"
                                  >
                                    <MapPin className="h-3 w-3" /> {it.location}
                                  </a>
                                )}
                              </p>
                              {it.notes && <p className="mt-0.5 text-xs text-slate-600">{it.notes}</p>}
                            </div>
                            {editable && (
                              <span className="-my-1 -mr-2 flex shrink-0">
                                <DialogButton title="Edit plan" kind="edit">
                                  <ItineraryForm tripId={trip.id} defaultDate={day} item={it} />
                                </DialogButton>
                                <ConfirmButton
                                  action={deleteTripItemAction.bind(null, "itinerary", it.id, trip.id)}
                                  title="Remove from itinerary?"
                                />
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              );
            })}
          </CardBody>
        </Card>
      )}

      {tab === "budget" && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCard label="Budget" value={formatMoney(trip.budget, trip.currency)} icon={<Wallet className="h-5 w-5" />} tone="gold" />
            <StatCard label="Spent" value={<MoneyTotals totals={spentTotals} empty={formatMoney(0, trip.currency)} />} tone="brand" />
            <StatCard
              label={remaining >= 0 ? "Remaining" : "Over budget"}
              value={formatMoney(Math.abs(remaining), trip.currency)}
              tone={remaining >= 0 ? "green" : "red"}
            />
          </div>
          {trip.budget > 0 && <ProgressBar value={(spentSame / trip.budget) * 100} className="h-3" />}
          {otherCurrency && (
            <p className="text-xs text-slate-500">
              Budget vs actual compares {trip.currency} spending only; amounts in other currencies are shown in the Spent total.
            </p>
          )}
          <div className="grid gap-5 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Spending"
                action={
                  editable && (
                    <DialogButton title="Add spending" label="Spend" size="sm">
                      <TripExpenseForm tripId={trip.id} currency={trip.currency} defaultDate={defaultDate} />
                    </DialogButton>
                  )
                }
              />
              {expenses.length === 0 ? (
                <p className="px-5 py-6 text-center text-sm text-slate-500">No spending recorded yet.</p>
              ) : (
                <ul className="divide-y divide-brand-50">
                  {expenses.map((x) => (
                    <li key={x.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{x.description || TRIP_EXPENSE_CATEGORIES[x.category]}</p>
                        <p className="text-xs text-slate-500">
                          {formatDate(x.expense_date)} · {TRIP_EXPENSE_CATEGORIES[x.category]}
                        </p>
                      </div>
                      <span className="text-sm font-semibold tabular-nums">{formatMoney(x.amount, x.currency)}</span>
                      {editable && (
                        <span className="-mr-2 flex">
                          <DialogButton title="Edit spending" kind="edit">
                            <TripExpenseForm tripId={trip.id} currency={trip.currency} defaultDate={x.expense_date} item={x} />
                          </DialogButton>
                          <ConfirmButton
                            action={deleteTripItemAction.bind(null, "expense", x.id, trip.id)}
                            title="Delete this spending?"
                          />
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <Card>
              <CardHeader title={`By category (${trip.currency})`} />
              {byCat.length === 0 ? (
                <p className="px-5 py-6 text-center text-sm text-slate-500">—</p>
              ) : (
                <ul className="space-y-3 p-4 sm:p-5">
                  {byCat.map(([cat, total]) => (
                    <li key={cat}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span>{TRIP_EXPENSE_CATEGORIES[cat as keyof typeof TRIP_EXPENSE_CATEGORIES]}</span>
                        <span className="font-medium tabular-nums">{formatMoney(total, trip.currency)}</span>
                      </div>
                      <ProgressBar value={spentSame ? (total / spentSame) * 100 : 0} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}

      {tab === "packing" && (
        <Card>
          <CardHeader
            title="Packing checklist"
            description={packing.length ? `${packedCount} of ${packing.length} packed` : undefined}
          />
          <CardBody className="space-y-4">
            {packing.length > 0 && <ProgressBar value={(packedCount / packing.length) * 100} />}
            {editable && <PackingAdd tripId={trip.id} members={memberOpts} showPreset={packing.length === 0} />}
            {packing.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">Nothing on the list yet.</p>
            ) : (
              <ul className="divide-y divide-brand-50 rounded-xl border border-brand-100">
                {packing.map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                    <PackedToggle id={p.id} packed={p.is_packed} label={p.item} editable={editable} />
                    <span className={cn("min-w-0 flex-1 truncate text-sm", p.is_packed && "text-slate-400 line-through")}>
                      {p.item}
                      {p.quantity > 1 && <span className="ml-1 text-xs text-slate-500">×{p.quantity}</span>}
                    </span>
                    {p.assignee && <Badge tone="slate">{p.assignee.full_name}</Badge>}
                    {editable && (
                      <ConfirmButton
                        action={deleteTripItemAction.bind(null, "packing", p.id, trip.id)}
                        title={`Remove "${p.item}"?`}
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      )}
    </div>
  );
}
