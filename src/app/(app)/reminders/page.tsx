import { redirect } from "next/navigation";

/** Reminders now live on the "EMI & Reminders" page. */
export default function RemindersPage() {
  redirect("/emi#reminders");
}
