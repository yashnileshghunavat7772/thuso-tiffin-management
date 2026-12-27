import { BillingCycleType } from "@/types";

export const BILLING_CYCLE_OPTIONS: Array<{
  value: BillingCycleType;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    value: "monthly",
    label: "Monthly (1st – End of month)",
    shortLabel: "Monthly",
    description: "Standard calendar month billing cycle (e.g. 1 Dec – 31 Dec).",
  },
  {
    value: "biweekly",
    label: "Fortnightly (1st–15th & 16th–End)",
    shortLabel: "Fortnightly",
    description: "Two bills per month: 1st–15th and 16th–last day of month.",
  },
  {
    value: "weekly",
    label: "Weekly (Mon – Sun)",
    shortLabel: "Weekly",
    description: "Bills every 7 days covering Monday through Sunday.",
  },
  {
    value: "custom_day",
    label: "Custom Monthly Cycle (Start Day)",
    shortLabel: "Custom Day",
    description: "Pick a start day (1–28), e.g. 26th of prev month to 25th.",
  },
];

export const PAYMENT_TERMS_OPTIONS: Array<{
  value: string;
  label: string;
}> = [
  { value: "", label: "Default (Business Settings)" },
  { value: "7", label: "Net 7 Days" },
  { value: "15", label: "Net 15 Days" },
  { value: "30", label: "Net 30 Days" },
  { value: "45", label: "Net 45 Days" },
];

export function normalizeBillingCycle(raw?: unknown): BillingCycleType {
  if (
    raw === "weekly" ||
    raw === "biweekly" ||
    raw === "custom_day" ||
    raw === "monthly"
  ) {
    return raw;
  }
  return "monthly";
}

export function normalizeBillingCycleDay(raw?: unknown): number {
  const num = Math.round(Number(raw) || 1);
  if (num < 1) return 1;
  if (num > 28) return 28;
  return num;
}

export function normalizePaymentTermsDays(raw?: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const num = Math.round(Number(raw));
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return Math.min(365, num);
}

