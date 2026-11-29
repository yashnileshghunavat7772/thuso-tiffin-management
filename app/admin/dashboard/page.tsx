import Link from "next/link";
import {
  Users,
  Utensils,
  CheckCircle2,
  Clock,
  IndianRupee,
  ArrowUpRight,
  ClipboardList,
  UserPlus,
  Receipt,
  CreditCard,
  AlertCircle,
  Truck,
  TrendingUp,
} from "lucide-react";
import { getAdminDashboardStats } from "@/lib/data/store";
import { formatCurrency, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default function AdminDashboardPage() {
  const stats = getAdminDashboardStats();

  const lunchTotal = stats.lunchDelivered + stats.lunchPending;
  const lunchProgress = lunchTotal > 0 ? Math.round((stats.lunchDelivered / lunchTotal) * 100) : 0;

  const dinnerTotal = stats.dinnerDelivered + stats.dinnerPending;
  const dinnerProgress = dinnerTotal > 0 ? Math.round((stats.dinnerDelivered / dinnerTotal) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Operations Dashboard</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Real-time meal preparation, delivery registers, and business financial metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/daily-register"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-semibold shadow-sm shadow-thuso-600/30 transition-all"
          >
            <ClipboardList className="w-4 h-4" />
            <span>Open Daily Register</span>
          </Link>
          <Link
            href="/admin/customers/new"
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs sm:text-sm font-medium transition-colors"
          >
            <UserPlus className="w-4 h-4 text-stone-500" />
            <span>Add Customer</span>
          </Link>
        </div>
      </div>

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Active Customers */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Active Subscribers
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-stone-900">{stats.activeCustomers}</span>
            <span className="text-xs text-stone-500 font-medium">customers</span>
          </div>
          <div className="mt-2 text-xs text-amber-700 font-medium flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            +{stats.newCustomersThisMonth} new joined in November
          </div>
        </div>

        {/* Today Lunch Register */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Today’s Lunch
            </span>
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <Utensils className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-stone-900">{stats.lunchDelivered}</span>
            <span className="text-xs text-stone-400">/ {lunchTotal} delivered</span>
          </div>
          {/* Progress bar */}
          <div className="mt-3">
            <div className="w-full bg-stone-100 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-emerald-600 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${lunchProgress}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-stone-500">
              <span>{lunchProgress}% completed</span>
              <span>{stats.lunchPending} pending</span>
            </div>
          </div>
        </div>

        {/* Today Dinner Register */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Today’s Dinner
            </span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-stone-900">{stats.dinnerDelivered}</span>
            <span className="text-xs text-stone-400">/ {dinnerTotal} delivered</span>
          </div>
          {/* Progress bar */}
          <div className="mt-3">
            <div className="w-full bg-stone-100 rounded-full h-1.5 overflow-hidden">
              <div
                className="bg-blue-600 h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${dinnerProgress}%` }}
              />
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-stone-500">
              <span>{dinnerProgress}% completed</span>
              <span>{stats.dinnerPending} scheduled/pending</span>
            </div>
          </div>
        </div>

        {/* November Revenue & Dues */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-shadow">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Nov Collected / Due
            </span>
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-thuso-700 flex items-center justify-center">
              <IndianRupee className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-stone-900">
              {formatCurrency(stats.collectedPayments)}
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <span className="text-stone-500">Pending Dues:</span>
            <span className="font-semibold text-rose-600">{formatCurrency(stats.pendingDues)}</span>
          </div>
        </div>
      </div>

      {/* Operational Highlights & Quick Actions Banner */}
      <div className="bg-[#181c24] text-white rounded-2xl p-6 sm:p-7 shadow-sm border border-stone-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-xs font-medium border border-amber-500/30">
              <Clock className="w-3.5 h-3.5" />
              <span>Daily Meal Register Live</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold">
              {stats.totalMealsDeliveredToday} Meals Handed Over Today (29 Nov 2026)
            </h2>
            <p className="text-xs sm:text-sm text-stone-300 max-w-xl">
              Remember: Mark both lunch and dinner promptly. Changes instantly reflect on the customer’s personal portal and calendar for full transparency.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Link
              href="/admin/daily-register"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs sm:text-sm shadow-md transition-all"
            >
              <ClipboardList className="w-4 h-4" />
              <span>Go to Daily Register</span>
            </Link>
            <Link
              href="/admin/billing"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white font-medium text-xs sm:text-sm transition-colors border border-white/20"
            >
              <Receipt className="w-4 h-4" />
              <span>Generate Invoices</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Two Column Section: Recent Payments & Quick Customer Roster */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Payments Received */}
        <div className="lg:col-span-2 bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-stone-900 text-base">Recent Payments Received</h3>
              <p className="text-xs text-stone-500">Verified customer payments with transaction references</p>
            </div>
            <Link
              href="/admin/payments"
              className="text-xs font-semibold text-thuso-600 hover:text-thuso-700 flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-stone-100">
            {stats.recentPayments.length === 0 ? (
              <p className="text-xs text-stone-500 py-6 text-center">No payments recorded yet.</p>
            ) : (
              stats.recentPayments.map((p: any) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <div className="text-xs font-semibold text-stone-900 truncate">
                        {p.customer?.name || "Customer"}
                      </div>
                      <div className="text-[11px] text-stone-500 truncate">
                        {p.receipt_number} • {p.payment_method.toUpperCase()}
                      </div>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <div className="text-xs font-bold text-emerald-700">
                      +{formatCurrency(p.amount)}
                    </div>
                    <div className="text-[10px] text-stone-400">
                      {formatDate(p.payment_date)}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Quick Actions & Links */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-stone-900 text-base mb-1">Quick Operational Links</h3>
            <p className="text-xs text-stone-500 mb-4">Jump straight to frequent tasks</p>

            <div className="space-y-2.5">
              <Link
                href="/admin/daily-register"
                className="p-3 rounded-xl border border-stone-200 hover:border-thuso-500 hover:bg-thuso-50/50 flex items-center justify-between transition-all group"
              >
                <div className="flex items-center gap-3">
                  <ClipboardList className="w-4 h-4 text-thuso-600" />
                  <div className="text-xs font-semibold text-stone-800">Mark Today’s Meals</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-thuso-600 transition-colors" />
              </Link>

              <Link
                href="/admin/customers/new"
                className="p-3 rounded-xl border border-stone-200 hover:border-thuso-500 hover:bg-thuso-50/50 flex items-center justify-between transition-all group"
              >
                <div className="flex items-center gap-3">
                  <UserPlus className="w-4 h-4 text-thuso-600" />
                  <div className="text-xs font-semibold text-stone-800">Register New Customer</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-thuso-600 transition-colors" />
              </Link>

              <Link
                href="/admin/invoices"
                className="p-3 rounded-xl border border-stone-200 hover:border-thuso-500 hover:bg-thuso-50/50 flex items-center justify-between transition-all group"
              >
                <div className="flex items-center gap-3">
                  <Receipt className="w-4 h-4 text-thuso-600" />
                  <div className="text-xs font-semibold text-stone-800">View & Issue Invoices</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-thuso-600 transition-colors" />
              </Link>

              <Link
                href="/admin/reports"
                className="p-3 rounded-xl border border-stone-200 hover:border-thuso-500 hover:bg-thuso-50/50 flex items-center justify-between transition-all group"
              >
                <div className="flex items-center gap-3">
                  <TrendingUp className="w-4 h-4 text-thuso-600" />
                  <div className="text-xs font-semibold text-stone-800">Export Business Reports</div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-stone-400 group-hover:text-thuso-600 transition-colors" />
              </Link>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
            <span>Thuso System Status:</span>
            <span className="font-semibold text-emerald-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              All Systems Operational
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
