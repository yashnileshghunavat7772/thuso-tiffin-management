"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { Search, Repeat, ArrowRight } from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import SearchInput from "@/components/ui/SearchInput";
import AnimatedSelect from "@/components/ui/AnimatedSelect";
import { MenuCategory, BillingCycleType } from "@/types";
import { formatBillingCycleBadge } from "@/lib/billingCycle";
import {
  formatCorporateMealsCovered,
  getCorporateActiveMeals,
} from "@/lib/menuMeta";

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

  return (
    <div className="space-y-4">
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
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
