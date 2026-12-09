export const TZ = "Asia/Kolkata";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export function formatINR(paise: number | null | undefined): string {
  return inr.format((paise ?? 0) / 100).replace(/\.00$/, "");
}

/** "1,499.50" or "1499" → 149950 paise. Returns null for invalid input. */
export function rupeesToPaise(input: FormDataEntryValue | string | null): number | null {
  const n = Number(String(input ?? "").replace(/[,₹\s]/g, ""));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function formatDate(d: string | Date | null | undefined, tz = TZ): string {
  if (!d) return "—";
  const date = typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00`) : new Date(d);
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: typeof d === "string" && d.length === 10 ? undefined : tz,
  });
}

export function formatTime(d: string | Date, tz = TZ): string {
  return new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: tz });
}

export function formatDayHeading(d: string | Date, tz = TZ): string {
  return new Date(d).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: tz });
}

/** YYYY-MM-DD for "today" in the academy's timezone. */
export function todayISO(tz = TZ, offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: tz }); // en-CA → YYYY-MM-DD
}

/** YYYY-MM-DD of a timestamp in the given timezone. */
export function dateKey(d: string | Date, tz = TZ): string {
  return new Date(d).toLocaleDateString("en-CA", { timeZone: tz });
}

/**
 * Normalise Indian phone numbers to E.164. Accepts "98765 43210",
 * "+91-98765-43210", "09876543210". Returns null if it can't be parsed.
 */
export function normalizePhone(input: FormDataEntryValue | string | null | undefined): string | null {
  const raw = String(input ?? "").trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (raw.startsWith("+") && digits.length >= 10 && digits.length <= 15) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `+91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return null;
}

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

/** UTC instant of local midnight on `dateISO` (YYYY-MM-DD) in `tz`. */
export function zonedMidnight(dateISO: string, tz = TZ): Date {
  const guess = new Date(`${dateISO}T00:00:00Z`);
  const asLocal = new Date(guess.toLocaleString("en-US", { timeZone: tz }));
  const asUtc = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() - (asLocal.getTime() - asUtc.getTime()));
}

/** Add days to a YYYY-MM-DD string. */
export function addDays(dateISO: string, days: number): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** True when an ISO timestamp is in the past. */
export function isPast(d: string | Date): boolean {
  return new Date(d).getTime() < Date.now();
}
