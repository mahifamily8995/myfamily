"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setReminderActiveAction } from "./actions";

export function ReminderActiveToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant="ghost"
      size="icon"
      loading={pending}
      aria-label={active ? "Pause reminder" : "Resume reminder"}
      title={active ? "Pause" : "Resume"}
      onClick={() =>
        start(async () => {
          await setReminderActiveAction(id, !active);
          router.refresh();
        })
      }
    >
      {!pending && (active ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />)}
    </Button>
  );
}
