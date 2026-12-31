"use client";

import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Repeat,
  ArrowRight,
  Download,
  FileSpreadsheet,
  X,
  Loader2,
  Calendar,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { formatCurrency, getTodayDateIST, cn } from "@/lib/utils";
import SearchInput from "@/components/ui/SearchInput";
import AnimatedSelect from "@/components/ui/AnimatedSelect";
import { MenuCategory, BillingCycleType } from "@/types";
import { formatBillingCycleBadge } from "@/lib/billingCycle";
import {
  formatCorporateMealsCovered,
  getCorporateActiveMeals,
} from "@/lib/menuMeta";
import {
  buildDateWiseDetailCsv,
  buildMonthlyMatrixCsv,
  getMonthDateBounds,
  sanitizeFilenamePart,
  triggerCsvDownload,
} from "@/lib/csvExport";

export interface SubscriptionRowItem {
  customerId: string;
  customerNumber: string;
  customerName: string;
  customerType?: "individual" | "corporate";
  defaultBreakfastQty?: number;
  defaultLunchQty?: number;
  defaultRefreshmentQty?: number;
  defaultDinnerQty?: number;
  billingCycle?: BillingCycleType;
  billingCycleDay?: number;
  paymentTermsDays?: number;
  menuItemCount?: number;
  menuCategories?: MenuCategory[];
  phone: string;
  planName: string;
  billingType?: string;
  monthlyRate: number;
  meals: string;
  schedule: string;
  lunchRate: number | null;
  dinnerRate: number | null;
  extraRate: number | null;
  planStatus: string;
}

function formatMealsLabel(row: SubscriptionRowItem): string {
  if (row.customerType === "corporate") {
    return formatCorporateMealsCovered(
      {
        breakfast: row.defaultBreakfastQty,
        lunch: row.defaultLunchQty,
        refreshment: row.defaultRefreshmentQty,
        dinner: row.defaultDinnerQty,
      },
      row.menuCategories
    );
  }
  if (row.meals === "lunch") return "Lunch Only";
  if (row.meals === "dinner") return "Dinner Only";
  return "Lunch & Dinner";
}

function formatCorpBadgeCounts(row: SubscriptionRowItem): string {
  const parts: string[] = [];
  if (Number(row.defaultBreakfastQty || 0) > 0) parts.push(`${row.defaultBreakfastQty}B`);
  if (Number(row.defaultLunchQty || 0) > 0) parts.push(`${row.defaultLunchQty}L`);
  if (Number(row.defaultRefreshmentQty || 0) > 0) parts.push(`${row.defaultRefreshmentQty}R`);
  if (Number(row.defaultDinnerQty || 0) > 0) parts.push(`${row.defaultDinnerQty}D`);
  return parts.length > 0 ? `Corp · ${parts.join(" / ")}` : "Corp";
}

function rowMatchesMealFilter(row: SubscriptionRowItem, mealFilter: string): boolean {
  if (mealFilter === "all") return true;
  if (row.customerType === "corporate") {
    const active = getCorporateActiveMeals(
      {
        breakfast: row.defaultBreakfastQty,
        lunch: row.defaultLunchQty,
        refreshment: row.defaultRefreshmentQty,
        dinner: row.defaultDinnerQty,
      },
      row.menuCategories
    );
    if (mealFilter === "both") {
      return active.includes("lunch") && active.includes("dinner");
    }
    return active.includes(mealFilter as MenuCategory);
  }
  if (mealFilter === "breakfast" || mealFilter === "refreshment") return false;
  if (mealFilter === "both") return row.meals === "both";
  return row.meals === mealFilter || row.meals === "both";
}

function formatScheduleLabel(schedule?: string): string {
  if (schedule === "weekdays") return "Weekdays (Mon-Fri)";
  if (schedule === "daily") return "Daily (7 days)";
  return schedule || "Daily (7 days)";
}

type ExportScope = "monthly_cycle" | "fixed_monthly" | "filtered";
type ExportFormat = "matrix" | "detailed";

function isMonthlySubscriberRow(row: SubscriptionRowItem): boolean {
  if (row.customerType === "corporate") {
    return !row.billingCycle || row.billingCycle === "monthly";
  }
  return true;
}