export function formatOrdinal(day: number): string {
  const n = Math.max(1, Math.round(day));
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function formatBillingCycleLabel(
  cycle?: BillingCycleType | null,
  cycleDay?: number | null
): string {
  const normalized = normalizeBillingCycle(cycle);
  if (normalized === "weekly") return "Weekly (Mon–Sun)";
  if (normalized === "biweekly") return "Fortnightly (1–15 / 16–End)";
  if (normalized === "custom_day") {
    const startDay = normalizeBillingCycleDay(cycleDay);
    if (startDay === 1) return "Monthly (1st–End)";
    const endDay = startDay - 1;
    return `Monthly (${formatOrdinal(startDay)}–${formatOrdinal(endDay)})`;
  }
  return "Monthly (1st–End)";
}

export function formatBillingCycleBadge(
  cycle?: BillingCycleType | null,
  cycleDay?: number | null,
  paymentTermsDays?: number | null
): string {
  const label = formatBillingCycleLabel(cycle, cycleDay);
  const terms = normalizePaymentTermsDays(paymentTermsDays);
  return terms ? `${label} • Net ${terms}` : label;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function daysInUtcMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function formatUtcIso(d: Date): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

function parseIsoDateParts(iso?: string): { y: number; m: number; d: number } | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map((v) => parseInt(v, 10));
  if (!y || !m || !d) return null;
  return { y, m, d };
}

function parseMonthParts(monthKey?: string): { y: number; m: number } | null {
  if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return null;
  const [y, m] = monthKey.split("-").map((v) => parseInt(v, 10));
  if (!y || !m || m < 1 || m > 12) return null;
  return { y, m };
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const parts = parseIsoDateParts(isoDate);
  if (!parts) return isoDate;
  const d = new Date(Date.UTC(parts.y, parts.m - 1, parts.d));
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return formatUtcIso(d);
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const parts = parseMonthParts(monthKey);
  if (!parts) return monthKey;
  const d = new Date(Date.UTC(parts.y, parts.m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
}

export interface ComputedBillingPeriod {
  periodStart: string;
  periodEnd: string;
  billingMonth: string;
  half?: 1 | 2;
  cycle: BillingCycleType;
  label: string;
}

export function computeBillingPeriod(params: {
  billingCycle?: BillingCycleType | null;
  billingCycleDay?: number | null;
  billingMonth?: string;
  referenceDate?: string;
  half?: 1 | 2;
}): ComputedBillingPeriod {
  const cycle = normalizeBillingCycle(params.billingCycle);
  const startDay = normalizeBillingCycleDay(params.billingCycleDay);
  const refParts = parseIsoDateParts(params.referenceDate);
  const monthParts = parseMonthParts(params.billingMonth);

  const fallbackMonth =
    monthParts || (refParts ? { y: refParts.y, m: refParts.m } : { y: 2026, m: 1 });
  const targetMonthKey = `${fallbackMonth.y}-${pad2(fallbackMonth.m)}`;
  const targetLastDay = daysInUtcMonth(fallbackMonth.y, fallbackMonth.m);

  if (cycle === "weekly") {
    const anchorParts =
      refParts || { y: fallbackMonth.y, m: fallbackMonth.m, d: 1 };
    const anchorDate = new Date(Date.UTC(anchorParts.y, anchorParts.m - 1, anchorParts.d));
    const isoWeekday = (anchorDate.getUTCDay() + 6) % 7; // Mon=0 ... Sun=6
    const monday = new Date(anchorDate.getTime());
    monday.setUTCDate(monday.getUTCDate() - isoWeekday);
    const sunday = new Date(monday.getTime());
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    const periodStart = formatUtcIso(monday);
    const periodEnd = formatUtcIso(sunday);
    return {
      periodStart,
      periodEnd,
      billingMonth: periodEnd.slice(0, 7),
      cycle,
      label: "Weekly (Mon–Sun)",
    };
  }

  if (cycle === "biweekly") {
    let half: 1 | 2 = params.half === 2 ? 2 : params.half === 1 ? 1 : 1;
    if (!params.half && refParts) {
      if (!monthParts || (refParts.y === fallbackMonth.y && refParts.m === fallbackMonth.m)) {
        half = refParts.d <= 15 ? 1 : 2;
      }
    }
    const periodStart = half === 1 ? `${targetMonthKey}-01` : `${targetMonthKey}-16`;
    const periodEnd =
      half === 1 ? `${targetMonthKey}-15` : `${targetMonthKey}-${pad2(targetLastDay)}`;
    return {
      periodStart,
      periodEnd,
      billingMonth: targetMonthKey,
      half,
      cycle,
      label: half === 1 ? "1st Half (1st–15th)" : `2nd Half (16th–${formatOrdinal(targetLastDay)})`,
    };
  }

  if (cycle === "custom_day" && startDay > 1) {
    let endMonthKey = targetMonthKey;
    if (!monthParts && refParts && refParts.d >= startDay) {
      endMonthKey = shiftMonthKey(`${refParts.y}-${pad2(refParts.m)}`, 1);
    }
    const startMonthKey = shiftMonthKey(endMonthKey, -1);
    const periodStart = `${startMonthKey}-${pad2(startDay)}`;
    const periodEnd = `${endMonthKey}-${pad2(startDay - 1)}`;
    return {
      periodStart,
      periodEnd,
      billingMonth: endMonthKey,
      cycle,
      label: `Cycle (${formatOrdinal(startDay)}–${formatOrdinal(startDay - 1)})`,
    };
  }

  return {
    periodStart: `${targetMonthKey}-01`,
    periodEnd: `${targetMonthKey}-${pad2(targetLastDay)}`,
    billingMonth: targetMonthKey,
    cycle: "monthly",
    label: "Monthly (1st–End)",
  };
}

export function computeDueDateIso(
  invoiceDate: string,
  paymentTermsDays?: number | null,
  defaultDueDays: number = 7
): string {
  const terms = normalizePaymentTermsDays(paymentTermsDays);
  const dueDays = Math.max(1, terms ?? Math.round(Number(defaultDueDays) || 7));
  return shiftIsoDate(invoiceDate, dueDays);
}
