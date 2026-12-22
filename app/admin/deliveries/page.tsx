"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Truck,
  Calendar as CalendarIcon,
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Sun,
  Moon,
  CalendarRange,
  AlertCircle,
  ClipboardList,
} from "lucide-react";
import {
  formatDate,
  formatCurrency,
  getDeliveryStatusDetails,
  getTodayDateIST,
  formatShortDateIST,
  cn,
} from "@/lib/utils";

export default function DeliveriesPage() {
  const todayDate = getTodayDateIST();
  const monthStartDate = `${todayDate.slice(0, 7)}-01`;

  const [dateMode, setDateMode] = useState<"date" | "range">("date");
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [fromDate, setFromDate] = useState<string>(monthStartDate);
  const [toDate, setToDate] = useState<string>(todayDate);

  const [filterMeal, setFilterMeal] = useState<"all" | "lunch" | "dinner">("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [search, setSearch] = useState<string>("");

  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qDate = sp.get("date");
      const qMeal = sp.get("meal");
      if (qDate) {
        setDateMode("date");
        setSelectedDate(qDate);
      }
      if (qMeal === "lunch" || qMeal === "dinner" || qMeal === "all") {
        setFilterMeal(qMeal);
      }
    }
  }, []);

  const fetchDeliveries = async () => {
    setLoading(true);
    setError(null);
    try {
      const query =
        dateMode === "date"
          ? `mode=date&date=${encodeURIComponent(selectedDate)}&meal=${filterMeal}`
          : `mode=range&from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}&meal=${filterMeal}`;

      const res = await fetch(`/api/deliveries?${query}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setLogs(Array.isArray(data.logs) ? data.logs : []);
      } else {
        setError(data.error || "Failed to load delivery logs");
        setLogs([]);
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "An error occurred loading deliveries");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (dateMode === "range" && fromDate > toDate) {
      setError("From Date cannot be later than To Date.");
      return;
    }
    fetchDeliveries();
  }, [dateMode, selectedDate, fromDate, toDate, filterMeal]);

  const handleDateShift = (days: number) => {
    const cur = new Date(`${selectedDate}T00:00:00Z`);
    cur.setUTCDate(cur.getUTCDate() + days);
    setSelectedDate(cur.toISOString().slice(0, 10));
  };

  // Client-side search & status filtering
  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((row) => {
      const matchesStatus =
        filterStatus === "all"
          ? true
          : filterStatus === "billable"
          ? row.status === "delivered" || row.status === "ordered" || row.status === "extra"
          : row.status === filterStatus;

      if (!matchesStatus) return false;
      if (!q) return true;

      const name = (row.customer?.name || "").toLowerCase();
      const phone = (row.customer?.phone || "").toLowerCase();
      const custNum = (row.customer?.customer_number || "").toLowerCase();
      const notes = (row.notes || "").toLowerCase();
      return name.includes(q) || phone.includes(q) || custNum.includes(q) || notes.includes(q);
    });
  }, [logs, filterStatus, search]);

  // Summary metrics
  const summary = useMemo(() => {
    let deliveredCount = 0;
    let totalTiffins = 0;
    let totalBillableValue = 0;

    for (const r of filteredLogs) {
      const isBillable = r.status === "delivered" || r.status === "ordered" || r.status === "extra";
      if (isBillable) {
        deliveredCount += 1;
        const qty = Number(r.quantity) || 1;
        const price = Number(r.price) || 0;
        totalTiffins += qty;
        totalBillableValue += qty * price;
      }
    }

    return {
      totalRows: filteredLogs.length,
      deliveredCount,
      totalTiffins,
      totalBillableValue,
    };
  }, [filteredLogs]);

  // Group logs by delivery_date for clean date-wise presentation
  const groupedByDate = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const row of filteredLogs) {
      const d = row.delivery_date || todayDate;
      if (!map.has(d)) map.set(d, []);
      map.get(d)!.push(row);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredLogs, todayDate]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Delivery History Logs</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            View lunch and dinner tiffin deliveries date-wise across a specific day or custom date range.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href={`/admin/daily-register?date=${selectedDate}&meal=${filterMeal === "dinner" ? "dinner" : "lunch"}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold transition-colors shadow-2xs"
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>Edit in Daily Register</span>
          </Link>

          <button
            type="button"
            onClick={fetchDeliveries}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors"
          >
            <RefreshCw className={cn("w-3.5 h-3.5 text-stone-500", loading && "animate-spin")} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Date-Wise Selection Bar */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Date Mode Switcher */}
          <div className="flex items-center p-1 rounded-xl bg-stone-100 border border-stone-200 self-start">
            <button
              type="button"
              onClick={() => setDateMode("date")}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all",
                dateMode === "date"
                  ? "bg-white text-thuso-700 shadow-xs"
                  : "text-stone-600 hover:text-stone-900"
              )}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Single Date</span>
            </button>
            <button
              type="button"
              onClick={() => setDateMode("range")}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all",
                dateMode === "range"
                  ? "bg-white text-thuso-700 shadow-xs"
                  : "text-stone-600 hover:text-stone-900"
              )}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Date Range (From – To)</span>
            </button>
          </div>

          {/* Date Controls based on mode */}
          {dateMode === "date" ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDateShift(-1)}
                className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
                title="Previous Day"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50">
                <CalendarIcon className="w-4 h-4 text-thuso-600" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent text-xs sm:text-sm font-bold text-stone-800 outline-none cursor-pointer"
                />
              </div>

              <button
                type="button"
                onClick={() => handleDateShift(1)}
                className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
                title="Next Day"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSelectedDate(todayDate)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border",
                  selectedDate === todayDate
                    ? "bg-thuso-600 text-white border-thuso-600"
                    : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                )}
              >
                Today ({formatShortDateIST(todayDate)})
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">From:</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-800 outline-none focus:border-thuso-600"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">To:</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-800 outline-none focus:border-thuso-600"
                />
              </div>
            </div>
          )}
        </div>

        {/* Search & Filters */}
        <div className="pt-3 border-t border-stone-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by customer name, phone, THU ID, or notes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filterMeal}
              onChange={(e) => setFilterMeal(e.target.value as "all" | "lunch" | "dinner")}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 cursor-pointer"
            >
              <option value="all">All Meals (Lunch &amp; Dinner)</option>
              <option value="lunch">Lunch Only</option>
              <option value="dinner">Dinner Only</option>
            </select>

            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 cursor-pointer"
            >
              <option value="all">All Delivery Statuses</option>
              <option value="billable">Delivered / Ordered / Extra</option>
              <option value="delivered">Delivered Only</option>
              <option value="ordered">Ordered (Yes) Only</option>
              <option value="extra">Extra Only</option>
              <option value="pending">Pending Only</option>
              <option value="no_meal">No Meal (Opted Out)</option>
              <option value="cancelled">Cancelled Only</option>
              <option value="not_taken">Not Taken</option>
            </select>
          </div>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Showing Entries
          </div>
          <div className="text-xl font-extrabold text-stone-900 mt-1">{summary.totalRows}</div>
        </div>

        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Active / Delivered
          </div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1">{summary.deliveredCount}</div>
        </div>

        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Total Tiffins Qty
          </div>
          <div className="text-xl font-extrabold text-thuso-700 mt-1">{summary.totalTiffins}</div>
        </div>

        <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 shadow-2xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
            Billable Value
          </div>
          <div className="text-xl font-extrabold text-stone-900 mt-1">
            {formatCurrency(summary.totalBillableValue)}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Date-Wise Delivery Table */}
      {loading ? (
        <div className="bg-white border border-stone-200/90 rounded-2xl p-12 text-center text-xs text-stone-400">
          Loading delivery logs...
        </div>
      ) : groupedByDate.length === 0 ? (
        <div className="bg-white border border-stone-200/90 rounded-2xl p-12 text-center space-y-2">
          <Truck className="w-8 h-8 text-stone-300 mx-auto" />
          <div className="text-sm font-bold text-stone-700">No delivery records found</div>
          <p className="text-xs text-stone-400">
            {dateMode === "range"
              ? "Try expanding your From–To date range or changing status/meal filters."
              : "No entries match your filters for this date."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([dateStr, dateRows]) => {
            const dateBillableCount = dateRows.filter(
              (r) => r.status === "delivered" || r.status === "ordered" || r.status === "extra"
            ).length;
            const dateTotalAmount = dateRows.reduce((sum, r) => {
              const billable = r.status === "delivered" || r.status === "ordered" || r.status === "extra";
              return billable ? sum + (Number(r.quantity) || 1) * (Number(r.price) || 0) : sum;
            }, 0);

            return (
              <div
                key={dateStr}
                className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs"
              >
                {/* Date Group Header */}
                <div className="px-4 py-3 bg-stone-50 border-b border-stone-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarIcon className="w-4 h-4 text-thuso-600" />
                    <span className="text-xs sm:text-sm font-extrabold text-stone-900">
                      {formatDate(dateStr)}
                    </span>
                    {dateStr === todayDate && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 uppercase">
                        Today
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold text-stone-600">
                    <span>{dateRows.length} entries</span>
                    <span>•</span>
                    <span className="text-emerald-700">{dateBillableCount} active/delivered</span>
                    <span>•</span>
                    <span className="font-mono font-bold text-stone-900">
                      {formatCurrency(dateTotalAmount)}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-stone-50/60 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Customer</th>
                        <th className="py-2.5 px-4">Meal Type</th>
                        <th className="py-2.5 px-4">Status</th>
                        <th className="py-2.5 px-4">Qty &amp; Price</th>
                        <th className="py-2.5 px-4">Special Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {dateRows.map((row: any) => {
                        const status = getDeliveryStatusDetails(row.status);
                        return (
                          <tr key={row.id} className="hover:bg-stone-50/60">
                            <td className="py-3 px-4 font-medium text-stone-600 whitespace-nowrap">
                              {formatDate(row.delivery_date)}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-stone-900 flex flex-wrap items-center gap-1.5">
                                <span>{row.customer?.name}</span>
                                {row.customer?.customer_type === "corporate" && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
                                    Corporate
                                  </span>
                                )}
                                <span className="text-[10px] font-mono text-stone-400 font-normal">
                                  ({row.customer?.customer_number})
                                </span>
                              </div>
                              <div className="text-[11px] text-stone-400">{row.customer?.phone}</div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold uppercase",
                                  row.meal_type === "lunch"
                                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                                    : "bg-blue-50 text-blue-800 border border-blue-200"
                                )}
                              >
                                {row.meal_type === "lunch" ? (
                                  <Sun className="w-3 h-3 text-amber-500" />
                                ) : (
                                  <Moon className="w-3 h-3 text-blue-500" />
                                )}
                                <span>{row.meal_type}</span>
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={cn(
                                  "px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border whitespace-nowrap",
                                  status.color
                                )}
                              >
                                {status.label}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-bold text-stone-900 whitespace-nowrap">
                              {row.quantity} × {formatCurrency(row.price)}
                            </td>
                            <td className="py-3 px-4 text-stone-500">
                              {row.notes || "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
