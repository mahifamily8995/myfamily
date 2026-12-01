import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import type { Currency } from "@/types/db";

export const APP_TZ = "Asia/Singapore";
export const DEFAULT_CURRENCY: Currency = "SGD";
export const CURRENCIES: Currency[] = ["SGD", "INR"];

const moneyFormatters: Record<Currency, Intl.NumberFormat> = {
  SGD: new Intl.NumberFormat("en-SG", { style: "currency", currency: "SGD" }),
  INR: new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }), // 1,00,000 grouping
};

/** e.g. S$1,234.50 or ₹1,00,000.00 */
export function formatMoney(amount: number | string | null | undefined, currency: Currency) {
  const n = typeof amount === "string" ? Number(amount) : (amount ?? 0);
  return moneyFormatters[currency].format(Number.isFinite(n) ? n : 0);
}

/** Group amounts by currency: { SGD: 120, INR: 5000 } */
export function sumByCurrency<T>(
  rows: T[],
  amount: (r: T) => number | string,
  currency: (r: T) => Currency,
) {
  const totals: Partial<Record<Currency, number>> = {};
  for (const r of rows) {
    const c = currency(r);
    totals[c] = (totals[c] ?? 0) + Number(amount(r));
  }
  return totals;
}

function toDate(value: string | Date) {
  if (value instanceof Date) return value;
  // Bare dates (YYYY-MM-DD) are calendar dates, not instants
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return new Date(value + "T00:00:00+08:00");
  return new Date(value);
}

/** DD/MM/YYYY */
export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  return formatInTimeZone(toDate(value), APP_TZ, "dd/MM/yyyy");
}

/** DD/MM/YYYY HH:mm (Singapore time) */
export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return formatInTimeZone(toDate(value), APP_TZ, "dd/MM/yyyy HH:mm");
}

/** e.g. "Mon, 01 Dec" */
export function formatShortDay(value: string | Date) {
  return formatInTimeZone(toDate(value), APP_TZ, "EEE, dd MMM");
}

export function formatMonth(value: string | Date) {
  return formatInTimeZone(toDate(value), APP_TZ, "MMMM yyyy");
}

/** Today's date in Singapore as YYYY-MM-DD */
export function todayISO() {
  return formatInTimeZone(new Date(), APP_TZ, "yyyy-MM-dd");
}

/** Current month in Singapore as YYYY-MM */
export function currentMonthISO() {
  return formatInTimeZone(new Date(), APP_TZ, "yyyy-MM");
}

/** Validates a ?month=YYYY-MM value, falling back to the current month. */
export function parseMonth(value: string | undefined) {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : currentMonthISO();
}

/** First/last day (YYYY-MM-DD) of a YYYY-MM month */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const mm = String(m).padStart(2, "0");
  return { from: `${y}-${mm}-01`, to: `${y}-${mm}-${String(last).padStart(2, "0")}` };
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** "YYYY-MM-DDTHH:mm" entered in the form (Singapore time) → ISO UTC string */
export function localInputToISO(value: string) {
  return fromZonedTime(value, APP_TZ).toISOString();
}

/** ISO timestamp → "YYYY-MM-DDTHH:mm" for <input type="datetime-local"> in Singapore time */
export function isoToLocalInput(value: string | null | undefined) {
  if (!value) return "";
  return formatInTimeZone(new Date(value), APP_TZ, "yyyy-MM-dd'T'HH:mm");
}

export function daysUntil(dateISO: string) {
  const today = new Date(todayISO() + "T00:00:00Z").getTime();
  const target = new Date(dateISO.slice(0, 10) + "T00:00:00Z").getTime();
  return Math.round((target - today) / 86_400_000);
}
