"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { CreditCard, Search, ArrowUpRight, CheckCircle2, FileText } from "lucide-react";
import { Payment } from "@/types";
import { formatCurrency, formatDate, getPaymentMethodLabel, cn } from "@/lib/utils";
import { TableRowsSkeleton } from "@/components/ui/Skeleton";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [methodFilter, setMethodFilter] = useState("all");

  useEffect(() => {
    fetch("/api/payments", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setPayments(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filteredPayments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== "all" && p.payment_method !== methodFilter) return false;
      if (!q) return true;
      return (
        String(p.receipt_number || "").toLowerCase().includes(q) ||
        String(p.customer?.name || "").toLowerCase().includes(q) ||
        String(p.customer?.phone || "").toLowerCase().includes(q) ||
        String(p.transaction_id || "").toLowerCase().includes(q)
      );
    });
  }, [payments, search, methodFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Payments & Receipts</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Audited log of all customer payments across online UPI and recorded offline transactions.
        </p>
      </div>

      {/* Search & Method Filter */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by receipt #, customer, phone or transaction ID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-stone-600">Method:</span>
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 bg-white cursor-pointer"
          >
            <option value="all">All Methods</option>
            <option value="upi">UPI</option>
            <option value="cash">Cash</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="razorpay">Razorpay</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4">Receipt #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Transaction Ref</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-4">
                    <TableRowsSkeleton rows={5} cols={6} />
                  </td>
                </tr>
              ) : filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-14 text-center text-stone-500">
                    <CreditCard className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                    <div className="font-bold text-stone-800 text-sm">
                      {search || methodFilter !== "all"
                        ? "No matching payments found"
                        : "No payment records yet"}
                    </div>
                    <p className="text-xs text-stone-400 mt-1">
                      {search || methodFilter !== "all"
                        ? "Try adjusting your search or method filter."
                        : "Recorded offline payments and online receipts appear here automatically."}
                    </p>
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50/60">
                    <td className="py-3.5 px-4 font-mono font-bold text-stone-900">
                      {p.invoice_id ? (
                        <Link
                          href={`/admin/invoices/${p.invoice_id}`}
                          className="inline-flex items-center gap-1 hover:text-thuso-600 hover:underline"
                        >
                          <span>{p.receipt_number}</span>
                          <ArrowUpRight className="w-3 h-3 text-stone-400" />
                        </Link>
                      ) : (
                        p.receipt_number
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-stone-600">{formatDate(p.payment_date)}</td>
                    <td className="py-3.5 px-4">
                      {p.customer_id ? (
                        <Link
                          href={`/admin/customers/${p.customer_id}`}
                          className="font-bold text-stone-900 hover:text-thuso-600 hover:underline"
                        >
                          {p.customer?.name || "Customer"}
                        </Link>
                      ) : (
                        <div className="font-bold text-stone-900">{p.customer?.name}</div>
                      )}
                      <div className="text-[11px] text-stone-400">{p.customer?.phone}</div>
                    </td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700 text-sm tabular-nums">
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-stone-700">
                      {getPaymentMethodLabel(p.payment_method)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-stone-500">
                      {p.transaction_id || "—"}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {p.status}
                      </span>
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
