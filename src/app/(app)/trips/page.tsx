import Link from "next/link";
import { ChevronRight, MapPin, Plane } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { daysUntil, formatDate, formatMoney, todayISO } from "@/lib/format";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { EmptyState, PageHeader, ProgressBar } from "@/components/ui/misc";
import { DialogButton } from "@/components/shared/dialog-button";
import { TripForm } from "@/features/trips/forms";
import { TRIP_STATUS, type TripRow } from "@/features/trips/schema";

export const metadata = { title: "Tour Planning" };

const STATUS_TONE: Record<string, BadgeTone> = {
  planning: "gold",
  booked: "blue",
  ongoing: "green",
  completed: "slate",
  cancelled: "red",
};

type Row = TripRow & {
  trip_expenses: { amount: number; currency: string }[];
  packing_items: { is_packed: boolean }[];
};

export default async function TripsPage() {
  const session = await requireModule("trips");
  const supabase = await createClient();
  const [{ data }, members] = await Promise.all([
    supabase
      .from("trips")
      .select("*, trip_expenses(amount, currency), packing_items(is_packed)")
      .order("start_date", { ascending: false }),
    getFamilyMembers(),
  ]);
  const trips = (data ?? []) as Row[];
  const today = todayISO();
  const upcoming = trips.filter((t) => t.end_date >= today && t.status !== "cancelled").reverse();
  const past = trips.filter((t) => !(t.end_date >= today && t.status !== "cancelled"));
  const memberOpts = members.map((m) => ({ id: m.id, full_name: m.full_name }));

  function TripCard({ t }: { t: Row }) {
    const spent = t.trip_expenses.filter((x) => x.currency === t.currency).reduce((s, x) => s + Number(x.amount), 0);
    const packed = t.packing_items.filter((p) => p.is_packed).length;
    const d = daysUntil(t.start_date);
    return (
      <li>
        <Link
          href={`/trips/${t.id}`}
          className="flex h-full flex-col rounded-2xl border border-brand-100 bg-white p-4 transition hover:border-gold-400 hover:shadow-md"
        >
          <div className="flex items-start gap-3">
            <span className="bg-brand-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full ring-2 ring-gold-400/60">
              <Plane className="h-5 w-5 text-gold-300" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-brand-950">{t.title}</p>
              <p className="flex items-center gap-1 truncate text-xs text-slate-500">
                <MapPin className="h-3 w-3" /> {t.destination}
              </p>
            </div>
            <ChevronRight className="h-5 w-5 text-gold-600" />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <Badge tone={STATUS_TONE[t.status] ?? "slate"}>{TRIP_STATUS[t.status]}</Badge>
            <span className="text-slate-600">
              {formatDate(t.start_date)} – {formatDate(t.end_date)}
            </span>
            {d > 0 && t.status !== "cancelled" && <span className="font-medium text-gold-700">in {d} days</span>}
          </div>
          {t.budget > 0 && (
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-500">Spent {formatMoney(spent, t.currency)}</span>
                <span className="text-slate-500">Budget {formatMoney(t.budget, t.currency)}</span>
              </div>
              <ProgressBar value={(spent / t.budget) * 100} />
            </div>
          )}
          {t.packing_items.length > 0 && (
            <p className="mt-2 text-xs text-slate-500">
              Packed {packed}/{t.packing_items.length}
            </p>
          )}
        </Link>
      </li>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tour Planning"
        icon={<Plane className="h-6 w-6" />}
        actions={
          session.access.canEdit && (
            <DialogButton title="Plan a trip" label="New trip">
              <TripForm members={memberOpts} currentUserId={session.userId} />
            </DialogButton>
          )
        }
      />
      {trips.length === 0 ? (
        <EmptyState
          icon={<Plane className="h-6 w-6" />}
          title="No trips yet"
          description="Plan a trip with dates, budget, a day-by-day itinerary and a packing checklist."
        />
      ) : (
        <>
          {upcoming.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-brand-800">Upcoming</h2>
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {upcoming.map((t) => (
                  <TripCard key={t.id} t={t} />
                ))}
              </ul>
            </section>
          )}
          {past.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-slate-600">Past & cancelled</h2>
              <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {past.map((t) => (
                  <TripCard key={t.id} t={t} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
