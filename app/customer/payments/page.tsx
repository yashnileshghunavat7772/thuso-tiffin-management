"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { CreditCard } from "lucide-react";
import { Payment } from "@/types";
import { formatCurrency, formatDate, getPaymentMethodLabel } from "@/lib/utils";
import { useResolvedCustomerId } from "@/lib/useResolvedCustomerId";
import { TableRowsSkeleton } from "@/components/ui/Skeleton";

export default function CustomerPaymentsPage() {
  const { customerId, resolving } = useResolvedCustomerId();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (resolving) return;
    if (!customerId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/payments?customerId=${customerId}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setPayments(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [customerId, resolving]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Payment Receipts</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Verified receipts for payments credited to your account.
        </p>
      </div>

      {loading || resolving ? (
        <TableRowsSkeleton rows={5} cols={6} />
      ) : payments.length === 0 ? (
        <div className="bg-white border border-dashed border-stone-300 rounded-2xl p-10 text-center space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
            <CreditCard className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-stone-900">No payments recorded yet</h3>
          <p className="text-xs text-stone-500">
            Completed UPI, Razorpay, cash, and bank payments will appear here with receipt numbers.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  <th className="py-3 px-4">Receipt #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Amount Paid</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Reference</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50/60">
                    <td className="py-3.5 px-4 font-mono font-bold text-stone-900">
                      {p.receipt_number}
                    </td>
                    <td className="py-3.5 px-4 text-stone-600">{formatDate(p.payment_date)}</td>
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
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
