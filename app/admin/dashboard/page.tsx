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
  X,
  Search,
  Phone,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Clock,
} from "lucide-react";
import { formatCurrency, formatDate, formatShortDateIST, getTodayDateIST, cn } from "@/lib/utils";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { KpiGridSkeleton, TableRowsSkeleton } from "@/components/ui/Skeleton";

export default function AdminDashboardPage() {
  const { toast } = useFeedback();
  const [stats, setStats] = useState<any>(null);
  const [dailyTrend, setDailyTrend] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Pending Payments Modal State
  const [pendingModalOpen, setPendingModalOpen] = useState(false);
  const [pendingSearch, setPendingSearch] = useState("");
  const [pendingMonthFilter, setPendingMonthFilter] = useState<"all" | "current" | "earlier">("all");
  const [activePayRowId, setActivePayRowId] = useState<string | null>(null);
  const [payMode, setPayMode] = useState<"paid" | "partially_paid">("paid");
  const [payAmount, setPayAmount] = useState<string>("");
  const [payMethod, setPayMethod] = useState<"upi" | "cash" | "bank_transfer">("upi");
  const [payNotes, setPayNotes] = useState<string>("");
  const [updatingInvoiceId, setUpdatingInvoiceId] = useState<string | null>(null);

  const showToast = (type: "success" | "error", message: string) => {
    toast(message, type);
  };

  const todayStr = getTodayDateIST();
  const currentMonthKey = todayStr.slice(0, 7);
  const currentMonthShort = useMemo(() => {
    const d = new Date(`${todayStr}T00:00:00+05:30`);
    return new Intl.DateTimeFormat("en-IN", {
      month: "short",
      timeZone: "Asia/Kolkata",
    }).format(d);
  }, [todayStr]);

  const fetchStats = () => {
    Promise.all([
      fetch("/api/dashboard/stats", { cache: "no-store" }).then((res) =>
        res.ok ? res.json() : null
      ),
      fetch(`/api/reports?month=${currentMonthKey}`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([statsData, reportData]) => {
        if (statsData && !statsData.error) {
          setStats(statsData);
        } else {
          setStats(null);
        }
        if (reportData?.dailyBreakdown && Array.isArray(reportData.dailyBreakdown)) {
          const sorted = [...reportData.dailyBreakdown]
            .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)))
            .slice(-7);
          setDailyTrend(sorted);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchStats();
    const handleFocus = () => fetchStats();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, []);

  useEffect(() => {
    if (!pendingModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPendingModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pendingModalOpen]);

  const pendingInvoices: any[] = stats?.pendingInvoices || [];
  const totalPendingDues =
    stats?.totalPendingDues !== undefined ? Number(stats.totalPendingDues) : Number(stats?.pendingDues || 0);
  const pendingCount = stats?.pendingPaymentsCount ?? pendingInvoices.length;

  const filteredPendingInvoices = useMemo(() => {
    const q = pendingSearch.trim().toLowerCase();
    return pendingInvoices.filter((inv) => {
      if (pendingMonthFilter === "current" && inv.billing_month !== currentMonthKey) return false;
      if (pendingMonthFilter === "earlier" && inv.billing_month === currentMonthKey) return false;
      if (!q) return true;
      return (
        String(inv.customer?.name || "").toLowerCase().includes(q) ||
        String(inv.customer?.phone || "").toLowerCase().includes(q) ||
        String(inv.invoice_number || "").toLowerCase().includes(q) ||
        String(inv.billing_month || "").toLowerCase().includes(q)
      );
    });
  }, [pendingInvoices, pendingSearch, pendingMonthFilter, currentMonthKey]);

  const openMarkPaidPanel = (inv: any, mode: "paid" | "partially_paid" = "paid") => {
    setActivePayRowId(inv.id);
    setPayMode(mode);
    setPayAmount(String(inv.balance_due || 0));
    setPayMethod("upi");
    setPayNotes("");
  };

  const handleApplyStatusChange = async (
    inv: any,
    nextStatus: "paid" | "partially_paid" | "issued" | "overdue" | "cancelled",
    opts?: { amount?: number; method?: string; notes?: string }
  ) => {
    setUpdatingInvoiceId(inv.id);
    try {
      const res = await fetch(`/api/invoices/${inv.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          amount: opts?.amount,
          paymentMethod: opts?.method || payMethod,
          notes: opts?.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update payment status");
      }

      setActivePayRowId(null);
      await fetchStats();
      showToast(
        "success",
        nextStatus === "paid"
          ? `${inv.invoice_number} (${inv.customer?.name || "Customer"}) marked Paid!`
          : nextStatus === "partially_paid"
            ? `Partial payment recorded for ${inv.invoice_number}`
            : `${inv.invoice_number} status updated to ${nextStatus.replace("_", " ")}`
      );
    } catch (err: any) {
      showToast("error", err.message || "Could not update payment status");
    } finally {
      setUpdatingInvoiceId(null);
    }
  };

  if (loading && !stats) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <div className="h-7 w-56 rounded-lg bg-stone-200 animate-pulse" />
          <div className="h-4 w-72 rounded-md bg-stone-200/70 animate-pulse" />
        </div>
        <KpiGridSkeleton count={4} />
        <div className="bg-white border border-stone-200 rounded-2xl p-5">
          <TableRowsSkeleton rows={5} cols={4} />
        </div>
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

  // Derived real data lists for the V26 CRM Operations Pipeline Board
  const issuedOrOverdueBills = pendingInvoices.filter(
    (inv) => inv.status === "issued" || inv.status === "overdue"
  );
  const partialBills = pendingInvoices.filter((inv) => inv.status === "partially_paid");
  const issuedTotal = issuedOrOverdueBills.reduce(
    (sum, inv) => sum + Number(inv.balance_due || 0),
    0
  );
  const partialTotal = partialBills.reduce(
    (sum, inv) => sum + Number(inv.balance_due || 0),
    0
  );
  const recentPaymentsTotal = (stats.recentPayments || []).reduce(
    (sum: number, p: any) => sum + Number(p.amount || 0),
    0
  );

  // Micro SVG chart series derived strictly from real dailyTrend data
  const trendRevenues = dailyTrend.map((d) => Number(d.dailyRevenue || 0));
  const trendTotals = dailyTrend.map((d) => Number(d.totalTiffins || 0));
  const trendDinners = dailyTrend.map((d) => Number(d.dinnerTiffins || 0));

  const buildSparklinePoints = (vals: number[], w = 78, h = 30) => {
    const safe = vals.length >= 2 ? vals : [0, 1, 2, 1.5, 3, 2.5, 4];
    const max = Math.max(1, ...safe);
    const min = Math.min(0, ...safe);
    const span = Math.max(1, max - min);
    return safe
      .map((v, i) => {
        const x = (i / (safe.length - 1)) * w;
        const y = h - 3 - ((v - min) / span) * (h - 6);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  };

  const getInitials = (name?: string) => {
    const clean = String(name || "C").trim();
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  };

  const lunchRingRadius = 20;
  const lunchRingCirc = 2 * Math.PI * lunchRingRadius;
  const lunchRingOffset = lunchRingCirc - (Math.min(100, Math.max(0, lunchProgress)) / 100) * lunchRingCirc;

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* V26-inspired Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-700/80">
            Operations
          </div>
          <div className="flex items-baseline justify-between sm:justify-start sm:gap-3">
            <h1 className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-stone-950 leading-tight">
              Operations Pipeline
            </h1>
            <span className="md:hidden text-[11px] font-medium text-stone-500">
              {currentMonthShort}
            </span>
          </div>
          <p className="text-xs sm:text-[13px] text-stone-500">
            Track daily meal queues, pending bills, and collected payments in real time.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
          <Link
            href="/admin/daily-register"
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200/80 bg-white hover:bg-stone-50 text-stone-800 text-xs font-bold shadow-2xs active:scale-[0.98] transition-all"
          >
            <ClipboardList className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="truncate">Daily Register</span>
          </Link>
          <Link
            href="/admin/customers/new"
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm shadow-amber-600/25 active:scale-[0.98] transition-all"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">New Customer</span>
          </Link>
        </div>
      </div>

      {/* First-Time Provider Onboarding Guide (Lifecycle Personalization: Video 1 Tip #1) */}
      {(stats.totalCustomers ?? stats.activeCustomers ?? 0) === 0 && (
        <section className="rounded-2xl bg-gradient-to-br from-amber-50/90 via-white to-stone-50 p-5 sm:p-6 border border-amber-200/60 card-elevated space-y-4">
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-bold text-stone-900">
              Welcome! Get started in 3 quick steps
            </h2>
            <p className="text-xs text-stone-500">
              Set up your menu and first customer so daily orders and billing run automatically.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Link
              href="/admin/menu"
              className="group p-3.5 rounded-xl bg-white hover:bg-amber-50/60 border border-stone-200/60 transition-all flex items-start justify-between gap-2"
            >
              <div>
                <div className="text-[11px] font-semibold text-amber-700">Step 1</div>
                <div className="text-sm font-bold text-stone-900 mt-0.5">Set Universal Menu</div>
                <p className="text-[11px] text-stone-500 mt-0.5">Add Breakfast, Lunch, Refreshment &amp; Dinner rates.</p>
              </div>
              <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-amber-600 shrink-0 mt-1" />
            </Link>
            <Link
              href="/admin/customers/new"
              className="group p-3.5 rounded-xl bg-white hover:bg-amber-50/60 border border-stone-200/60 transition-all flex items-start justify-between gap-2"
            >
              <div>
                <div className="text-[11px] font-semibold text-amber-700">Step 2</div>
                <div className="text-sm font-bold text-stone-900 mt-0.5">Add First Customer</div>
                <p className="text-[11px] text-stone-500 mt-0.5">Individual subscriber or corporate company with billing cycle.</p>
              </div>
              <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-amber-600 shrink-0 mt-1" />
            </Link>
            <Link
              href="/admin/daily-register"
              className="group p-3.5 rounded-xl bg-white hover:bg-amber-50/60 border border-stone-200/60 transition-all flex items-start justify-between gap-2"
            >
              <div>
                <div className="text-[11px] font-semibold text-amber-700">Step 3</div>
                <div className="text-sm font-bold text-stone-900 mt-0.5">Mark Daily Orders</div>
                <p className="text-[11px] text-stone-500 mt-0.5">Tap YES/NO in seconds and generate accurate bills.</p>
              </div>
              <ChevronRight className="w-4 h-4 text-stone-300 group-hover:text-amber-600 shrink-0 mt-1" />
            </Link>
          </div>
        </section>
      )}

      {/* 4 Signature V26 KPI Cards with Embedded SVG Micro-Visualizations (Migrated to Thuso Warm Palette) */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Active Subscribers + Upward Sparkline */}
        <article className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/60 card-elevated hover:-translate-y-0.5 transition-all flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
              <span className="text-[11px] font-semibold text-stone-500 truncate">
                Active Subscribers
              </span>
            </div>
            <div className="mt-2.5 text-2xl sm:text-[28px] font-extrabold text-stone-950 tracking-tight leading-none tabular-nums">
              {stats.activeCustomers}
            </div>
            <div className="mt-1.5 text-[11px] text-amber-700 font-medium truncate tabular-nums">
              +{stats.newCustomersThisMonth} joined in {currentMonthShort}
            </div>
          </div>
          <svg
            viewBox="0 0 78 30"
            className="hidden sm:block w-[74px] h-[30px] shrink-0"
            aria-hidden="true"
          >
            <polyline
              fill="none"
              stroke="#D97706"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={buildSparklinePoints(trendTotals)}
            />
          </svg>
        </article>

        {/* KPI 2: Today's Lunch + Circular Progress Donut Ring */}
        <article className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/60 card-elevated hover:-translate-y-0.5 transition-all flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Link
                href="/admin/daily-register?meal=lunch"
                title="Open Lunch Register"
                className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 flex items-center justify-center shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
              </Link>
              <span className="text-[11px] font-semibold text-stone-500 truncate">
                Today&apos;s Lunch
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1 tabular-nums">
              <span className="text-2xl sm:text-[28px] font-extrabold text-stone-950 tracking-tight leading-none">
                {stats.lunchDelivered}
              </span>
              <span className="text-xs text-stone-400 font-medium">/{lunchTotal}</span>
            </div>
            <div className="mt-1.5 text-[11px] text-stone-500 font-medium truncate tabular-nums">
              {stats.lunchPending} pending today
            </div>
          </div>
          <div className="relative w-12 h-12 sm:w-14 sm:h-14 shrink-0">
            <svg viewBox="0 0 48 48" className="w-full h-full -rotate-90" aria-hidden="true">
              <circle
                cx="24"
                cy="24"
                r={lunchRingRadius}
                fill="none"
                stroke="#F0ECE4"
                strokeWidth="4.5"
              />
              <circle
                cx="24"
                cy="24"
                r={lunchRingRadius}
                fill="none"
                stroke="#10B981"
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeDasharray={lunchRingCirc}
                strokeDashoffset={lunchRingOffset}
                className="transition-all duration-500"
              />
            </svg>
            <span className="absolute inset-0 flex items-center justify-center text-[10px] sm:text-[11px] font-extrabold text-stone-900 tabular-nums">
              {lunchProgress}%
            </span>
          </div>
        </article>

        {/* KPI 3: Today's Dinner + Mini Bar Histogram */}
        <article className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/60 card-elevated hover:-translate-y-0.5 transition-all flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Link
                href="/admin/daily-register?meal=dinner"
                title="Open Dinner Register"
                className="w-6 h-6 rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 flex items-center justify-center shrink-0 transition-colors"
              >
                <Truck className="w-3.5 h-3.5" />
              </Link>
              <span className="text-[11px] font-semibold text-stone-500 truncate">
                Today&apos;s Dinner
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1 tabular-nums">
              <span className="text-2xl sm:text-[28px] font-extrabold text-stone-950 tracking-tight leading-none">
                {stats.dinnerDelivered}
              </span>
              <span className="text-xs text-stone-400 font-medium">/{dinnerTotal}</span>
            </div>
            <div className="mt-1.5 text-[11px] text-stone-500 font-medium truncate tabular-nums">
              {dinnerTotal > 0 ? `${dinnerProgress}% done` : `${stats.dinnerPending} pending`}
            </div>
          </div>
          <div className="hidden sm:flex items-end gap-1 h-9 shrink-0" aria-hidden="true">
            {(trendDinners.length > 0 ? trendDinners.slice(-7) : [2, 4, 3, 5, 4, 6, 3]).map(
              (v, idx, arr) => {
                const maxBar = Math.max(1, ...arr);
                const hPct = Math.max(20, Math.round((v / maxBar) * 100));
                return (
                  <span
                    key={idx}
                    className={cn(
                      "w-1.5 rounded-full transition-all",
                      idx === arr.length - 1 ? "bg-[#181C24]" : "bg-stone-300/80"
                    )}
                    style={{ height: `${hPct}%` }}
                  />
                );
              }
            )}
          </div>
        </article>

        {/* KPI 4: Collected Revenue + Clickable Pending Dues + Amber/Gold Sparkline */}
        <article className="bg-white rounded-2xl p-4 sm:p-5 border border-stone-200/60 card-elevated hover:-translate-y-0.5 transition-all flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center font-bold text-[11px] shrink-0">
                ₹
              </div>
              <span className="text-[11px] font-semibold text-stone-500 truncate">
                {currentMonthShort} Collected
              </span>
            </div>
            <div className="mt-2.5 text-2xl sm:text-[28px] font-extrabold text-stone-950 tracking-tight leading-none tabular-nums truncate">
              {formatCurrency(stats.collectedPayments)}
            </div>
            <button
              type="button"
              onClick={() => setPendingModalOpen(true)}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:text-rose-800 transition-colors tabular-nums"
            >
              <span>Due {formatCurrency(totalPendingDues)}</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-700 text-[9px]">
                  {pendingCount}
                </span>
              )}
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>
          <svg
            viewBox="0 0 78 30"
            className="hidden sm:block w-[74px] h-[30px] shrink-0"
            aria-hidden="true"
          >
            <polyline
              fill="none"
              stroke="#E5A93C"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={buildSparklinePoints(trendRevenues)}
            />
          </svg>
        </article>
      </div>

      {/* V26 CRM-STYLE OPERATIONS PIPELINE BOARD (4 Real-Data Columns) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-stone-900">Live Workflow Board</span>
            <span className="text-[11px] text-stone-400 hidden sm:inline">
              {pendingCount} open bills • {(stats.recentPayments || []).length} recent payments
            </span>
          </div>
          <button
            type="button"
            onClick={() => setPendingModalOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-900"
          >
            <span>Manage All Dues</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 items-start">
          {/* Column 1: Today's Meal Queue */}
          <div className="bg-stone-100/70 rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="text-xs font-bold text-stone-800">Today&apos;s Queue</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-stone-600 tabular-nums">
                  {stats.lunchPending + stats.dinnerPending}
                </span>
              </div>
              <span className="text-[11px] font-bold text-stone-500 tabular-nums">
                {lunchTotal + dinnerTotal} total
              </span>
            </div>

            <Link
              href="/admin/daily-register?meal=lunch"
              className="block bg-white rounded-xl p-3 border border-stone-200/60 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all space-y-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                  LU
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900 truncate">Lunch Deliveries</div>
                  <div className="text-[11px] text-stone-400">
                    {stats.lunchDelivered} delivered • {stats.lunchPending} pending
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-sm font-extrabold text-stone-950 tabular-nums">
                  {lunchProgress}% done
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  Open →
                </span>
              </div>
            </Link>

            <Link
              href="/admin/daily-register?meal=dinner"
              className="block bg-white rounded-xl p-3 border border-stone-200/60 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all space-y-2"
            >
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-stone-100 text-stone-700 font-extrabold text-xs flex items-center justify-center shrink-0">
                  DI
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900 truncate">Dinner Deliveries</div>
                  <div className="text-[11px] text-stone-400">
                    {stats.dinnerDelivered} delivered • {stats.dinnerPending} pending
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="text-sm font-extrabold text-stone-950 tabular-nums">
                  {dinnerProgress}% done
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                  Open →
                </span>
              </div>
            </Link>
          </div>

          {/* Column 2: Issued / Overdue Bills */}
          <div className="bg-stone-100/70 rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-500" />
                <span className="text-xs font-bold text-stone-800">Issued / Due</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-stone-600 tabular-nums">
                  {issuedOrOverdueBills.length}
                </span>
              </div>
              <span className="text-[11px] font-bold text-rose-700 tabular-nums">
                {formatCurrency(issuedTotal)}
              </span>
            </div>

            {issuedOrOverdueBills.length === 0 ? (
              <div className="bg-white/70 rounded-xl p-5 text-center text-[11px] text-stone-400 border border-dashed border-stone-200">
                No unpaid bills right now
              </div>
            ) : (
              issuedOrOverdueBills.slice(0, 3).map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => {
                    setPendingModalOpen(true);
                    openMarkPaidPanel(inv, "paid");
                  }}
                  className="w-full text-left bg-white rounded-xl p-3 border border-stone-200/60 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all space-y-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-rose-50 text-rose-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
                      {getInitials(inv.customer?.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-stone-900 truncate">
                        {inv.customer?.name || "Customer"}
                      </div>
                      <div className="text-[10px] text-stone-400 font-mono truncate">
                        {inv.invoice_number} • Due {formatDate(inv.due_date)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-extrabold text-stone-950 tabular-nums">
                      {formatCurrency(inv.balance_due)}
                    </span>
                    <span
                      className={cn(
                        "text-[9px] font-bold px-2 py-0.5 rounded-full uppercase",
                        inv.status === "overdue"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-50 text-amber-800"
                      )}
                    >
                      {inv.status === "overdue" ? "Overdue" : "Collect"}
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Column 3: Partially Paid */}
          <div className="bg-stone-100/70 rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-sky-500" />
                <span className="text-xs font-bold text-stone-800">Partially Paid</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-stone-600 tabular-nums">
                  {partialBills.length}
                </span>
              </div>
              <span className="text-[11px] font-bold text-sky-700 tabular-nums">
                {formatCurrency(partialTotal)}
              </span>
            </div>

            {partialBills.length === 0 ? (
              <div className="bg-white/70 rounded-xl p-5 text-center text-[11px] text-stone-400 border border-dashed border-stone-200">
                No partial balances
              </div>
            ) : (
              partialBills.slice(0, 3).map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => {
                    setPendingModalOpen(true);
                    openMarkPaidPanel(inv, "paid");
                  }}
                  className="w-full text-left bg-white rounded-xl p-3 border border-stone-200/60 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all space-y-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-sky-50 text-sky-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
                      {getInitials(inv.customer?.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-stone-900 truncate">
                        {inv.customer?.name || "Customer"}
                      </div>
                      <div className="text-[10px] text-stone-400 font-mono truncate">
                        Paid {formatCurrency(inv.paid_amount)} • {inv.invoice_number}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-extrabold text-stone-950 tabular-nums">
                      {formatCurrency(inv.balance_due)}
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 uppercase">
                      Settle
                    </span>
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Column 4: Collected / Recent Payments */}
          <div className="bg-stone-100/70 rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-stone-800">Collected</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white text-stone-600 tabular-nums">
                  {(stats.recentPayments || []).length}
                </span>
              </div>
              <span className="text-[11px] font-bold text-emerald-700 tabular-nums">
                {formatCurrency(recentPaymentsTotal)}
              </span>
            </div>

            {stats.recentPayments.length === 0 ? (
              <div className="bg-white/70 rounded-xl p-5 text-center text-[11px] text-stone-400 border border-dashed border-stone-200">
                No payments recorded yet
              </div>
            ) : (
              stats.recentPayments.slice(0, 3).map((p: any) => (
                <Link
                  key={p.id}
                  href="/admin/payments"
                  className="block bg-white rounded-xl p-3 border border-stone-200/60 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 transition-all space-y-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 font-extrabold text-[11px] flex items-center justify-center shrink-0">
                      {getInitials(p.customer?.name)}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-stone-900 truncate">
                        {p.customer?.name || "Customer"}
                      </div>
                      <div className="text-[10px] text-stone-400 font-mono truncate">
                        {p.receipt_number} • {formatDate(p.payment_date)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                      +{formatCurrency(p.amount)}
                    </span>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 uppercase">
                      {p.payment_method}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </section>

      {/* 7-Day Kitchen Delivery & Revenue Visual Bar Chart */}
      <section className="bg-white rounded-xl sm:rounded-2xl border border-stone-200/90 shadow-2xs p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-xs sm:text-sm font-bold text-stone-900 uppercase tracking-wider flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-amber-600" />
              <span>Recent Kitchen Deliveries &amp; Revenue ({currentMonthShort})</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-stone-500">
              Last 7 active delivery days — Lunch &amp; Dinner tiffins vs daily billed value
            </p>
          </div>
          <Link
            href="/admin/reports"
            className="inline-flex items-center gap-1 text-xs font-bold text-thuso-700 hover:text-thuso-900 self-start sm:self-auto"
          >
            <span>Full Monthly Report</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {dailyTrend.length === 0 ? (
          <div className="py-8 text-center text-xs text-stone-400 bg-stone-50/70 rounded-xl border border-dashed border-stone-200">
            No deliveries logged yet for {currentMonthShort}.{" "}
            <Link href="/admin/daily-register" className="font-bold text-thuso-700 hover:underline">
              Open Daily Register →
            </Link>
          </div>
        ) : (
          (() => {
            const maxTiffins = Math.max(1, ...dailyTrend.map((d) => Number(d.totalTiffins || 0)));
            return (
              <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end pt-3 pb-1">
                {dailyTrend.map((d) => {
                  const total = Number(d.totalTiffins || 0);
                  const lunch = Number(d.lunchTiffins || 0);
                  const dinner = Number(d.dinnerTiffins || 0);
                  const barPct = Math.max(10, Math.round((total / maxTiffins) * 100));
                  const lunchShare = total > 0 ? Math.round((lunch / total) * 100) : 50;
                  return (
                    <div key={d.date} className="group flex flex-col items-center gap-1.5 min-w-0">
                      <div className="text-[10px] sm:text-xs font-extrabold text-stone-800 tabular-nums">
                        {total}
                      </div>
                      <div
                        className="w-full max-w-[44px] h-28 sm:h-32 bg-stone-100 rounded-xl p-1 flex flex-col justify-end overflow-hidden border border-stone-200/70 relative"
                        title={`${formatShortDateIST(d.date)}: ${total} tiffins (L:${lunch} / D:${dinner}) • ${formatCurrency(d.dailyRevenue || 0)}`}
                      >
                        <div
                          className="w-full rounded-lg overflow-hidden flex flex-col transition-all duration-300 shadow-2xs"
                          style={{ height: `${barPct}%` }}
                        >
                          <div
                            className="bg-amber-500 group-hover:bg-amber-400 transition-colors"
                            style={{ height: `${lunchShare}%` }}
                          />
                          <div
                            className="bg-[#181C24] group-hover:bg-stone-800 transition-colors flex-1"
                          />
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-[10px] font-bold text-stone-700 truncate">
                          {formatShortDateIST(d.date)}
                        </div>
                        <div className="text-[9px] text-emerald-700 font-semibold tabular-nums hidden sm:block">
                          {formatCurrency(d.dailyRevenue || 0)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })()
        )}

        {dailyTrend.length > 0 && (
          <div className="flex items-center justify-end gap-4 mt-3 pt-2.5 border-t border-stone-100 text-[10px] font-semibold text-stone-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
              Lunch Tiffins
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#181C24]" />
              Dinner Tiffins
            </span>
          </div>
        )}
      </section>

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
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPendingModalOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Pending ({pendingCount})</span>
              </button>
              <Link
                href="/admin/payments"
                className="text-xs font-bold text-amber-600 hover:text-amber-700 flex items-center gap-0.5 shrink-0"
              >
                <span>View All</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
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

      {/* Pending Payments Details & Status Update Modal */}
      {pendingModalOpen && (
        <div
          onClick={() => setPendingModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900">
                    Pending Payments Details
                  </h2>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                    {pendingCount} {pendingCount === 1 ? "bill" : "bills"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Total Pending:{" "}
                  <span className="font-bold text-rose-600">{formatCurrency(totalPendingDues)}</span>{" "}
                  • {currentMonthShort}:{" "}
                  <span className="font-semibold text-slate-700">
                    {formatCurrency(stats.pendingDues)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter & Search Bar */}
            <div className="px-4 sm:px-5 py-3 border-b border-slate-100 space-y-2.5 bg-white">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pendingSearch}
                  onChange={(e) => setPendingSearch(e.target.value)}
                  placeholder="Search customer name, mobile, invoice #, or month (e.g. 2026-12)..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto">
                {[
                  { key: "all" as const, label: `All Pending (${pendingInvoices.length})` },
                  {
                    key: "current" as const,
                    label: `${currentMonthShort} Only (${
                      pendingInvoices.filter((i) => i.billing_month === currentMonthKey).length
                    })`,
                  },
                  {
                    key: "earlier" as const,
                    label: `Earlier Months (${
                      pendingInvoices.filter((i) => i.billing_month !== currentMonthKey).length
                    })`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPendingMonthFilter(tab.key)}
                    className={cn(
                      "px-3 py-1 rounded-lg text-xs font-semibold border whitespace-nowrap transition-colors",
                      pendingMonthFilter === tab.key
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Pending Invoices List */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-slate-50/50">
              {filteredPendingInvoices.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-10 text-center">
                  <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto mb-2" />
                  <div className="text-sm font-bold text-slate-900">
                    {pendingInvoices.length === 0
                      ? "All payments are settled!"
                      : "No pending payments match your filter"}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {pendingInvoices.length === 0
                      ? "There are currently zero unpaid or partially paid invoices."
                      : "Try clearing the search box or switching month filters."}
                  </p>
                </div>
              ) : (
                filteredPendingInvoices.map((inv) => {
                  const isPaying = activePayRowId === inv.id;
                  const isBusy = updatingInvoiceId === inv.id;

                  return (
                    <div
                      key={inv.id}
                      className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4 shadow-2xs space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-amber-300">
                              {inv.invoice_number}
                            </span>
                            <span
                              className={cn(
                                "text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border",
                                inv.status === "partially_paid"
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : inv.status === "overdue"
                                    ? "bg-rose-100 text-rose-800 border-rose-300"
                                    : "bg-rose-50 text-rose-700 border-rose-200"
                              )}
                            >
                              {inv.status === "partially_paid"
                                ? "Partially Paid"
                                : inv.status === "overdue"
                                  ? "Overdue"
                                  : "Pending / Issued"}
                            </span>
                            <span className="text-[11px] font-medium text-slate-500">
                              Month: {inv.billing_month} • Due {formatDate(inv.due_date)}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                            <span className="font-bold text-sm sm:text-base text-slate-900">
                              {inv.customer?.name || "Customer"}
                            </span>
                            {inv.customer?.phone && (
                              <a
                                href={`tel:${inv.customer.phone}`}
                                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-amber-700"
                              >
                                <Phone className="w-3 h-3 text-slate-400" />
                                {inv.customer.phone}
                              </a>
                            )}
                          </div>

                          {inv.items && inv.items.length > 0 && (
                            <p className="text-[11px] text-slate-500 truncate">
                              {inv.items
                                .map((it: any) => `${it.description} (${it.quantity})`)
                                .join(", ")}
                            </p>
                          )}
                        </div>

                        {/* Balance Breakdown */}
                        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 bg-rose-50/70 sm:bg-transparent px-3 py-2 sm:p-0 rounded-lg border border-rose-100 sm:border-0 shrink-0">
                          <div className="text-right">
                            <div className="text-[10px] uppercase font-semibold text-slate-500">
                              Balance Due
                            </div>
                            <div className="text-base sm:text-lg font-extrabold text-rose-600 leading-tight">
                              {formatCurrency(inv.balance_due)}
                            </div>
                          </div>
                          <div className="text-[11px] text-slate-500 text-right">
                            Total {formatCurrency(inv.total_amount)}
                            {Number(inv.paid_amount || 0) > 0 &&
                              ` • Paid ${formatCurrency(inv.paid_amount)}`}
                          </div>
                        </div>
                      </div>

                      {/* Controls Row */}
                      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] font-semibold text-slate-500">
                            Mark Status:
                          </label>
                          <select
                            value={inv.status}
                            disabled={isBusy}
                            onChange={(e) => {
                              const val = e.target.value as
                                | "paid"
                                | "partially_paid"
                                | "issued"
                                | "overdue"
                                | "cancelled";
                              if (val === "paid" || val === "partially_paid") {
                                openMarkPaidPanel(inv, val);
                              } else {
                                handleApplyStatusChange(inv, val);
                              }
                            }}
                            className="text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                          >
                            <option value="issued">Pending / Issued</option>
                            <option value="overdue">Overdue</option>
                            <option value="partially_paid">Partially Paid...</option>
                            <option value="paid">Paid (Full)...</option>
                            <option value="cancelled">Cancelled / Waived</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => openMarkPaidPanel(inv, "paid")}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors disabled:opacity-60"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Paid</span>
                          </button>

                          <Link
                            href={`/admin/invoices/${inv.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold"
                          >
                            <span>View Bill</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>

                      {/* Inline Payment Confirmation Drawer */}
                      {isPaying && (
                        <div className="bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-emerald-950">
                              Confirm Payment Receipt
                            </span>
                            <button
                              type="button"
                              onClick={() => setActivePayRowId(null)}
                              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                            >
                              Cancel
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                Amount (₹)
                              </label>
                              <input
                                type="number"
                                min="1"
                                max={inv.balance_due}
                                step="any"
                                value={payAmount}
                                onChange={(e) => {
                                  setPayAmount(e.target.value);
                                  const v = Number(e.target.value);
                                  setPayMode(v < Number(inv.balance_due) ? "partially_paid" : "paid");
                                }}
                                className="w-full px-2.5 py-1.5 text-xs sm:text-sm font-bold rounded-lg border border-emerald-300 bg-white"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                Method
                              </label>
                              <select
                                value={payMethod}
                                onChange={(e) =>
                                  setPayMethod(e.target.value as "upi" | "cash" | "bank_transfer")
                                }
                                className="w-full px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-emerald-300 bg-white"
                              >
                                <option value="upi">UPI</option>
                                <option value="cash">Cash</option>
                                <option value="bank_transfer">Bank Transfer</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold uppercase text-slate-600 mb-1">
                                Note (Optional)
                              </label>
                              <input
                                type="text"
                                value={payNotes}
                                onChange={(e) => setPayNotes(e.target.value)}
                                placeholder="e.g., GPay received"
                                className="w-full px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-emerald-300 bg-white"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              disabled={isBusy || !Number(payAmount) || Number(payAmount) <= 0}
                              onClick={() => {
                                const amt = Number(payAmount);
                                const fullDue = Number(inv.balance_due || 0);
                                const mode = amt >= fullDue ? "paid" : "partially_paid";
                                handleApplyStatusChange(inv, mode, {
                                  amount: amt,
                                  method: payMethod,
                                  notes: payNotes.trim() || undefined,
                                });
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-60"
                            >
                              {isBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                              <span>
                                {Number(payAmount) >= Number(inv.balance_due)
                                  ? `Confirm Paid (${formatCurrency(Number(payAmount) || 0)})`
                                  : `Record Partial (${formatCurrency(Number(payAmount) || 0)})`}
                              </span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
