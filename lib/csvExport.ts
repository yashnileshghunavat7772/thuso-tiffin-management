import { DeliveryStatus, MealType } from "@/types";
import type { DeliveryLogItem } from "@/lib/data/store";
import { MEAL_DISPLAY_ORDER } from "@/lib/menuMeta";

export interface CsvSubscriberRow {
  customerId: string;
  customerNumber: string;
  customerName: string;
  customerType?: "individual" | "corporate";
  phone: string;
  planName: string;
  billingType?: string;
  billingCycle?: string;
  monthlyRate?: number;
  lunchRate?: number | null;
  dinnerRate?: number | null;
  extraRate?: number | null;
  planStatus: string;
}

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  refreshment: "Refreshment",
  dinner: "Dinner",
};

const MEAL_SORT_INDEX: Record<MealType, number> = MEAL_DISPLAY_ORDER.reduce(
  (acc, meal, idx) => {
    acc[meal] = idx;
    return acc;
  },
  {} as Record<MealType, number>
);

const STATUS_LABELS: Record<DeliveryStatus, string> = {
  ordered: "Taken (YES)",
  delivered: "Delivered",
  extra: "Extra",
  scheduled: "Scheduled",
  no_meal: "Not Taken (NO)",
  cancelled: "Cancelled",
  not_taken: "Not Taken",
  pending: "Pending",
};

function isBillableStatus(status: DeliveryStatus | string): boolean {
  return (
    status === "ordered" ||
    status === "delivered" ||
    status === "extra" ||
    status === "scheduled"
  );
}

/**
 * Strips hidden HTML metadata tags (e.g. <!--CORP:{...}-->, <!--MENU:{...}-->)
 * so raw JSON never leaks into exported spreadsheets.
 */
export function stripMetaComments(raw?: string): string {
  if (!raw) return "";
  return raw.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ").trim();
}

