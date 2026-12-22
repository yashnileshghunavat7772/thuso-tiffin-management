"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect, useMemo } from "react";
import { History, Filter, Calendar } from "lucide-react";
import { formatDate, formatCurrency, getDeliveryStatusDetails, getTodayDateIST, cn } from "@/lib/utils";
import { useResolvedCustomerId } from "@/lib/useResolvedCustomerId";
import { TableRowsSkeleton } from "@/components/ui/Skeleton";

export default function CustomerHistoryPage() {
  const { customerId, resolving } = useResolvedCustomerId();
  const todayStr = getTodayDateIST();
  const [selectedMonth, setSelectedMonth] = useState<string>(() => todayStr.slice(0, 7));

  const [calendarData, setCalendarData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filterMeal, setFilterMeal] = useState<"all" | "lunch" | "dinner">("all");

  useEffect(() => {
    if (resolving) return;
    if (!customerId) {
      setLoading(false);
      return;
    }
    const [yStr, mStr] = selectedMonth.split("-");
    const year = parseInt(yStr, 10);
    const month = parseInt(mStr, 10);
    setLoading(true);
    fetch(`/api/customers/${customerId}?calendar=true&year=${year}&month=${month}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setCalendarData(data?.calendar || null))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [customerId, resolving, selectedMonth]);

  const monthLabel = useMemo(() => {
    const [y, m] = selectedMonth.split("-");
    return new Intl.DateTimeFormat("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date(`${y}-${m}-01T00:00:00+05:30`));
  }, [selectedMonth]);

  const visibleDays = useMemo(() => {
    const days = Array.isArray(calendarData?.days) ? calendarData.days : [];
    const sub = calendarData?.subscription;
    const cust = calendarData?.customer;
    const isCorp = cust?.customer_type === "corporate";
    const defLunch = Math.max(1, Number(cust?.default_lunch_qty) || 1);
    const defDinner = Math.max(1, Number(cust?.default_dinner_qty) || 1);
    const isBillable = (s?: string) => s === "delivered" || s === "ordered" || s === "extra";

    return [...days]
      .filter((day: any) => day.date <= todayStr)
      .filter((day: any) => {
        if (filterMeal === "lunch") return Boolean(day.lunch);
        if (filterMeal === "dinner") return Boolean(day.dinner);
        return Boolean(day.lunch || day.dinner);
      })
      .reverse()
      .map((day: any) => {
        let dailySum = 0;
        if ((filterMeal === "all" || filterMeal === "lunch") && day.lunch && isBillable(day.lunch.status)) {
          const qty = Math.max(1, Number(day.lunch.quantity) || 1);
          const regPrice = Number(sub?.lunch_rate ?? day.lunch.price ?? 60);
          const extraRate = Number(sub?.extra_meal_rate ?? regPrice);
          if (isCorp) {
            if (day.lunch.status === "extra" && qty > defLunch) {
              dailySum += defLunch * regPrice + (qty - defLunch) * extraRate;
            } else {
              dailySum += qty * Number(day.lunch.price ?? regPrice);
            }
          } else {
            dailySum += qty > 1 ? regPrice + (qty - 1) * extraRate : regPrice;
          }
        }
        if ((filterMeal === "all" || filterMeal === "dinner") && day.dinner && isBillable(day.dinner.status)) {
          const qty = Math.max(1, Number(day.dinner.quantity) || 1);
          const regPrice = Number(sub?.dinner_rate ?? day.dinner.price ?? 60);
          const extraRate = Number(sub?.extra_meal_rate ?? regPrice);
          if (isCorp) {
            if (day.dinner.status === "extra" && qty > defDinner) {
              dailySum += defDinner * regPrice + (qty - defDinner) * extraRate;
            } else {
              dailySum += qty * Number(day.dinner.price ?? regPrice);
            }
          } else {
            dailySum += qty > 1 ? regPrice + (qty - 1) * extraRate : regPrice;
          }
        }
        return { ...day, dailySum };
      });
  }, [calendarData, todayStr, filterMeal]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Delivery History</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Verified delivery log of meals provided for {monthLabel}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 bg-white border border-stone-200 rounded-xl px-2.5 py-1.5">
            <Calendar className="w-3.5 h-3.5 text-amber-700" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="text-xs font-semibold text-stone-800 bg-transparent focus:outline-none"
            />
          </div>

          <div className="inline-flex rounded-xl bg-white border border-stone-200 p-1 gap-1">
            {(
              [
                { id: "all", label: "All Meals" },
                { id: "lunch", label: "Lunch" },
                { id: "dinner", label: "Dinner" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMeal(tab.id)}
                className={cn(
                  "px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors",
                  filterMeal === tab.id
                    ? "bg-[#181C24] text-[#E5A93C]"
                    : "text-stone-600 hover:bg-stone-50"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {loading || resolving ? (
        <TableRowsSkeleton rows={6} cols={4} />
      ) : visibleDays.length === 0 ? (
        <div className="bg-white border border-dashed border-stone-300 rounded-2xl p-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center mx-auto">
            <History className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-stone-900">No meal deliveries in {monthLabel}</h3>
          <p className="text-xs text-stone-500">
            Try picking another month or switching the meal filter.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Date</th>
                  {filterMeal !== "dinner" && <th className="py-3 px-4">Lunch Status</th>}
                  {filterMeal !== "lunch" && <th className="py-3 px-4">Dinner Status</th>}
                  <th className="py-3 px-4 text-right">Daily Charge</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {visibleDays.map((day: any) => {
                  const lunch = day.lunch ? getDeliveryStatusDetails(day.lunch.status) : null;
                  const dinner = day.dinner ? getDeliveryStatusDetails(day.dinner.status) : null;

                  return (
                    <tr key={day.date} className="hover:bg-stone-50/60">
                      <td className="py-3.5 px-4 font-semibold text-stone-800 whitespace-nowrap">
                        {formatDate(day.date)}
                      </td>
                      {filterMeal !== "dinner" && (
                        <td className="py-3.5 px-4">
                          {lunch ? (
                            <span
                              className={cn(
                                "px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border",
                                lunch.color
                              )}
                            >
                              {lunch.label}
                              {Number(day.lunch?.quantity || 1) > 1 ? ` (×${day.lunch.quantity})` : ""}
                            </span>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                      )}
                      {filterMeal !== "lunch" && (
                        <td className="py-3.5 px-4">
                          {dinner ? (
                            <span
                              className={cn(
                                "px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border",
                                dinner.color
                              )}
                            >
                              {dinner.label}
                              {Number(day.dinner?.quantity || 1) > 1 ? ` (×${day.dinner.quantity})` : ""}
                            </span>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-right font-bold text-stone-900 tabular-nums">
                        {formatCurrency(day.dailySum)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
