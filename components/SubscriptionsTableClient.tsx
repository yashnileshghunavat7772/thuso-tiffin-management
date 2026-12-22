"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Search, Repeat } from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";

export interface SubscriptionRowItem {
  customerId: string;
  customerNumber: string;
  customerName: string;
  customerType?: "individual" | "corporate";
  defaultLunchQty?: number;
  defaultDinnerQty?: number;
  phone: string;
  planName: string;
  billingType?: string;
  monthlyRate: number;
  meals: string;
  schedule: string;
  lunchRate: number;
  dinnerRate: number;
  extraRate: number;
  planStatus: string;
}

function formatMealsLabel(meals?: string): string {
  if (meals === "lunch") return "Lunch Only";
  if (meals === "dinner") return "Dinner Only";
  return "Both (Lunch & Dinner)";
}

function formatScheduleLabel(schedule?: string): string {
  if (schedule === "weekdays") return "Weekdays (Mon-Fri)";
  if (schedule === "daily") return "Daily (7 days)";
  return schedule || "Daily (7 days)";
}

export default function SubscriptionsTableClient({
  rows,
}: {
  rows: SubscriptionRowItem[];
}) {
  const [search, setSearch] = useState("");
  const [mealFilter, setMealFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (mealFilter !== "all" && r.meals !== mealFilter) return false;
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

  return (
    <div className="space-y-4">
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by customer, phone or plan name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={mealFilter}
            onChange={(e) => setMealFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 bg-white cursor-pointer"
          >
            <option value="all">All Meals</option>
            <option value="both">Lunch &amp; Dinner</option>
            <option value="lunch">Lunch Only</option>
            <option value="dinner">Dinner Only</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 bg-white cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="inactive">Inactive</option>
          </select>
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
                filtered.map((r) => (
                  <tr key={r.customerId} className="hover:bg-stone-50/60">
                    <td className="py-3.5 px-4 font-bold text-stone-900">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link href={`/admin/customers/${r.customerId}`} className="hover:text-thuso-600">
                          {r.customerName}
                        </Link>
                        {r.customerType === "corporate" && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
                            Corp ({r.defaultLunchQty ?? 0}L / {r.defaultDinnerQty ?? 0}D)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-400 font-normal">
                        {r.customerNumber}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-stone-800">
                      {r.planName}
                      {r.billingType === "fixed_monthly" && (
                        <div className="text-[10px] text-amber-700 font-semibold">
                          Fixed Monthly ({formatCurrency(r.monthlyRate)}/mo)
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 uppercase font-semibold text-thuso-700">
                      {formatMealsLabel(r.meals)}
                    </td>
                    <td className="py-3.5 px-4 capitalize">
                      {formatScheduleLabel(r.schedule)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-stone-900 tabular-nums">
                      {formatCurrency(r.lunchRate)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-stone-900 tabular-nums">
                      {formatCurrency(r.dinnerRate)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-stone-700 tabular-nums">
                      {formatCurrency(r.extraRate)}
                    </td>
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
                      <Link
                        href={`/admin/customers/${r.customerId}`}
                        className="font-semibold text-thuso-600 hover:underline"
                      >
                        Manage Plan
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
