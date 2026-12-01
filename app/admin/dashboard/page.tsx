"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Users,
  ArrowUpRight,
  ClipboardList,
  UserPlus,
  Receipt,
  CreditCard,
  Truck,
  TrendingUp,
  ChevronRight,
  Plus,
} from "lucide-react";
import { formatCurrency, formatDate, getTodayDateIST } from "@/lib/utils";

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const todayStr = getTodayDateIST();
  const currentMonthShort = useMemo(() => {
    const d = new Date(`${todayStr}T00:00:00+05:30`);
    return new Intl.DateTimeFormat("en-IN", {
      month: "short",
      timeZone: "Asia/Kolkata",
    }).format(d);
  }, [todayStr]);

  const fetchStats = () => {
    fetch("/api/dashboard/stats", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setStats(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchStats();
    const handleFocus = () => fetchStats();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  if (loading && !stats) {
    return (
      <div className="py-20 text-center text-xs text-stone-400">
        Loading operations metrics...
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="py-20 text-center text-xs text-stone-400">
        Unable to load dashboard metrics. Please refresh.
      </div>
    );
  }

  const lunchTotal = stats.lunchDelivered + stats.lunchPending;
  const lunchProgress = lunchTotal > 0 ? Math.round((stats.lunchDelivered / lunchTotal) * 100) : 0;

  const dinnerTotal = stats.dinnerDelivered + stats.dinnerPending;
  const dinnerProgress = dinnerTotal > 0 ? Math.round((stats.dinnerDelivered / dinnerTotal) * 100) : 0;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Title & Primary CTAs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="space-y-0.5">
          <div className="flex items-baseline justify-between sm:justify-start sm:gap-3">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Operations Dashboard
            </h1>
            <span className="md:hidden text-[11px] font-medium text-slate-500">
              v1.0 • Pune Center
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Real-time meal preparation, delivery registers, and business financial metrics.
          </p>
        </div>

        {/* 2-Column Mobile CTA Grid matching Stitch UI; inline on Desktop */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          <Link
            href="/admin/daily-register"
            className="flex items-center justify-center gap-1.5 px-3 sm:px-4 py-2.5 sm:py-2 rounded-xl bg-[#d97706] hover:bg-[#b45309] text-white text-xs sm:text-sm font-semibold shadow-xs shadow-amber-600/20 active:scale-[0.98] transition-all"
          >
            <ClipboardList className="w-4 h-4 shrink-0" />
            <span className="truncate">Open Daily Register</span>
          </Link>
          <Link
            href="/admin/customers/new"
            className="flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2.5 sm:py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold shadow-xs active:scale-[0.98] transition-all"
          >
            <UserPlus className="w-4 h-4 text-slate-500 shrink-0" />
            <span className="truncate">Add Customer</span>
          </Link>
        </div>
      </div>

      {/* Executive KPI Metric Cards (2x2 on Mobile, 4-col on Desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Active Subscribers */}
        <article className="bg-white rounded-xl sm:rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
                Active Subscribers
              </span>
              <div className="w-6 h-6 sm:w-9 sm:h-9 rounded-md sm:rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1 sm:gap-2 flex-wrap">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-none">
                {stats.activeCustomers}
              </span>
              <span className="text-[10px] sm:text-xs text-slate-500 font-medium">
                active ({stats.totalCustomers ?? stats.activeCustomers} total)
              </span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center text-[10px] sm:text-xs text-amber-700 font-medium truncate">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5 shrink-0" />
            <span className="truncate">
              +{stats.newCustomersThisMonth} joined in {currentMonthShort}
            </span>
          </div>
        </article>

        {/* KPI 2: Today's Lunch */}
        <article className="bg-white rounded-xl sm:rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
                Today&apos;s Lunch
              </span>
              <Link
                href="/admin/daily-register?meal=lunch"
                title="Mark Lunch Register"
                className="w-6 h-6 sm:w-9 sm:h-9 rounded-md sm:rounded-xl bg-amber-50 text-amber-600 hover:bg-amber-100 flex items-center justify-center transition-colors shrink-0"
              >
                <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1 sm:gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-none">
                {stats.lunchDelivered}
              </span>
              <span className="text-[10px] sm:text-xs text-slate-500 font-medium">
                / {lunchTotal} deliv.
              </span>
            </div>
            <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2.5 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${lunchProgress}%` }}
              />
            </div>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] sm:text-[11px]">
            <span className="text-emerald-700 font-bold">{lunchProgress}% done</span>
            <span className="text-slate-400">{stats.lunchPending} pend.</span>
          </div>
        </article>

        {/* KPI 3: Today's Dinner */}
        <article className="bg-white rounded-xl sm:rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
                Today&apos;s Dinner
              </span>
              <Link
                href="/admin/daily-register?meal=dinner"
                title="Mark Dinner Register"
                className="w-6 h-6 sm:w-9 sm:h-9 rounded-md sm:rounded-xl bg-sky-50 text-sky-600 hover:bg-sky-100 flex items-center justify-center transition-colors shrink-0"
              >
                <Truck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </Link>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1 sm:gap-2">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-none">
                {stats.dinnerDelivered}
              </span>
              <span className="text-[10px] sm:text-xs text-slate-500 font-medium">
                / {dinnerTotal} deliv.
              </span>
            </div>
            <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2.5 overflow-hidden">
              <div
                className="bg-blue-600 h-full rounded-full transition-all duration-500"
                style={{ width: `${dinnerProgress}%` }}
              />
            </div>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] sm:text-[11px]">
            <span className="text-slate-500 font-semibold">{dinnerProgress}% done</span>
            <span className="text-slate-400">{stats.dinnerPending} sched.</span>
          </div>
        </article>

        {/* KPI 4: Financial Metric */}
        <article className="bg-white rounded-xl sm:rounded-2xl p-3.5 sm:p-5 border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400 uppercase">
                {currentMonthShort} Collected
              </span>
              <div className="w-6 h-6 sm:w-9 sm:h-9 rounded-md sm:rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs shrink-0">
                ₹
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1">
              <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-none">
                {formatCurrency(stats.collectedPayments)}
              </span>
            </div>
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] sm:text-xs text-slate-600 font-medium truncate">
            <span>Pending Dues:</span>
            <span className="font-bold text-rose-600">{formatCurrency(stats.pendingDues)}</span>
          </div>
        </article>
      </div>

      {/* Secondary Details Grid (Quick Operational Links first on mobile like Stitch UI, side-by-side on lg+) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Quick Operational Links */}
        <section className="lg:order-2 bg-white rounded-xl sm:rounded-2xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-3.5 sm:p-5 sm:pb-3 border-b border-slate-100">
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                Quick Operational Links
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Direct shortcuts to high-frequency actions
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              <Link
                href="/admin/daily-register"
                className="flex items-center justify-between px-3.5 sm:px-5 py-3 hover:bg-slate-50 active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <ClipboardList className="w-4 h-4" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-800">
                    Mark Today&apos;s Meals
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>

              <Link
                href="/admin/customers/new"
                className="flex items-center justify-between px-3.5 sm:px-5 py-3 hover:bg-slate-50 active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <UserPlus className="w-4 h-4" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-800">
                    Register New Customer
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>

              <Link
                href="/admin/invoices"
                className="flex items-center justify-between px-3.5 sm:px-5 py-3 hover:bg-slate-50 active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Receipt className="w-4 h-4" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-800">
                    View &amp; Issue Invoices
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>

              <Link
                href="/admin/reports"
                className="flex items-center justify-between px-3.5 sm:px-5 py-3 hover:bg-slate-50 active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                  <span className="text-xs sm:text-sm font-semibold text-slate-800">
                    Export Business Reports
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>
            </div>
          </div>

          <div className="hidden lg:flex px-5 py-3.5 border-t border-slate-100 items-center justify-between text-xs text-slate-500">
            <span>Thuso System Status:</span>
            <span className="font-semibold text-emerald-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              All Systems Operational
            </span>
          </div>
        </section>

        {/* Recent Payments Received Feed */}
        <section className="lg:order-1 lg:col-span-2 bg-white rounded-xl sm:rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-3.5 sm:p-5 flex items-center justify-between border-b border-slate-100">
            <div>
              <h2 className="text-xs sm:text-sm font-bold text-slate-900 uppercase tracking-wider">
                Recent Payments Received
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500">
                Verified customer payments with references
              </p>
            </div>
            <Link
              href="/admin/payments"
              className="text-xs font-bold text-amber-600 hover:text-amber-700 flex items-center gap-0.5 shrink-0"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {stats.recentPayments.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No payments recorded yet.</p>
            ) : (
              stats.recentPayments.map((p: any) => (
                <div
                  key={p.id}
                  className="px-3.5 sm:px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 truncate leading-tight">
                        {p.customer?.name || "Customer"}
                      </div>
                      <div className="text-[10px] sm:text-[11px] text-slate-400 font-mono truncate mt-0.5">
                        {p.receipt_number} •{" "}
                        <span className="text-slate-600 font-medium">
                          {p.payment_method.toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs sm:text-sm font-extrabold text-emerald-600 leading-tight">
                      +{formatCurrency(p.amount)}
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      {formatDate(p.payment_date)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Mobile System Status Footer Pill matching Stitch UI */}
      <div className="lg:hidden pt-1 pb-2 flex items-center justify-center gap-2 text-xs text-slate-500">
        <span className="text-[11px]">Thuso System Status:</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 text-[11px] bg-emerald-50 border border-emerald-200/60 px-2.5 py-0.5 rounded-full">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          All Systems Operational
        </span>
      </div>
    </div>
  );
}
