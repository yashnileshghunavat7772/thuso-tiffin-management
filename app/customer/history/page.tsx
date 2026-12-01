"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { History, Filter, Search } from "lucide-react";
import { formatDate, formatCurrency, getDeliveryStatusDetails, getTodayDateIST, cn } from "@/lib/utils";

export default function CustomerHistoryPage() {
  const searchParams = useSearchParams();
  const [customerId, setCustomerId] = useState<string>(searchParams.get("customer") || "");

  const [calendarData, setCalendarData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [filterMeal, setFilterMeal] = useState("all");

  useEffect(() => {
    const custParam = searchParams.get("customer");
    if (custParam) {
      setCustomerId(custParam);
      return;
    }
    try {
      const stored = localStorage.getItem("thuso_session");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.customerId) {
          setCustomerId(parsed.customerId);
          return;
        }
      }
    } catch {}
    fetch("/api/customers")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCustomerId(data[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [searchParams]);

  const todayStr = getTodayDateIST();

  useEffect(() => {
    if (!customerId) {
      setLoading(false);
      return;
    }
    const [yStr, mStr] = todayStr.split("-");
    const currentYear = parseInt(yStr, 10);
    const currentMonth = parseInt(mStr, 10);
    fetch(`/api/customers/${customerId}?calendar=true&year=${currentYear}&month=${currentMonth}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((data) => setCalendarData(data.calendar))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [customerId, todayStr]);

  const days = calendarData?.days || [];
  const monthLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${todayStr}T00:00:00+05:30`));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Delivery History</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Verified delivery log of all meals provided for {monthLabel}.
        </p>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Lunch Status</th>
                <th className="py-3 px-4">Dinner Status</th>
                <th className="py-3 px-4 text-right">Daily Charge</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-stone-400">
                    Loading meal history...
                  </td>
                </tr>
              ) : (
                days
                  .filter((day: any) => day.date <= todayStr)
                  .reverse()
                  .map((day: any) => {
                  const lunch = day.lunch ? getDeliveryStatusDetails(day.lunch.status) : null;
                  const dinner = day.dinner ? getDeliveryStatusDetails(day.dinner.status) : null;

                  let dailySum = 0;
                  if (day.lunch && (day.lunch.status === "delivered" || day.lunch.status === "ordered" || day.lunch.status === "extra")) {
                    dailySum += day.lunch.price;
                  }
                  if (day.dinner && (day.dinner.status === "delivered" || day.dinner.status === "ordered" || day.dinner.status === "extra")) {
                    dailySum += day.dinner.price;
                  }

                  return (
                    <tr key={day.date} className="hover:bg-stone-50/60">
                      <td className="py-3.5 px-4 font-semibold text-stone-800">
                        {formatDate(day.date)}
                      </td>
                      <td className="py-3.5 px-4">
                        {lunch ? (
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                              lunch.color
                            )}
                          >
                            {lunch.label}
                          </span>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        {dinner ? (
                          <span
                            className={cn(
                              "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                              dinner.color
                            )}
                          >
                            {dinner.label}
                          </span>
                        ) : (
                          <span className="text-stone-400">—</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-stone-900">
                        {formatCurrency(dailySum)}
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
