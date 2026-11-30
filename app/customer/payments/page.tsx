"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { CreditCard, CheckCircle2 } from "lucide-react";
import { Payment } from "@/types";
import { formatCurrency, formatDate, getPaymentMethodLabel } from "@/lib/utils";

export default function CustomerPaymentsPage() {
  const searchParams = useSearchParams();
  const [customerId, setCustomerId] = useState<string>(searchParams.get("customer") || "");

  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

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

  useEffect(() => {
    if (!customerId) {
      setLoading(false);
      return;
    }
    fetch(`/api/payments?customerId=${customerId}`)
      .then((res) => res.json())
      .then((data) => setPayments(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [customerId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Payment Receipts</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Receipts for payments credited to your account.
        </p>
      </div>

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
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-400">
                    Loading receipts...
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-stone-500">
                    No payment history recorded yet.
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50/60">
                    <td className="py-3.5 px-4 font-mono font-bold text-stone-900">
                      {p.receipt_number}
                    </td>
                    <td className="py-3.5 px-4 text-stone-600">{formatDate(p.payment_date)}</td>
                    <td className="py-3.5 px-4 font-bold text-emerald-700 text-sm">
                      {formatCurrency(p.amount)}
                    </td>
                    <td className="py-3.5 px-4 font-medium text-stone-700">
                      {getPaymentMethodLabel(p.payment_method)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-[11px] text-stone-400">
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
