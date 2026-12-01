"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FullCalendar, {
  type CalendarRef,
  type DateClickInfo,
  type EventClickInfo,
  type EventInput,
  type EventSourceFuncInfo,
} from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import listPlugin from "@fullcalendar/react/list";
import interactionPlugin from "@fullcalendar/react/interaction";
import classicTheme from "@fullcalendar/react/themes/classic";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { DialogScope } from "@/components/shared/dialog-button";
import type { Member } from "@/components/shared/share-control";
import { formatDate, formatDateTime, todayISO } from "@/lib/format";
import type { CalendarItem } from "@/types/db";
import { getCalendarItemsAction, getEventAction } from "./actions";
import { EventForm } from "./event-form";
import { ITEM_STYLE, LEGEND, type EventRow } from "./schema";

function toFc(item: CalendarItem): EventInput {
  const st = ITEM_STYLE[item.item_type] ?? ITEM_STYLE.event!;
  return {
    id: item.id,
    title: `${st.mark} ${item.title}`,
    start: item.start_value,
    end: item.end_value ?? undefined,
    allDay: item.all_day,
    backgroundColor: st.outline ? "#ffffff" : st.muted ? "#f1f5f9" : st.color,
    borderColor: st.color,
    textColor: st.outline ? st.color : st.muted ? "#475569" : "#ffffff",
    classNames: st.outline ? ["fc-due"] : [],
    extendedProps: { link: item.link, itemType: item.item_type },
  };
}

type Dialog =
  | { mode: "new"; date: string }
  | { mode: "edit"; event: EventRow }
  | { mode: "view"; event: EventRow }
  | null;

export function CalendarView({
  canEdit,
  members,
  currentUserId,
  initialEvent,
}: {
  canEdit: boolean;
  members: Member[];
  currentUserId: string;
  /** Opened straight away (deep link /calendar?event=<id>) */
  initialEvent?: { event: EventRow; editable: boolean };
}) {
  const ref = useRef<CalendarRef>(null);
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(() =>
    initialEvent ? { mode: initialEvent.editable ? "edit" : "view", event: initialEvent.event } : null,
  );
  const [error, setError] = useState<string | null>(null);

  const refetch = useCallback(() => ref.current?.getApi().refetchEvents(), []);

  const openEvent = useCallback(async (id: string) => {
    const res = await getEventAction(id);
    if (res.ok && res.data) setDialog({ mode: res.data.editable ? "edit" : "view", event: res.data.event });
    else if (!res.ok) setError(res.error);
  }, []);

  // Phones: start in list view (easier to read than a tiny month grid)
  useEffect(() => {
    if (window.matchMedia("(max-width: 640px)").matches) ref.current?.getApi().changeView("listMonth");
  }, []);


  const loadEvents = useCallback(
    (info: EventSourceFuncInfo, success: (events: EventInput[]) => void, failure: (e: Error) => void) => {
      getCalendarItemsAction(info.startStr.slice(0, 10), info.endStr.slice(0, 10)).then((res) => {
        if (res.ok) {
          setError(null);
          success((res.data ?? []).map(toFc));
        } else {
          setError(res.error);
          failure(new Error(res.error));
        }
      });
    },
    [],
  );

  function onEventClick(arg: EventClickInfo) {
    arg.jsEvent.preventDefault();
    const id = arg.event.id;
    if (id.startsWith("event:")) {
      void openEvent(id.split(":")[1]!);
      return;
    }
    const link = arg.event.extendedProps.link as string | null;
    if (link) router.push(link);
  }

  function onDateClick(arg: DateClickInfo) {
    if (!canEdit) return;
    setDialog({ mode: "new", date: arg.dateStr.slice(0, 10) });
  }

  const close = () => {
    setDialog(null);
    refetch();
    router.replace("/calendar", { scroll: false });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Legend">
          {LEGEND.map((l) => (
            <li key={l.label} className="flex items-center gap-1.5">
              <span
                className="inline-block h-3 w-3 rounded-sm border-2"
                style={{
                  borderColor: l.color,
                  background: l.outline ? "#fff" : l.muted ? "#f1f5f9" : l.color,
                }}
                aria-hidden
              />
              <span aria-hidden>{l.mark}</span> {l.label}
            </li>
          ))}
        </ul>
        {canEdit && (
          <Button size="sm" onClick={() => setDialog({ mode: "new", date: todayISO() })}>
            <Plus className="h-4 w-4" /> Add event
          </Button>
        )}
      </div>
      <FormError message={error} />
      <div className="rounded-2xl border border-brand-100 bg-white p-2 sm:p-4">
        <FullCalendar
          ref={ref}
          plugins={[classicTheme, dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin]}
          initialView="dayGridMonth"
          timeZone="UTC" // items arrive as Singapore wall-clock times; show them as-is
          firstDay={1}
          height="auto"
          headerToolbar={{ left: "prev,next today", center: "title", right: "dayGridMonth,timeGridWeek,listMonth" }}
          buttons={{
            today: { text: "Today" },
            dayGridMonth: { text: "Month" },
            timeGridWeek: { text: "Week" },
            listMonth: { text: "List" },
          }}
          dayMaxEventRows={3}
          nowIndicator
          eventTimeFormat={{ hour: "numeric", minute: "2-digit", meridiem: "short" }}
          events={loadEvents}
          eventClick={onEventClick}
          dateClick={onDateClick}
          noEventsContent="Nothing scheduled"
        />
      </div>

      <Modal
        open={!!dialog}
        onOpenChange={(o) => !o && close()}
        title={dialog?.mode === "new" ? "Add event" : dialog?.mode === "edit" ? "Edit event" : (dialog?.event.title ?? "")}
      >
        <DialogScope onClose={close}>
          {dialog?.mode === "new" && <EventForm defaultDate={dialog.date} members={members} currentUserId={currentUserId} />}
          {dialog?.mode === "edit" && <EventForm event={dialog.event} members={members} currentUserId={currentUserId} />}
          {dialog?.mode === "view" && (
            <div className="space-y-2 text-sm">
              <p className="text-slate-600">
                {dialog.event.all_day ? formatDate(dialog.event.start_at) : formatDateTime(dialog.event.start_at)}
                {dialog.event.location && ` · ${dialog.event.location}`}
              </p>
              {dialog.event.description && <p className="whitespace-pre-line">{dialog.event.description}</p>}
              <div className="flex justify-end pt-2">
                <Button variant="outline" onClick={close}>
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogScope>
      </Modal>
    </div>
  );
}
