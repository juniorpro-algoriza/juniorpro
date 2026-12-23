// Shared billing enums, labels and formatters.
// Source of truth: docs/backend/admin-billing/01-api-basics.md
// Enums are sent and received as numbers; labels are frontend-only.

export const SubscriptionStatus = {
  Pending: 1,
  Active: 2,
  Failed: 3,
  Expired: 4,
  Cancelled: 5,
} as const;

export const PaymentStatus = {
  Pending: 1,
  Succeeded: 2,
  Failed: 3,
} as const;

/** What Stripe says now. Note: 2 is "Paid" here but "Succeeded" in PaymentStatus. */
export const ProviderState = {
  Pending: 1,
  Paid: 2,
  Failed: 3,
} as const;

export const DurationType = {
  Daily: 1,
  Weekly: 2,
  Monthly: 3,
  Annual: 4,
} as const;

export const FeatureKey = {
  Count: 1,
  Boolean: 2,
} as const;

export const AuditAction = {
  PaymentConfirmed: 1,
  PaymentFailed: 2,
  ReplacedByNewSubscription: 3,
  Extended: 4,
  Expired: 5,
  Cancelled: 6,
} as const;

export type Tone = "amber" | "green" | "red" | "grey" | "blue";

export const SUBSCRIPTION_STATUS_META: Record<
  number,
  { label: string; tone: Tone }
> = {
  1: { label: "Pending payment", tone: "amber" },
  2: { label: "Active", tone: "green" },
  3: { label: "Payment failed", tone: "red" },
  4: { label: "Expired", tone: "grey" },
  5: { label: "Cancelled", tone: "grey" },
};

export const PAYMENT_STATUS_META: Record<
  number,
  { label: string; tone: Tone }
> = {
  1: { label: "Pending", tone: "amber" },
  2: { label: "Succeeded", tone: "green" },
  3: { label: "Failed", tone: "red" },
};

export const AUDIT_ACTION_LABEL: Record<number, string> = {
  1: "Payment confirmed",
  2: "Payment failed",
  3: "Replaced by a newer plan",
  4: "Extended",
  5: "Expired",
  6: "Cancelled",
};

export const DURATION_UNIT_LABEL: Record<number, string> = {
  1: "Day",
  2: "Week",
  3: "Month",
  4: "Year",
};

export const SUBSCRIPTION_STATUS_OPTIONS = Object.entries(
  SUBSCRIPTION_STATUS_META
).map(([value, meta]) => ({ value: Number(value), label: meta.label }));

export const PAYMENT_STATUS_OPTIONS = Object.entries(PAYMENT_STATUS_META).map(
  ([value, meta]) => ({ value: Number(value), label: meta.label })
);

/** "1 Month", "3 Months" */
export const formatDuration = (duration?: number, type?: number): string => {
  if (!type || !DURATION_UNIT_LABEL[type]) return "—";
  const n = duration ?? 1;
  const unit = DURATION_UNIT_LABEL[type];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
};

/** "100.50 SAR" — always two decimals, currency when known. */
export const formatAmount = (
  amount?: number | null,
  currency?: string | null
): string => {
  const value = (amount ?? 0).toFixed(2);
  return currency ? `${value} ${currency}` : value;
};

/** English UI: nameEn, else nameAr, else fallback. */
export const localizedName = (
  en?: string | null,
  ar?: string | null,
  fallback = "—"
): string => {
  const e = en?.trim();
  const a = ar?.trim();
  return e || a || fallback;
};

const pad = (n: number) => String(n).padStart(2, "0");

/** For filters: 2026-12-31 (local calendar day, no time zone). */
export const toApiDate = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Date + time for the API as the wall-clock time the user picked:
 * "2026-12-24T10:00:00", no time zone. Reading it back with `new Date(s)`
 * gives the same local time, so saving a form again doesn't move the date.
 */
export const toApiDateTime = (d: Date): string =>
  `${toApiDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/**
 * "2026-12-31" -> "2026-12-31T23:59:59" so the chosen day is included.
 * Never use Date.toISOString(): the trailing Z makes the server shift the time.
 */
export const toApiEndOfDay = (ymd: string): string => `${ymd}T23:59:59`;

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const API_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/;

/**
 * API dates have no time zone (Riyadh time). Show them as sent:
 * read the string parts instead of `new Date(string)`.
 */
export const formatApiDate = (s?: string | null): string => {
  if (!s) return "—";
  const m = API_DATE_RE.exec(s);
  if (!m) return s;
  const [, y, mo, d] = m;
  return `${MONTHS[Number(mo) - 1]} ${Number(d)}, ${y}`;
};

export const formatApiDateTime = (s?: string | null): string => {
  if (!s) return "—";
  const m = API_DATE_RE.exec(s);
  if (!m) return s;
  const date = formatApiDate(s);
  return m[4] ? `${date} ${m[4]}:${m[5]}` : date;
};

/** Current time in Riyadh (UTC+3) as "YYYY-MM-DDTHH:mm:ss". */
export const riyadhNowString = (): string =>
  new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 19);

/** Compares API (Riyadh) date strings lexicographically against Riyadh now. */
export const isPastApiDate = (s?: string | null): boolean => {
  if (!s || !API_DATE_RE.test(s)) return false;
  return s.slice(0, 19) < riyadhNowString();
};

/** "2026-12-31" + 1 -> "2027-01-01" (pure calendar maths, no time zone). */
export const addDaysYmd = (ymd: string, days: number): string => {
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
};

export const maxYmd = (a: string, b: string): string => (a > b ? a : b);
