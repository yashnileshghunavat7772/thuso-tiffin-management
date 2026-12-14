"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  FileText,
  Search,
  Plus,
  Eye,
  IndianRupee,
  CheckCircle2,
  Clock,
  AlertCircle,
  Download,
  MessageSquare,
  Sparkles,
  Edit3,
  Trash2,
  Loader2,
} from "lucide-react";
import { Invoice } from "@/types";
import { formatCurrency, formatDate, getInvoiceStatusDetails, cn } from "@/lib/utils";
import WhatsAppShareModal from "@/components/WhatsAppShareModal";
import EditInvoiceModal from "@/components/EditInvoiceModal";

export default function InvoicesListPage() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [toast, setToast] = useState<string | null>(null);
  const [shareTargetInvoice, setShareTargetInvoice] = useState<Invoice | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareModalMode, setShareModalMode] = useState<"text" | "pdf">("text");
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const fetchInvoices = () => {
    setLoading(true);
    fetch(`/api/invoices?status=${statusFilter}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => setInvoices(Array.isArray(data) ? data : []))
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchInvoices();
  }, [statusFilter]);

  const handleConfirmDelete = async () => {
    if (!deletingInvoice) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/invoices/${deletingInvoice.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to delete invoice");
      }
      setInvoices((prev) => prev.filter((i) => i.id !== deletingInvoice.id));
      showToast(`Deleted invoice ${deletingInvoice.invoice_number}.`);
      setDeletingInvoice(null);
    } catch (err: any) {
      showToast(err.message || "Error deleting invoice");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Invoices & Billing</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Issued monthly tiffin invoices, payment balances, and PDF receipts.
          </p>
        </div>

        <Link
          href="/admin/billing"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-semibold shadow-sm shadow-thuso-600/30 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Generate New Invoice</span>
        </Link>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs flex items-center justify-between">
        <span className="text-xs font-semibold text-stone-600">Filter Invoices:</span>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 bg-white cursor-pointer"
        >
          <option value="all">All Invoices</option>
          <option value="issued">Issued / Unpaid</option>
          <option value="partially_paid">Partially Paid</option>
          <option value="paid">Fully Paid</option>
          <option value="overdue">Overdue</option>
        </select>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4">Invoice #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Billing Month</th>
                <th className="py-3 px-4">Total Amount</th>
                <th className="py-3 px-4">Paid</th>
                <th className="py-3 px-4">Balance Due</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-stone-400">
                    Loading invoices...
                  </td>
                </tr>
              ) : invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-stone-500 font-medium">
                    No invoices found. Use the Billing Engine to generate one.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => {
                  const status = getInvoiceStatusDetails(inv.status);
                  return (
                    <tr key={inv.id} className="hover:bg-stone-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-stone-900">
                        {inv.invoice_number}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-stone-900">{inv.customer?.name}</div>
                        <div className="text-[11px] text-stone-400">{inv.customer?.customer_number}</div>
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
                      <td className="py-3.5 px-4 text-stone-500">{formatDate(inv.due_date)}</td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setShareTargetInvoice(inv);
                              setShareModalMode("text");
                              setShareModalOpen(true);
                            }}
                            title="Share Bill on WhatsApp (Text or PDF)"
                            className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShareTargetInvoice(inv);
                              setShareModalMode("pdf");
                              setShareModalOpen(true);
                            }}
                            title="Share Bill PDF on WhatsApp"
                            className="p-1.5 rounded-lg text-amber-700 hover:text-amber-800 hover:bg-amber-50 transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingInvoice(inv)}
                            title="Edit Invoice Price or Paid/Unpaid Status"
                            className="p-1.5 rounded-lg text-stone-600 hover:text-amber-700 hover:bg-amber-50 transition-colors"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingInvoice(inv)}
                            title="Delete Invoice"
                            className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <Link
                            href={`/admin/invoices/${inv.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-thuso-600 hover:text-thuso-700 hover:underline ml-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View</span>
                          </Link>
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

      <WhatsAppShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        invoice={shareTargetInvoice}
        initialMode={shareModalMode}
        onNotify={showToast}
      />

      <EditInvoiceModal
        isOpen={!!editingInvoice}
        onClose={() => setEditingInvoice(null)}
        invoice={editingInvoice}
        onSaved={(updated) => {
          setInvoices((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
        }}
        onNotify={showToast}
      />

      {deletingInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">Delete Invoice?</h3>
                <p className="text-xs text-stone-600 mt-1">
                  This will permanently remove{" "}
                  <strong className="font-mono">{deletingInvoice.invoice_number}</strong> for{" "}
                  <strong>{deletingInvoice.customer?.name || "Customer"}</strong> across all bills
                  and monthly reports.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingInvoice(null)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
