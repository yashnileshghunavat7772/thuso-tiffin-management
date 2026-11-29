"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Receipt, Eye, CreditCard, CheckCircle2, Download } from "lucide-react";
import { Invoice } from "@/types";
import { formatCurrency, formatDate, getInvoiceStatusDetails, cn } from "@/lib/utils";

export default function CustomerBillsPage() {
  const searchParams = useSearchParams();
  const customerId = searchParams.get("customer") || "cust-001";

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/invoices?customerId=${customerId}`)
      .then((res) => res.json())
      .then((data) => setInvoices(data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [customerId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Invoices & Monthly Bills</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          View current and past monthly tiffin statements, itemized charges, and payment receipts.
        </p>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Month</th>
                <th className="py-3 px-4">Total Amount</th>
                <th className="py-3 px-4">Paid</th>
                <th className="py-3 px-4">Balance Due</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">View PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-400">
                    Loading your bills...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-stone-500">
                    No bills generated yet for your account.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const status = getInvoiceStatusDetails(inv.status);
                  return (
                    <tr key={inv.id} className="hover:bg-stone-50/60">
                      <td className="py-3.5 px-4 font-mono font-bold text-stone-900">
                        {inv.invoice_number}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-stone-700">{inv.billing_month}</td>
                      <td className="py-3.5 px-4 font-bold text-stone-900">
                        {formatCurrency(inv.total_amount)}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-emerald-700">
                        {formatCurrency(inv.paid_amount)}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-rose-600">
                        {formatCurrency(inv.balance_due)}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={cn("px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border", status.color)}>
                          {status.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <Link
                          href={`/admin/invoices/${inv.id}`}
                          className="font-semibold text-thuso-600 hover:underline inline-flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Invoice</span>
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
