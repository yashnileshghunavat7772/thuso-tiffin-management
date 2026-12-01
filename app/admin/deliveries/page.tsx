"use client";

import { useState, useEffect } from "react";
import { Truck, Calendar, Search, Filter, Phone, CheckCircle2, RefreshCw } from "lucide-react";
import { DeliveryRecord, Customer } from "@/types";
import { formatDate, formatCurrency, getDeliveryStatusDetails, getTodayDateIST, cn } from "@/lib/utils";

export default function DeliveriesPage() {
  const todayDate = getTodayDateIST();
  const [filterMeal, setFilterMeal] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDeliveries = async () => {
    setLoading(true);
    try {
      // Fetch via register or data
      const res = await fetch(`/api/daily-register?date=${todayDate}&meal=lunch`);
      if (res.ok) {
        const data = await res.json();
        setHistory(data.rows || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDeliveries();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Delivery History Logs</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Auditable timeline of all lunch and dinner tiffin dispatches across Pune.
        </p>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by customer name or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700"
          >
            <option value="all">All Delivery Statuses</option>
            <option value="delivered">Delivered Only</option>
            <option value="pending">Pending Only</option>
            <option value="cancelled">Cancelled Only</option>
            <option value="extra">Extra Only</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Meal Type</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Qty & Price</th>
                <th className="py-3 px-4">Special Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {history.map((row: any) => {
                const status = getDeliveryStatusDetails(row.effectiveStatus);
                return (
                  <tr key={row.customer.id} className="hover:bg-stone-50/60">
                    <td className="py-3.5 px-4 font-medium text-stone-600">{formatDate(todayDate)}</td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-stone-900">{row.customer.name}</div>
                      <div className="text-[11px] text-stone-400">{row.customer.phone}</div>
                    </td>
                    <td className="py-3.5 px-4 uppercase font-semibold text-stone-700">Lunch</td>
                    <td className="py-3.5 px-4">
                      <span className={cn("px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase border", status.color)}>
                        {status.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-stone-900">
                      {row.quantity} x {formatCurrency(row.effectivePrice)}
                    </td>
                    <td className="py-3.5 px-4 text-stone-500">
                      {row.deliveryRecord?.notes || row.customer.delivery_notes || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