export default function SubscriptionsTableClient({
  rows,
}: {
  rows: SubscriptionRowItem[];
}) {
  const defaultMonth = useMemo(() => getTodayDateIST().slice(0, 7), []);
  const [search, setSearch] = useState("");
  const [mealFilter, setMealFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // CSV Export state
  const [exportOpen, setExportOpen] = useState(false);
  const [exportMonth, setExportMonth] = useState(defaultMonth);
  const [exportScope, setExportScope] = useState<ExportScope>("monthly_cycle");
  const [exportFormat, setExportFormat] = useState<ExportFormat>("matrix");
  const [includeNonBillable, setIncludeNonBillable] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [rowExportingId, setRowExportingId] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!exportOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !exporting) setExportOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [exportOpen, exporting]);

  const showNotice = (text: string, tone: "success" | "error" = "success") => {
    setToastMsg({ text, tone });
    setTimeout(() => {
      setToastMsg((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (!rowMatchesMealFilter(r, mealFilter)) return false;
      if (statusFilter !== "all" && r.planStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        r.customerName.toLowerCase().includes(q) ||
        r.customerNumber.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.planName.toLowerCase().includes(q)
      );
    });
  }, [rows, search, mealFilter, statusFilter]);

  const exportCounts = useMemo(
    () => ({
      monthlyCycle: rows.filter(isMonthlySubscriberRow).length,
      fixedMonthly: rows.filter(
        (r) => r.customerType !== "corporate" && r.billingType === "fixed_monthly"
      ).length,
      filtered: filtered.length,
    }),
    [rows, filtered]
  );

  const selectedExportRows = useMemo(() => {
    if (exportScope === "fixed_monthly") {
      return rows.filter(
        (r) => r.customerType !== "corporate" && r.billingType === "fixed_monthly"
      );
    }
    if (exportScope === "filtered") {
      return filtered;
    }
    return rows.filter(isMonthlySubscriberRow);
  }, [rows, filtered, exportScope]);

  const monthBounds = useMemo(() => getMonthDateBounds(exportMonth), [exportMonth]);

  const fetchMonthLogs = async (monthKey: string) => {
    const { fromDate, toDate } = getMonthDateBounds(monthKey);
    const res = await fetch(
      `/api/deliveries?mode=range&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}&meal=all`,
      { cache: "no-store" }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "Failed to fetch monthly tiffin logs");
    }
    return Array.isArray(data.logs) ? data.logs : [];
  };

  const handleBulkExport = async () => {
    if (selectedExportRows.length === 0) {
      setExportError("No subscribers match the selected export group.");
      return;
    }
    setExporting(true);
    setExportError(null);
    try {
      const logs = await fetchMonthLogs(exportMonth);
      const scopeSlug =
        exportScope === "fixed_monthly"
          ? "fixed-monthly"
          : exportScope === "filtered"
          ? "filtered"
          : "monthly-subscribers";

      if (exportFormat === "matrix") {
        const result = buildMonthlyMatrixCsv({
          subscribers: selectedExportRows,
          logs,
          monthKey: exportMonth,
        });
        const filename = `thuso_${scopeSlug}_${exportMonth}_date-matrix.csv`;
        triggerCsvDownload(result.csv, filename);
        showNotice(
          `Downloaded ${filename} (${result.subscriberCount} subscribers, ${result.totalTiffins} tiffins).`
        );
      } else {
        const result = buildDateWiseDetailCsv({
          subscribers: selectedExportRows,
          logs,
          includeNonBillable,
        });
        const filename = `thuso_${scopeSlug}_${exportMonth}_date-wise.csv`;
        triggerCsvDownload(result.csv, filename);
        showNotice(
          `Downloaded ${filename} (${result.rowCount} entries, ${result.totalTiffins} tiffins).`
        );
      }
      setExportOpen(false);
    } catch (err: any) {
      setExportError(err.message || "Could not export CSV");
    } finally {
      setExporting(false);
    }
  };

  const handleSingleSubscriberCsv = async (row: SubscriptionRowItem) => {
    setRowExportingId(row.customerId);
    try {
      const logs = await fetchMonthLogs(exportMonth);
      const result = buildDateWiseDetailCsv({
        subscribers: [row],
        logs,
        includeNonBillable: true,
      });
      const filename = `${sanitizeFilenamePart(row.customerName)}_${exportMonth}_tiffins.csv`;
      triggerCsvDownload(result.csv, filename);
      showNotice(
        `Downloaded ${row.customerName}'s ${monthBounds.monthTitle} CSV (${result.totalTiffins} tiffins).`
      );
    } catch (err: any) {
      showNotice(err.message || `Could not export CSV for ${row.customerName}`, "error");
    } finally {
      setRowExportingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {toastMsg && (
        <div
          className={cn(
            "p-3 rounded-xl border text-xs font-semibold flex items-center gap-2",
            toastMsg.tone === "error"
              ? "bg-rose-50 border-rose-200 text-rose-900"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          )}
        >
          {toastMsg.tone === "error" ? (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{toastMsg.text}</span>
        </div>
      )}

      <div className="bg-white border border-stone-200/70 rounded-2xl p-3.5 sm:p-4 card-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search customer, phone or plan name..."
          className="flex-1 max-w-md"
        />

        <div className="flex flex-wrap items-center gap-2">
          <AnimatedSelect
            value={mealFilter}
            onChange={setMealFilter}
            ariaLabel="Filter subscriptions by meal"
            className="w-40"
            options={[
              { value: "all", label: "All Meals" },
              { value: "breakfast", label: "Breakfast" },
              { value: "lunch", label: "Lunch" },
              { value: "refreshment", label: "Refreshment" },
              { value: "dinner", label: "Dinner" },
              { value: "both", label: "Lunch & Dinner" },
            ]}
          />

          <AnimatedSelect
            value={statusFilter}
            onChange={setStatusFilter}
            ariaLabel="Filter subscriptions by status"
            className="w-36"
            align="right"
            options={[
              { value: "all", label: "All Statuses" },
              { value: "active", label: "Active" },
              { value: "paused", label: "Paused" },
              { value: "inactive", label: "Inactive" },
            ]}
          />

          <button
            type="button"
            onClick={() => {
              setExportError(null);
              setExportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 transition-all active:scale-95 whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
            <span>Monthly CSV</span>
          </button>
        </div>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Plan Name</th>
                <th className="py-3 px-4">Meals Covered</th>
                <th className="py-3 px-4">Schedule</th>
                <th className="py-3 px-4">Lunch Rate</th>
                <th className="py-3 px-4">Dinner Rate</th>
                <th className="py-3 px-4">Extra Meal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-stone-500">
                    <Repeat className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                    <div className="font-bold text-stone-800 text-sm">
                      No matching subscription plans found
                    </div>
                    <p className="text-xs text-stone-400 mt-1">
                      Adjust your search or meal/status filters to view subscribers.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const isCorp = r.customerType === "corporate";
                  return (
                    <tr key={r.customerId} className="hover:bg-stone-50/60">
                      <td className="py-3.5 px-4 font-bold text-stone-900">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link href={`/admin/customers/${r.customerId}`} className="hover:text-thuso-600">
                            {r.customerName}
                          </Link>
                          {isCorp && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
                              {formatCorpBadgeCounts(r)}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400 font-normal">
                          {r.customerNumber}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-stone-800">
                        {r.planName}
                        {isCorp && (
                          <div className="text-[10px] text-indigo-700 font-semibold mt-0.5">
                            {formatBillingCycleBadge(
                              r.billingCycle,
                              r.billingCycleDay,
                              r.paymentTermsDays
                            )}
                          </div>
                        )}
                        {!isCorp && r.billingType === "fixed_monthly" && (
                          <div className="text-[10px] text-amber-700 font-semibold">
                            Fixed Monthly ({formatCurrency(r.monthlyRate)}/mo)
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-thuso-700">
                        {formatMealsLabel(r)}
                      </td>
                      <td className="py-3.5 px-4 capitalize">
                        {formatScheduleLabel(r.schedule)}
                      </td>
                      {isCorp ? (
                        <td colSpan={3} className="py-3.5 px-4">
                          <Link
                            href={`/admin/customers/${r.customerId}?tab=menu`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-semibold text-[11px] transition-colors"
                          >
                            <span>
                              Company Menu Rates
                              {Number(r.menuItemCount || 0) > 0
                                ? ` (${r.menuItemCount} items)`
                                : ""}
                            </span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </td>
                      ) : (
                        <>
                          <td className="py-3.5 px-4 font-bold text-stone-900 tabular-nums">
                            {formatCurrency(r.lunchRate ?? 0)}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-stone-900 tabular-nums">
                            {formatCurrency(r.dinnerRate ?? 0)}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-stone-700 tabular-nums">
                            {formatCurrency(r.extraRate ?? 0)}
                          </td>
                        </>
                      )}
                      <td className="py-3.5 px-4">
                        <span
                          className={cn(
                            "text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase",
                            r.planStatus === "active"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : r.planStatus === "paused"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-stone-100 text-stone-600 border-stone-200"
                          )}
                        >
                          {r.planStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={rowExportingId === r.customerId}
                            onClick={() => handleSingleSubscriberCsv(r)}
                            title={`Download ${r.customerName}'s date-wise tiffin CSV (${monthBounds.monthTitle})`}
                            className="inline-flex items-center justify-center w-7 h-7 rounded-lg border border-stone-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-stone-500 hover:text-emerald-700 transition-colors disabled:opacity-50"
                          >
                            {rowExportingId === r.customerId ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <Link
                            href={
                              isCorp
                                ? `/admin/customers/${r.customerId}?tab=menu`
                                : `/admin/customers/${r.customerId}`
                            }
                            className="font-semibold text-thuso-600 hover:underline whitespace-nowrap"
                          >
                            {isCorp ? "Company Menu" : "Manage Plan"}
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {mounted &&
        exportOpen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Export Monthly Subscriber Tiffin CSV"
            onClick={() => !exporting && setExportOpen(false)}
            className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl border border-stone-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90dvh] my-auto"
            >
              {/* Header */}
              <div className="shrink-0 px-5 sm:px-6 py-4 border-b border-stone-100 bg-emerald-50/50 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                    <FileSpreadsheet className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-stone-900 tracking-tight">
                      Export Monthly Subscriber CSV
                    </h3>
                    <p className="text-[11px] text-stone-500 font-medium">
                      Date-wise tiffin counts ready for Excel &amp; Google Sheets
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => setExportOpen(false)}
                  className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 min-h-0 p-5 sm:p-6 space-y-5 overflow-y-auto">
                {/* Month Picker */}
                <div>
                  <label
                    htmlFor="csv-export-month"
                    className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5"
                  >
                    1. Select Month
                  </label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="csv-export-month"
                      type="month"
                      value={exportMonth}
                      onChange={(e) => {
                        if (e.target.value) setExportMonth(e.target.value);
                      }}
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-stone-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <p className="text-[11px] text-stone-400 mt-1">
                    Covers {monthBounds.fromDate} to {monthBounds.toDate} ({monthBounds.days.length} days)
                  </p>
                </div>

                {/* Scope */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    2. Subscribers to Include
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {(
                      [
                        {
                          id: "monthly_cycle",
                          title: `All Monthly Subscribers (${exportCounts.monthlyCycle})`,
                          desc: "Includes all individual & monthly-cycle corporate plans (excludes weekly/fortnightly corporates).",
                        },
                        {
                          id: "fixed_monthly",
                          title: `Fixed Monthly Plans Only (${exportCounts.fixedMonthly})`,
                          desc: "Only individual subscribers explicitly billed as Fixed Monthly.",
                        },
                        {
                          id: "filtered",
                          title: `Currently Shown Table Rows (${exportCounts.filtered})`,
                          desc: "Exports only subscribers matching your current search & filters.",
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setExportScope(opt.id)}
                        className={cn(
                          "text-left p-3 rounded-xl border transition-all",
                          exportScope === opt.id
                            ? "bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500/30"
                            : "bg-white border-stone-200 hover:border-stone-300"
                        )}
                      >
                        <div className="text-xs font-bold text-stone-900">{opt.title}</div>
                        <div className="text-[11px] text-stone-500 mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Format */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500">
                    3. CSV Format
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setExportFormat("matrix")}
                      className={cn(
                        "text-left p-3 rounded-xl border transition-all",
                        exportFormat === "matrix"
                          ? "bg-[#181C24] text-white border-[#181C24]"
                          : "bg-white text-stone-800 border-stone-200 hover:border-stone-300"
                      )}
                    >
                      <div className="text-xs font-bold">Date Matrix Grid</div>
                      <div
                        className={cn(
                          "text-[10px] mt-0.5",
                          exportFormat === "matrix" ? "text-stone-300" : "text-stone-500"
                        )}
                      >
                        1 row/subscriber, columns 01–{monthBounds.days.length} + meal totals
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExportFormat("detailed")}
                      className={cn(
                        "text-left p-3 rounded-xl border transition-all",
                        exportFormat === "detailed"
                          ? "bg-[#181C24] text-white border-[#181C24]"
                          : "bg-white text-stone-800 border-stone-200 hover:border-stone-300"
                      )}
                    >
                      <div className="text-xs font-bold">Date-wise Detailed</div>
                      <div
                        className={cn(
                          "text-[10px] mt-0.5",
                          exportFormat === "detailed" ? "text-stone-300" : "text-stone-500"
                        )}
                      >
                        1 row per date &amp; meal with rate, amount &amp; notes
                      </div>
                    </button>
                  </div>

                  {exportFormat === "detailed" && (
                    <label className="flex items-center gap-2 pt-1 text-xs text-stone-600 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={includeNonBillable}
                        onChange={(e) => setIncludeNonBillable(e.target.checked)}
                        className="rounded border-stone-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>Include Not Taken / Cancelled rows</span>
                    </label>
                  )}
                </div>

                {exportError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{exportError}</span>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="shrink-0 px-5 sm:px-6 py-3.5 border-t border-stone-100 bg-stone-50 flex items-center justify-between gap-2">
                <span className="text-[11px] text-stone-500 font-medium tabular-nums">
                  {selectedExportRows.length} subscriber{selectedExportRows.length === 1 ? "" : "s"} selected
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={exporting}
                    onClick={() => setExportOpen(false)}
                    className="px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={exporting || selectedExportRows.length === 0}
                    onClick={handleBulkExport}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-stone-300 text-white text-xs font-bold shadow-sm transition-all"
                  >
                    {exporting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>{exporting ? "Preparing CSV..." : "Download CSV"}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
