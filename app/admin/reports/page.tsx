"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  BarChart3,
  Download,
  Calendar,
  Users,
  IndianRupee,
  RefreshCw,
  Utensils,
  Sun,
  Moon,
  Sparkles,
  FileSpreadsheet,
  ChefHat,
  CreditCard,
  CheckCircle2,
} from "lucide-react";
import { formatCurrency, formatDate, getTodayDateIST, cn } from "@/lib/utils";
import { downloadWorkbookXlsx, ExcelSheetData } from "@/lib/excelGenerator";
import { useFeedback } from "@/components/ui/FeedbackProvider";

type DetailTab = "customers" | "daily" | "invoices" | "payments";

function buildMonthlyExcelSheets(report: any): ExcelSheetData[] {
  const s = report.summary || {};

  const summarySheet: ExcelSheetData = {
    name: "Monthly Summary",
    headers: ["Business Metric", "Value"],
    rows: [
      ["Statement Month", report.monthLabel || report.monthKey],
      ["Generated At", new Date(report.generatedAt || Date.now()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })],
      ["Active Tiffin Subscribers", s.activeSubscribers ?? 0],
      ["Total Tiffins Delivered (Till Now)", s.totalTiffinsDelivered ?? 0],
      ["Lunch Tiffins Delivered", s.lunchTiffins ?? 0],
      ["Dinner Tiffins Delivered", s.dinnerTiffins ?? 0],
      ["Extra Tiffins Delivered", s.extraTiffins ?? 0],
      ["Skipped / No Meal Entries", s.skippedCount ?? 0],
      ["Real-Time Tiffin Delivery Value (INR)", s.liveTiffinValue ?? 0],
      ["Tiffin Invoices Billed (INR)", s.tiffinInvoiced ?? 0],
      ["Catering Orders Count", s.cateringOrdersCount ?? 0],
      ["Catering Revenue Billed (INR)", s.cateringRevenue ?? 0],
      ["Total Billed Revenue (Tiffin + Catering) (INR)", s.totalBilledRevenue ?? 0],
      ["Total Payments Collected (INR)", s.collectedPayments ?? 0],
      ["Total Balance Due (INR)", s.pendingDues ?? 0],
    ],
  };

  const customerSheet: ExcelSheetData = {
    name: "Customer Tiffins",
    headers: [
      "Customer ID",
      "Customer Name",
      "Phone",
      "Category",
      "Lunch Tiffins",
      "Dinner Tiffins",
      "Extra Tiffins",
      "Total Tiffins Taken",
      "Live Tiffin Value (INR)",
      "Invoiced Amount (INR)",
      "Paid Amount (INR)",
      "Balance Due (INR)",
    ],
    rows: (report.customerBreakdown || []).map((c: any) => [
      c.customerNumber,
      c.name,
      c.phone,
      c.isCatering ? "Catering Client" : "Tiffin Subscriber",
      c.lunchTiffins,
      c.dinnerTiffins,
      c.extraTiffins,
      c.totalTiffins,
      c.estimatedTiffinAmount,
      c.invoicedAmount,
      c.paidAmount,
      c.balanceDue,
    ]),
  };

  const dailySummarySheet: ExcelSheetData = {
    name: "Daily Delivery Log",
    headers: [
      "Date",
      "Customer ID",
      "Customer Name",
      "Phone",
      "Meal Type",
      "Status",
      "Total Qty",
      "Regular Qty",
      "Extra Qty",
      "Amount (INR)",
      "Notes",
    ],
    rows: (report.deliveryEntries || []).map((e: any) => [
      e.date,
      e.customerNumber,
      e.customerName,
      e.phone,
      String(e.mealType || "").toUpperCase(),
      String(e.status || "").toUpperCase(),
      e.quantity,
      e.regularQty,
      e.extraQty,
      e.amount,
      e.notes,
    ]),
  };

  const invoicesSheet: ExcelSheetData = {
    name: "Invoices & Catering",
    headers: [
      "Invoice Number",
      "Type",
      "Customer Name",
      "Customer ID",
      "Phone",
      "From Date",
      "To Date",
      "Items Breakdown",
      "Total Amount (INR)",
      "Paid Amount (INR)",
      "Balance Due (INR)",
      "Status",
      "Due Date",
      "Notes",
    ],
    rows: (report.invoicesList || []).map((inv: any) => [
      inv.invoiceNumber,
      inv.type,
      inv.customerName,
      inv.customerNumber,
      inv.phone,
      inv.periodStart,
      inv.periodEnd,
      inv.itemsSummary,
      inv.totalAmount,
      inv.paidAmount,
      inv.balanceDue,
      String(inv.status || "").toUpperCase(),
      inv.dueDate,
      inv.notes,
    ]),
  };

  const paymentsSheet: ExcelSheetData = {
    name: "Payments",
    headers: [
      "Payment Date",
      "Receipt Number",
      "Customer Name",
      "Phone",
      "Amount (INR)",
      "Method",
      "Transaction ID",
      "Notes",
    ],
    rows: (report.paymentsList || []).map((p: any) => [
      p.paymentDate,
      p.receiptNumber,
      p.customerName,
      p.phone,
      p.amount,
      String(p.method || "").toUpperCase(),
      p.transactionId,
      p.notes,
    ]),
  };

  return [
    summarySheet,
    customerSheet,
    dailySummarySheet,
    invoicesSheet,
    paymentsSheet,
  ];
}