/**
 * RFC 4180 CSV escaping with spreadsheet formula-injection neutralization.
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : "";
  }
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function sanitizeFilenamePart(name: string): string {
  return (
    String(name || "export")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 60) || "export"
  );
}

export function getMonthDateBounds(monthKey: string): {
  fromDate: string;
  toDate: string;
  days: { iso: string; label: string; weekday: string }[];
  monthTitle: string;
} {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  const year = match ? parseInt(match[1], 10) : new Date().getUTCFullYear();
  const month = match ? parseInt(match[2], 10) : new Date().getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const pad = (n: number) => (n < 10 ? `0${n}` : String(n));
  const mk = `${year}-${pad(month)}`;

  const monthShortFmt = new Intl.DateTimeFormat("en-IN", {
    month: "short",
    timeZone: "UTC",
  });
  const weekdayFmt = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    timeZone: "UTC",
  });
  const monthTitle = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));

  const days: { iso: string; label: string; weekday: string }[] = [];
  for (let d = 1; d <= lastDay; d++) {
    const dt = new Date(Date.UTC(year, month - 1, d));
    const iso = `${mk}-${pad(d)}`;
    days.push({
      iso,
      label: `${pad(d)} ${monthShortFmt.format(dt)}`,
      weekday: weekdayFmt.format(dt),
    });
  }

  return {
    fromDate: `${mk}-01`,
    toDate: `${mk}-${pad(lastDay)}`,
    days,
    monthTitle,
  };
}

function getWeekdayShort(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return "";
  const dt = new Date(
    Date.UTC(
      parseInt(match[1], 10),
      parseInt(match[2], 10) - 1,
      parseInt(match[3], 10)
    )
  );
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    timeZone: "UTC",
  }).format(dt);
}

function computeLogAmount(
  log: DeliveryLogItem,
  sub?: CsvSubscriberRow
): { qty: number; unitRate: number; amount: number } {
  if (!isBillableStatus(log.status)) {
    return { qty: 0, unitRate: Number(log.price || 0), amount: 0 };
  }
  const qty = Math.max(0, Number(log.quantity) || 0);
  const price = Number(log.price) || 0;
  const isCorp = sub?.customerType === "corporate";

  if (!isCorp && log.status === "extra" && qty > 1) {
    const regularRate =
      log.meal_type === "lunch"
        ? Number(sub?.lunchRate ?? price)
        : log.meal_type === "dinner"
        ? Number(sub?.dinnerRate ?? price)
        : price;
    const extraRate = Number(price || sub?.extraRate || regularRate);
    const amount = regularRate + (qty - 1) * extraRate;
    return { qty, unitRate: extraRate, amount: Math.round(amount * 100) / 100 };
  }

  const unitRate = price;
  const amount = Math.round(qty * unitRate * 100) / 100;
  return { qty, unitRate, amount };
}

function formatPlanKind(sub: CsvSubscriberRow): string {
  if (sub.customerType === "corporate") {
    return `Corporate (${sub.billingCycle || "monthly"})`;
  }
  if (sub.billingType === "fixed_monthly") {
    return `Fixed Monthly${sub.monthlyRate ? ` (INR ${sub.monthlyRate})` : ""}`;
  }
  return "Monthly (Per Tiffin)";
}

export function buildDateWiseDetailCsv(params: {
  subscribers: CsvSubscriberRow[];
  logs: DeliveryLogItem[];
  includeNonBillable?: boolean;
}): { csv: string; rowCount: number; totalTiffins: number; totalAmount: number } {
  const subById = new Map<string, CsvSubscriberRow>();
  for (const s of params.subscribers) {
    subById.set(s.customerId, s);
  }

  const matchingLogs = params.logs
    .filter((l) => {
      if (!l.customer?.id || !subById.has(l.customer.id)) return false;
      if (!params.includeNonBillable && !isBillableStatus(l.status)) return false;
      return true;
    })
    .sort((a, b) => {
      const dateCmp = a.delivery_date.localeCompare(b.delivery_date);
      if (dateCmp !== 0) return dateCmp;
      const nameCmp = (a.customer?.name || "").localeCompare(b.customer?.name || "");
      if (nameCmp !== 0) return nameCmp;
      return (MEAL_SORT_INDEX[a.meal_type] ?? 9) - (MEAL_SORT_INDEX[b.meal_type] ?? 9);
    });

  const headers = [
    "Date",
    "Day",
    "Customer ID",
    "Subscriber Name",
    "Type",
    "Phone",
    "Plan",
    "Meal",
    "Status",
    "Tiffins Taken",
    "Unit Rate (INR)",
    "Amount (INR)",
    "Notes",
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(",")];
  let totalTiffins = 0;
  let totalAmount = 0;

  for (const log of matchingLogs) {
    const sub = subById.get(log.customer.id)!;
    const { qty, unitRate, amount } = computeLogAmount(log, sub);
    totalTiffins += qty;
    totalAmount += amount;

    lines.push(
      [
        log.delivery_date,
        getWeekdayShort(log.delivery_date),
        sub.customerNumber,
        sub.customerName,
        sub.customerType === "corporate" ? "Corporate" : "Individual",
        sub.phone,
        formatPlanKind(sub),
        MEAL_LABELS[log.meal_type] || log.meal_type,
        STATUS_LABELS[log.status] || log.status,
        qty,
        unitRate,
        amount,
        stripMetaComments(log.notes),
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  lines.push(
    [
      "TOTAL",
      "",
      "",
      `${matchingLogs.length} entries`,
      "",
      "",
      "",
      "",
      "",
      totalTiffins,
      "",
      Math.round(totalAmount * 100) / 100,
      "",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return {
    csv: lines.join("\r\n"),
    rowCount: matchingLogs.length,
    totalTiffins,
    totalAmount: Math.round(totalAmount * 100) / 100,
  };
}

export function buildMonthlyMatrixCsv(params: {
  subscribers: CsvSubscriberRow[];
  logs: DeliveryLogItem[];
  monthKey: string;
}): { csv: string; subscriberCount: number; totalTiffins: number; totalAmount: number } {
  const { days } = getMonthDateBounds(params.monthKey);
  const subById = new Map<string, CsvSubscriberRow>();
  for (const s of params.subscribers) {
    subById.set(s.customerId, s);
  }

  const byCustomerDay = new Map<string, Map<string, number>>();
  const byCustomerMeals = new Map<
    string,
    { breakfast: number; lunch: number; refreshment: number; dinner: number; amount: number }
  >();

  for (const log of params.logs) {
    const cid = log.customer?.id;
    if (!cid || !subById.has(cid)) continue;
    const sub = subById.get(cid)!;
    const { qty, amount } = computeLogAmount(log, sub);
    if (qty <= 0) continue;

    let dayMap = byCustomerDay.get(cid);
    if (!dayMap) {
      dayMap = new Map();
      byCustomerDay.set(cid, dayMap);
    }
    dayMap.set(log.delivery_date, (dayMap.get(log.delivery_date) || 0) + qty);

    let totals = byCustomerMeals.get(cid);
    if (!totals) {
      totals = { breakfast: 0, lunch: 0, refreshment: 0, dinner: 0, amount: 0 };
      byCustomerMeals.set(cid, totals);
    }
    if (log.meal_type === "breakfast") totals.breakfast += qty;
    else if (log.meal_type === "lunch") totals.lunch += qty;
    else if (log.meal_type === "refreshment") totals.refreshment += qty;
    else if (log.meal_type === "dinner") totals.dinner += qty;
    totals.amount += amount;
  }

  const headers = [
    "Customer ID",
    "Subscriber Name",
    "Type",
    "Phone",
    "Plan",
    "Status",
    ...days.map((d) => d.label),
    "Total Tiffins Taken",
    "Breakfast",
    "Lunch",
    "Refreshment",
    "Dinner",
    "Total Amount (INR)",
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(",")];
  const dailyTotals = new Array<number>(days.length).fill(0);
  let grandTotalTiffins = 0;
  let grandBreakfast = 0;
  let grandLunch = 0;
  let grandRefreshment = 0;
  let grandDinner = 0;
  let grandAmount = 0;

  const sortedSubs = [...params.subscribers].sort((a, b) =>
    a.customerName.localeCompare(b.customerName)
  );

  for (const sub of sortedSubs) {
    const dayMap = byCustomerDay.get(sub.customerId);
    const mealTotals = byCustomerMeals.get(sub.customerId) || {
      breakfast: 0,
      lunch: 0,
      refreshment: 0,
      dinner: 0,
      amount: 0,
    };

    let rowTotal = 0;
    const dayCells = days.map((d, idx) => {
      const qty = dayMap?.get(d.iso) || 0;
      rowTotal += qty;
      dailyTotals[idx] += qty;
      return qty > 0 ? qty : "";
    });

    const rowAmount = Math.round(mealTotals.amount * 100) / 100;
    grandTotalTiffins += rowTotal;
    grandBreakfast += mealTotals.breakfast;
    grandLunch += mealTotals.lunch;
    grandRefreshment += mealTotals.refreshment;
    grandDinner += mealTotals.dinner;
    grandAmount += rowAmount;

    lines.push(
      [
        sub.customerNumber,
        sub.customerName,
        sub.customerType === "corporate" ? "Corporate" : "Individual",
        sub.phone,
        formatPlanKind(sub),
        sub.planStatus,
        ...dayCells,
        rowTotal,
        mealTotals.breakfast,
        mealTotals.lunch,
        mealTotals.refreshment,
        mealTotals.dinner,
        rowAmount,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  lines.push(
    [
      "TOTAL",
      `${sortedSubs.length} subscribers`,
      "",
      "",
      "",
      "",
      ...dailyTotals.map((t) => (t > 0 ? t : 0)),
      grandTotalTiffins,
      grandBreakfast,
      grandLunch,
      grandRefreshment,
      grandDinner,
      Math.round(grandAmount * 100) / 100,
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  return {
    csv: lines.join("\r\n"),
    subscriberCount: sortedSubs.length,
    totalTiffins: grandTotalTiffins,
    totalAmount: Math.round(grandAmount * 100) / 100,
  };
}

export function triggerCsvDownload(csvContent: string, filename: string): void {
  const bom = "\uFEFF";
  const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
