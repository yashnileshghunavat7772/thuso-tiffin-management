"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Receipt, Eye, CreditCard, CheckCircle2, Download, X } from "lucide-react";
import { Invoice } from "@/types";
import { formatCurrency, formatDate, getInvoiceStatusDetails, cn } from "@/lib/utils";
import { downloadInvoicePdf } from "@/lib/pdfGenerator";
import InvoiceTemplate from "@/components/InvoiceTemplate";
import RazorpayCheckoutButton from "@/components/RazorpayCheckoutButton";

export default function CustomerBillsPage() {
  const searchParams = useSearchParams();
  const [customerId, setCustomerId] = useState<string>(searchParams.get("customer") || "");

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);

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
    const invoiceParam = searchParams.get("invoice");
    fetch(`/api/invoices?customerId=${customerId}`)
      .then((res) => res.json())
      .then((data) => {
        const list: Invoice[] = Array.isArray(data) ? data : [];
        setInvoices(list);
        if (invoiceParam && list.length > 0) {
          const matched = list.find((inv) => inv.id === invoiceParam);
          if (matched) {
            setViewInvoice(matched);
          }
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [customerId, searchParams]);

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
                        <div className="flex items-center justify-end gap-2">
                          {inv.balance_due > 0 && (
                            <RazorpayCheckoutButton
                              amount={inv.balance_due}
                              invoiceId={inv.id}
                              invoiceNumber={inv.invoice_number}
                              customerId={inv.customer_id}
                              customerName={inv.customer?.name}
                              customerPhone={inv.customer?.phone}
                              customerEmail={inv.customer?.email}
                              buttonText="Pay Now"
                              className="py-1 px-2.5 text-[11px]"
                              onSuccess={() => {
                                alert("Payment successful! Your meal bill has been marked paid.");
                                window.location.reload();
                              }}
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => downloadInvoicePdf(inv)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors"
                            title="Download PDF Invoice"
                          >
                            <Download className="w-3 h-3 text-stone-500" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewInvoice(inv)}
                            className="font-semibold text-thuso-600 hover:text-thuso-700 hover:underline inline-flex items-center gap-1 text-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer-Safe Invoice Modal */}
      {viewInvoice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-stone-200 flex flex-col">
            {/* Modal Header */}
            <div className="sticky top-0 z-10 bg-white border-b border-stone-100 px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-stone-900">
                  Invoice {viewInvoice.invoice_number}
                </h3>
                <p className="text-xs text-stone-500">
                  Billing Period: {viewInvoice.billing_month}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {viewInvoice.balance_due > 0 && (
                  <RazorpayCheckoutButton
                    amount={viewInvoice.balance_due}
                    invoiceId={viewInvoice.id}
                    invoiceNumber={viewInvoice.invoice_number}
                    customerId={viewInvoice.customer_id}
                    customerName={viewInvoice.customer?.name}
                    customerPhone={viewInvoice.customer?.phone}
                    customerEmail={viewInvoice.customer?.email}
                    buttonText={`Pay ₹${viewInvoice.balance_due}`}
                    onSuccess={() => {
                      alert("Payment successful! Your meal bill has been marked paid.");
                      window.location.reload();
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => downloadInvoicePdf(viewInvoice)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold transition-all shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewInvoice(null)}
                  className="p-1.5 rounded-xl border border-stone-200 text-stone-500 hover:bg-stone-100 hover:text-stone-800 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 flex-1">
              <InvoiceTemplate invoice={viewInvoice} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