export default function ReportsPage() {
  const { toast } = useFeedback();
  const currentMonthKey = getTodayDateIST().slice(0, 7);
  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingMonth, setDownloadingMonth] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("customers");
  const [lastUpdatedLabel, setLastUpdatedLabel] = useState<string>("");

  const showToast = (msg: string, variant: "success" | "error" | "info" = "success") => {
    toast(msg, variant);
  };

  const fetchReport = useCallback(
    async (monthKey = selectedMonth, silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);

      try {
        const res = await fetch(`/api/reports?month=${monthKey}`, {
          cache: "no-store",
        });
        if (res.ok) {
          const data = await res.json();
          setReport(data);
          setLastUpdatedLabel(
            new Intl.DateTimeFormat("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
              hour12: true,
              timeZone: "Asia/Kolkata",
            }).format(new Date())
          );
        }
      } catch (err) {
        console.error("Failed to fetch monthly report:", err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedMonth]
  );

  useEffect(() => {
    fetchReport(selectedMonth, false);
  }, [selectedMonth, fetchReport]);

  // Real-time background polling every 15 seconds while viewing the report
  useEffect(() => {
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible") {
        fetchReport(selectedMonth, true);
      }
    }, 15000);
    return () => clearInterval(interval);
  }, [selectedMonth, fetchReport]);

  const handleDownloadMonthExcel = async (targetMonthKey: string) => {
    setDownloadingMonth(targetMonthKey);
    try {
      let targetReport = report;
      if (!targetReport || targetReport.monthKey !== targetMonthKey) {
        setSelectedMonth(targetMonthKey);
        const res = await fetch(`/api/reports?month=${targetMonthKey}`, {
          cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to load month statement");
        targetReport = await res.json();
        setReport(targetReport);
      }

      const safeLabel = (targetReport.monthLabel || targetMonthKey).replace(/\s+/g, "_");
      const filename = `Thuso_Monthly_Statement_${safeLabel}.xlsx`;
      const sheets = buildMonthlyExcelSheets(targetReport);
      downloadWorkbookXlsx(filename, sheets);
      showToast(`Downloaded Excel statement: ${filename}`);
    } catch (err: any) {
      showToast(err.message || "Could not export Excel statement.");
    } finally {
      setDownloadingMonth(null);
    }
  };

  const s = report?.summary || {};
  const monthsOverview: any[] = report?.monthsOverview || [];

  return (
    <div className="space-y-6 pb-12">

      {/* Header + Real-Time Status + Quick Controls */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">
              Monthly Business Reports
            </h1>
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>REAL-TIME</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Live month-to-date tiffin deliveries, catering sales, and full-month Excel statements.
            {lastUpdatedLabel && (
              <span className="ml-1.5 text-stone-400">• Synced {lastUpdatedLabel} IST</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white">
            <Calendar className="w-3.5 h-3.5 text-thuso-600" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="text-xs font-bold text-stone-800 bg-transparent outline-none cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => fetchReport(selectedMonth, true)}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 shadow-2xs"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", (refreshing || loading) && "animate-spin")} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadMonthExcel(selectedMonth)}
            disabled={!report || downloadingMonth === selectedMonth}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-all disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>
              {downloadingMonth === selectedMonth
                ? "Preparing Excel..."
                : `Download ${report?.monthLabel || selectedMonth} Excel (.xlsx)`}
            </span>
          </button>
        </div>
      </div>

      {/* Real-Time Month-to-Date Banner & KPI Cards */}
      <div className="bg-gradient-to-r from-[#181c24] to-[#232936] text-white rounded-3xl p-5 sm:p-6 shadow-md space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#e5a93c]">
              {report?.isCurrentMonth ? "Live Month-to-Date Performance" : "Monthly Business Statement"}
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold mt-0.5">
              {report?.monthLabel || selectedMonth}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-white/10 text-xs font-semibold text-stone-200">
              {s.activeSubscribers ?? 0} Active Subscribers
            </span>
            <Link
              href="/admin/daily-register"
              className="px-3 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold transition-colors"
            >
              Update Daily Register →
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/10">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#e5a93c]">
              <Utensils className="w-3.5 h-3.5" />
              <span>Tiffins Delivered</span>
            </div>
            <div className="text-2xl font-black mt-1">{s.totalTiffinsDelivered ?? 0}</div>
            <div className="text-[10px] text-stone-300 mt-0.5">
              L: {s.lunchTiffins ?? 0} • D: {s.dinnerTiffins ?? 0} • Ex: {s.extraTiffins ?? 0}
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/10">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Live Tiffin Value
            </div>
            <div className="text-xl font-black mt-1">
              {formatCurrency(s.liveTiffinValue ?? 0)}
            </div>
            <div className="text-[10px] text-stone-300 mt-0.5">
              From deliveries till now
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/10">
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <ChefHat className="w-3.5 h-3.5" />
              <span>Catering Orders</span>
            </div>
            <div className="text-xl font-black mt-1">
              {formatCurrency(s.cateringRevenue ?? 0)}
            </div>
            <div className="text-[10px] text-stone-300 mt-0.5">
              {s.cateringOrdersCount ?? 0} order{s.cateringOrdersCount === 1 ? "" : "s"}
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/10">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-300">
              Total Billed
            </div>
            <div className="text-xl font-black mt-1">
              {formatCurrency(s.totalBilledRevenue ?? 0)}
            </div>
            <div className="text-[10px] text-stone-300 mt-0.5">Tiffin + Catering bills</div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/10">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              Collected
            </div>
            <div className="text-xl font-black text-emerald-300 mt-1">
              {formatCurrency(s.collectedPayments ?? 0)}
            </div>
            <div className="text-[10px] text-stone-300 mt-0.5">Cash, UPI &amp; Razorpay</div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/10">
            <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
              Pending Dues
            </div>
            <div className="text-xl font-black text-rose-300 mt-1">
              {formatCurrency(s.pendingDues ?? 0)}
            </div>
            <div className="text-[10px] text-stone-300 mt-0.5">Active balance due</div>
          </div>
        </div>
      </div>

      {/* Multi-Month Tiffins & Revenue Visual Comparison Chart */}
      {monthsOverview.length > 0 && (() => {
        const chronological = [...monthsOverview].sort((a, b) =>
          String(a.monthKey).localeCompare(String(b.monthKey))
        );
        const maxTiffins = Math.max(1, ...chronological.map((m) => Number(m.totalTiffins || 0)));
        const maxRev = Math.max(
          1,
          ...chronological.map((m) => Math.max(Number(m.liveTiffinValue || 0), Number(m.totalBilledRevenue || 0)))
        );
        return (
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-amber-600" />
                  <span>Multi-Month Tiffin Volume &amp; Revenue Trend</span>
                </h2>
                <p className="text-xs text-stone-500">
                  Click any month bar to inspect its breakdown — click the statement card below to export .xlsx.
                </p>
              </div>
              <div className="flex items-center gap-3 text-[10px] font-semibold text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#181C24]" /> Tiffins
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" /> Billed + Value
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 items-end pt-2">
              {chronological.map((m) => {
                const tiffPct = Math.max(8, Math.round((Number(m.totalTiffins || 0) / maxTiffins) * 100));
                const revVal = Math.max(Number(m.liveTiffinValue || 0), Number(m.totalBilledRevenue || 0));
                const revPct = Math.max(8, Math.round((revVal / maxRev) * 100));
                const isSelected = m.monthKey === selectedMonth;
                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    onClick={() => setSelectedMonth(m.monthKey)}
                    className={cn(
                      "flex flex-col items-center gap-1.5 p-2.5 rounded-xl border transition-all cursor-pointer",
                      isSelected
                        ? "border-amber-500 bg-amber-50/40"
                        : "border-stone-200/80 hover:border-stone-300 bg-stone-50/30"
                    )}
                  >
                    <div className="flex items-end justify-center gap-1.5 h-24 w-full px-2">
                      <div className="flex-1 bg-stone-100 rounded-md h-full flex items-end overflow-hidden">
                        <div
                          className="w-full bg-[#181C24] rounded-t-md transition-all duration-300"
                          style={{ height: `${tiffPct}%` }}
                          title={`${m.totalTiffins} tiffins`}
                        />
                      </div>
                      <div className="flex-1 bg-stone-100 rounded-md h-full flex items-end overflow-hidden">
                        <div
                          className="w-full bg-amber-500 rounded-t-md transition-all duration-300"
                          style={{ height: `${revPct}%` }}
                          title={formatCurrency(revVal)}
                        />
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-[11px] font-extrabold text-stone-900 truncate">
                        {m.monthLabel}
                      </div>
                      <div className="text-[10px] text-stone-500 font-semibold tabular-nums">
                        {m.totalTiffins} tiffins • {formatCurrency(revVal)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Clickable Monthly Statement Cards -> Downloads Full-Month Excel */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-thuso-600" />
              <span>Monthly Excel Statements</span>
            </h2>
            <p className="text-xs text-stone-500">
              Click any month below to immediately download its complete `.xlsx` Excel statement (Summary, Customer Tiffins, Daily Deliveries, Invoices &amp; Catering, Payments).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {monthsOverview.map((m) => {
            const isSelected = m.monthKey === selectedMonth;
            const isCurr = m.monthKey === currentMonthKey;
            const isDownloading = downloadingMonth === m.monthKey;

            return (
              <button
                key={m.monthKey}
                type="button"
                onClick={() => handleDownloadMonthExcel(m.monthKey)}
                disabled={isDownloading}
                className={cn(
                  "text-left p-4 rounded-2xl border-2 transition-all hover:shadow-md cursor-pointer group",
                  isSelected
                    ? "border-thuso-600 bg-thuso-50/60"
                    : "border-stone-200 bg-stone-50/40 hover:border-thuso-500/60 hover:bg-white"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-stone-900">
                      {m.monthLabel}
                    </span>
                    {isCurr && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">
                        Live
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-thuso-600 text-white text-[11px] font-bold group-hover:bg-thuso-700">
                    <Download className="w-3 h-3" />
                    <span>{isDownloading ? "..." : "Excel"}</span>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 mt-3 pt-2.5 border-t border-stone-200/70 text-[11px]">
                  <div>
                    <div className="text-stone-400 font-medium">Tiffins</div>
                    <div className="font-extrabold text-stone-900">{m.totalTiffins}</div>
                  </div>
                  <div>
                    <div className="text-stone-400 font-medium">Tiffin Value</div>
                    <div className="font-extrabold text-thuso-700">
                      {formatCurrency(m.liveTiffinValue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-stone-400 font-medium">Billed</div>
                    <div className="font-extrabold text-stone-900">
                      {formatCurrency(m.totalBilledRevenue)}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Month Live Breakdown Tabs */}
      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="px-4 sm:px-6 py-3.5 border-b border-stone-200 bg-stone-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                {
                  id: "customers",
                  label: `Customer Consumption (${(report?.customerBreakdown || []).length})`,
                },
                {
                  id: "daily",
                  label: `Date-Wise Deliveries (${(report?.dailyBreakdown || []).length})`,
                },
                {
                  id: "invoices",
                  label: `Invoices & Catering (${(report?.invoicesList || []).length})`,
                },
                {
                  id: "payments",
                  label: `Payments (${(report?.paymentsList || []).length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "px-3 py-1.5 rounded-xl font-bold transition-colors border",
                  activeTab === tab.id
                    ? "bg-thuso-600 text-white border-thuso-600"
                    : "bg-white text-stone-600 border-stone-200 hover:bg-stone-100"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-[11px] font-semibold text-stone-500">
            Showing {report?.monthLabel || selectedMonth}
          </span>
        </div>

        {loading && !report ? (
          <div className="py-16 text-center text-xs text-stone-400">
            Loading monthly business report...
          </div>
        ) : activeTab === "customers" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4 text-center">Lunch</th>
                  <th className="py-3 px-4 text-center">Dinner</th>
                  <th className="py-3 px-4 text-center">Extra</th>
                  <th className="py-3 px-4 text-center">Total Tiffins</th>
                  <th className="py-3 px-4 text-right">Live Delivery Value</th>
                  <th className="py-3 px-4 text-right">Invoiced</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Balance Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(report?.customerBreakdown || []).length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-stone-400">
                      No tiffin or billing activity recorded for {report?.monthLabel}.
                    </td>
                  </tr>
                ) : (
                  (report?.customerBreakdown || []).map((c: any) => (
                    <tr key={c.customerId} className="hover:bg-stone-50/70">
                      <td className="py-3 px-4">
                        <Link
                          href={`/admin/customers/${c.customerId}`}
                          className="font-bold text-stone-900 hover:text-thuso-600"
                        >
                          {c.name}
                        </Link>
                        <div className="text-[10px] text-stone-400">
                          {c.customerNumber} • {c.phone}
                          {c.isCatering && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold">
                              Catering
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-center font-semibold">{c.lunchTiffins}</td>
                      <td className="py-3 px-4 text-center font-semibold">{c.dinnerTiffins}</td>
                      <td className="py-3 px-4 text-center font-semibold text-purple-700">
                        {c.extraTiffins}
                      </td>
                      <td className="py-3 px-4 text-center font-black text-thuso-700">
                        {c.totalTiffins}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-stone-800">
                        {formatCurrency(c.estimatedTiffinAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold">
                        {formatCurrency(c.invoicedAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 font-semibold">
                        {formatCurrency(c.paidAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-rose-600">
                        {formatCurrency(c.balanceDue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : activeTab === "daily" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-center">Lunch</th>
                  <th className="py-3 px-4 text-center">Dinner</th>
                  <th className="py-3 px-4 text-center">Extra Included</th>
                  <th className="py-3 px-4 text-center">Total Tiffins</th>
                  <th className="py-3 px-4 text-center">Skipped / No</th>
                  <th className="py-3 px-4 text-right">Daily Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(report?.dailyBreakdown || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-stone-400">
                      No daily delivery records in {report?.monthLabel}.
                    </td>
                  </tr>
                ) : (
                  (report?.dailyBreakdown || []).map((d: any) => (
                    <tr key={d.date} className="hover:bg-stone-50/70">
                      <td className="py-3 px-4 font-bold text-stone-900">
                        {formatDate(d.date)}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold">{d.lunchTiffins}</td>
                      <td className="py-3 px-4 text-center font-semibold">{d.dinnerTiffins}</td>
                      <td className="py-3 px-4 text-center font-semibold text-purple-700">
                        {d.extraTiffins}
                      </td>
                      <td className="py-3 px-4 text-center font-black text-emerald-700">
                        {d.totalTiffins}
                      </td>
                      <td className="py-3 px-4 text-center text-stone-500">{d.skippedCount}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-stone-900">
                        {formatCurrency(d.dailyRevenue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : activeTab === "invoices" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items / Period</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4 text-right">Paid</th>
                  <th className="py-3 px-4 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(report?.invoicesList || []).length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-stone-400">
                      No invoices generated for {report?.monthLabel}.
                    </td>
                  </tr>
                ) : (
                  (report?.invoicesList || []).map((inv: any) => (
                    <tr key={inv.id} className="hover:bg-stone-50/70">
                      <td className="py-3 px-4 font-mono font-bold">
                        <Link href={`/admin/invoices/${inv.id}`} className="text-thuso-700 hover:underline">
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={cn(
                            "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase",
                            inv.type === "Catering"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-100 text-emerald-800"
                          )}
                        >
                          {inv.type}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-bold text-stone-900">
                        {inv.customerName}
                        <div className="text-[10px] text-stone-400 font-normal">{inv.phone}</div>
                      </td>
                      <td className="py-3 px-4 text-stone-600 max-w-xs truncate">
                        {inv.itemsSummary || `${inv.periodStart} to ${inv.periodEnd}`}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        {formatCurrency(inv.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700">
                        {formatCurrency(inv.paidAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-rose-600">
                        {formatCurrency(inv.balanceDue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Receipt #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(report?.paymentsList || []).length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-stone-400">
                      No payments recorded in {report?.monthLabel}.
                    </td>
                  </tr>
                ) : (
                  (report?.paymentsList || []).map((p: any) => (
                    <tr key={p.id} className="hover:bg-stone-50/70">
                      <td className="py-3 px-4 font-semibold">{formatDate(p.paymentDate)}</td>
                      <td className="py-3 px-4 font-mono font-bold text-stone-800">
                        {p.receiptNumber}
                      </td>
                      <td className="py-3 px-4 font-bold text-stone-900">
                        {p.customerName}
                        <div className="text-[10px] text-stone-400 font-normal">{p.phone}</div>
                      </td>
                      <td className="py-3 px-4 uppercase font-semibold text-stone-600">
                        {p.method}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-extrabold text-emerald-700">
                        {formatCurrency(p.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
