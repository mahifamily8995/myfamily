import { CalendarDays } from "lucide-react";
import { getFamilyMembers, requireModule } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { canModify } from "@/lib/records";
import { PageHeader } from "@/components/ui/misc";
import { CalendarView } from "@/features/calendar/calendar-view";
import type { EventRow } from "@/features/calendar/schema";

export const metadata = { title: "Family Calendar" };

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ event?: string }> }) {
  const { event: eventId } = await searchParams;
  const session = await requireModule("calendar");
  const members = await getFamilyMembers();

  let initialEvent: { event: EventRow; editable: boolean } | undefined;
  if (eventId && /^[0-9a-f-]{36}$/i.test(eventId)) {
    const supabase = await createClient();
    const { data } = await supabase.from("events").select("*").eq("id", eventId).maybeSingle<EventRow>();
    if (data) initialEvent = { event: data, editable: canModify(session, session.access.canEdit, data.owner_id) };
  }

  return (
    <div>
      <PageHeader
        title="Family Calendar"
        icon={<CalendarDays className="h-6 w-6" />}
        description="Events, birthdays, EMI due dates, classes, school dates and trips — all in one place."
      />
      <CalendarView
        key={eventId ?? "calendar"}
        canEdit={session.access.canEdit}
        members={members.map((m) => ({ id: m.id, full_name: m.full_name }))}
        currentUserId={session.userId}
        initialEvent={initialEvent}
      />
    </div>
  );
}
