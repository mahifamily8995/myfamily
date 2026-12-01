import {
  Bell,
  CalendarClock,
  CalendarDays,
  GraduationCap,
  Music,
  Plane,
  Receipt,
  Target,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { ModuleKey } from "@/types/db";

/** UI metadata for each module (labels come from the DB `modules` table). */
export const MODULE_UI: Record<ModuleKey, { icon: LucideIcon; route: string; short: string }> = {
  finance: { icon: Wallet, route: "/finance", short: "Finance" },
  expenses: { icon: Receipt, route: "/expenses", short: "Expenses" },
  emi: { icon: CalendarClock, route: "/emi", short: "EMI" },
  goals: { icon: Target, route: "/goals", short: "Goals" },
  children: { icon: GraduationCap, route: "/children", short: "Education" },
  activities: { icon: Music, route: "/activities", short: "Classes" },
  calendar: { icon: CalendarDays, route: "/calendar", short: "Calendar" },
  trips: { icon: Plane, route: "/trips", short: "Travel" },
  reminders: { icon: Bell, route: "/reminders", short: "Reminders" },
};

export const MODULE_KEYS = Object.keys(MODULE_UI) as ModuleKey[];
