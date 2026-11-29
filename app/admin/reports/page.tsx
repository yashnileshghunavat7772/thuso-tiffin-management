"use client";

import { useState, useEffect } from "react";
import { BarChart3, Download, TrendingUp, Calendar, Users, IndianRupee } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

export default function ReportsPage() {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/reports")
      .then((res) => res.json())
      .then((data) => setStats(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const downloadCSV = () => {
    if (!stats) return;
    const csvContent =
      "data:text/csv;charset=utf-8," +
      "Metric,Value\n" +
      `Active Subscribers,${stats.activeCustomers}\n` +
      `New Customers This Month,${stats.newCustomersThisMonth}\n` +
      `Today Lunch Delivered,${stats.lunchDelivered}\n` +
      `Today Dinner Delivered,${stats.dinnerDelivered}\n` +
      `Monthly Billed Revenue,${stats.monthlyRevenue}\n` +
      `Collected Payments,${stats.collectedPayments}\n` +
      `Outstanding Dues,${stats.pendingDues}\n`;

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `thuso_report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Analytics & Reports</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Operational delivery breakdown, customer meal consumption, and financial statements.
          </p>
        </div>

        <button
          onClick={downloadCSV}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-all self-start sm:self-auto"
        >
          <Download className="w-4 h-4" />
          <span>Export Excel / CSV</span>
        </button>
      </div>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Total Invoiced (Nov)
            </span>
            <div className="text-2xl font-extrabold text-stone-900 mt-2">
              {formatCurrency(stats.monthlyRevenue)}
            </div>
            <div className="text-xs text-stone-400 mt-1">Sum of all generated bills</div>
          </div>

          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Collected Payments
            </span>
            <div className="text-2xl font-extrabold text-emerald-700 mt-2">
              {formatCurrency(stats.collectedPayments)}
            </div>
            <div className="text-xs text-emerald-700 mt-1">Verified cash & UPI payments</div>
          </div>

          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 shadow-2xs">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
              Pending Customer Dues
            </span>
            <div className="text-2xl font-extrabold text-rose-600 mt-2">
              {formatCurrency(stats.pendingDues)}
            </div>
            <div className="text-xs text-rose-600 mt-1">Active balance due</div>
          </div>
        </div>
      )}
    </div>
  );
}
