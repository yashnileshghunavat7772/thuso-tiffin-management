"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Printer,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Share2,
  FileText,
  MessageSquare,
  Download,
  Edit3,
  Trash2,
  Loader2,
} from "lucide-react";
import { Invoice, BusinessSettings } from "@/types";
import { formatCurrency } from "@/lib/utils";
import InvoiceTemplate from "@/components/InvoiceTemplate";
import WhatsAppShareModal from "@/components/WhatsAppShareModal";
import EditInvoiceModal from "@/components/EditInvoiceModal";
import RazorpayCheckoutButton from "@/components/RazorpayCheckoutButton";
import {
  downloadInvoicePdf,
} from "@/lib/pdfGenerator";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { CardsListSkeleton } from "@/components/ui/Skeleton";

export default function InvoiceDetailPage() {
  const { toast } = useFeedback();
  const params = useParams();
  const router = useRouter();
  const invoiceId = params.id as string;

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<string>("upi");
  const [payTxnId, setPayTxnId] = useState<string>("");
  const [payNotes, setPayNotes] = useState<string>("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareModalMode, setShareModalMode] = useState<"text" | "pdf">("text");
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchInvoice = async () => {
    setLoading(true);
    try {
      const resInv = await fetch(`/api/invoices/${invoiceId}`, { cache: "no-store" });
      if (resInv.ok) {
        const data = await resInv.json();
        setInvoice(data);
        setPayAmount(data.balance_due || 0);
        const ownerProviderId = data.customer?.provider_id || "";
        const resSet = await fetch(
          ownerProviderId ? `/api/settings?providerId=${encodeURIComponent(ownerProviderId)}` : "/api/settings",
          { cache: "no-store" }
        );
        if (resSet.ok) {
          const setData = await resSet.json();
          setSettings(setData);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (invoiceId) fetchInvoice();
  }, [invoiceId]);

  useEffect(() => {
    if (!payModalOpen && !deleteModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPayModalOpen(false);
        setDeleteModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [payModalOpen, deleteModalOpen]);

  const handlePrint = () => {
    window.print();
  };

  const handleShareText = () => {
    if (!invoice) return;
    setShareModalMode("text");
    setShareModalOpen(true);
  };

  const handleSharePdf = () => {
    if (!invoice) return;
    setShareModalMode("pdf");
    setShareModalOpen(true);
  };

  const handleDownloadPdf = () => {
    if (!invoice) return;
    const name = downloadInvoicePdf(invoice, settings);
    toast(`Downloaded ${name}`, "success");
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoice || payAmount <= 0) return;
    setSavingPayment(true);

    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: invoice.customer_id,
          invoiceId: invoice.id,
          amount: Number(payAmount),
          paymentMethod: payMethod,
          transactionId: payTxnId || `OFFLINE-${Date.now()}`,
          notes: payNotes,
        }),
      });

      if (res.ok) {
        setPayModalOpen(false);
        toast("Payment recorded successfully!", "success");
        fetchInvoice();
      } else {
        const err = await res.json().catch(() => ({}));
        toast(err.error || "Failed to record payment.", "error");
      }
    } catch (err: any) {
      console.error(err);
      toast(err.message || "Error recording payment.", "error");
    } finally {
      setSavingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="h-8 w-44 rounded-lg bg-stone-200 animate-pulse" />
        <CardsListSkeleton count={2} />
      </div>
    );
  }

  if (!invoice) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-stone-500">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h2 className="text-base font-bold text-stone-900">Invoice not found</h2>
        <Link href="/admin/invoices" className="mt-3 inline-block text-xs text-thuso-600 hover:underline">
          ← Return to Invoices
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Action Bar (hidden on print) */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link
          href="/admin/invoices"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-thuso-600 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Invoices</span>
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {/* Option 1: WhatsApp Text */}
          <button
            onClick={handleShareText}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-xs"
            title="Share bill details as text message on WhatsApp"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp Text</span>
          </button>

          {/* Option 2: WhatsApp PDF */}
          <button
            onClick={handleSharePdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#181c24] hover:bg-black text-[#e5a93c] border border-stone-800 text-xs font-bold transition-all shadow-xs"
            title="Share official invoice PDF on WhatsApp"
          >
            <FileText className="w-3.5 h-3.5 text-[#e5a93c]" />
            <span>WhatsApp PDF</span>
          </button>

          {/* Download PDF file */}
          <button
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors shadow-2xs"
            title="Download PDF file to computer or phone"
          >
            <Download className="w-3.5 h-3.5 text-stone-500" />
            <span>Download PDF</span>
          </button>

          {invoice.balance_due > 0 && (
            <>
              <RazorpayCheckoutButton
                amount={invoice.balance_due}
                invoiceId={invoice.id}
                invoiceNumber={invoice.invoice_number}
                customerId={invoice.customer_id}
                customerName={invoice.customer?.name}
                customerPhone={invoice.customer?.phone}
                customerEmail={invoice.customer?.email}
                buttonText="Pay with Razorpay"
                onSuccess={() => {
                  toast("Payment successful! Balance updated.", "success");
                  fetchInvoice();
                }}
              />
              <button
                onClick={() => setPayModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold transition-all shadow-xs"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Record Offline Payment</span>
              </button>
            </>
          )}

          <button
            onClick={() => setEditModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition-colors shadow-2xs"
          >
            <Edit3 className="w-3.5 h-3.5" />
            <span>Edit Invoice</span>
          </button>

          <button
            onClick={() => setDeleteModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors shadow-2xs"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors shadow-2xs"
          >
            <Printer className="w-3.5 h-3.5 text-stone-500" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Render Official Template */}
      <div className="print:m-0">
        <InvoiceTemplate invoice={invoice} settings={settings} />
      </div>

      {/* Record Payment Modal */}
      {payModalOpen && (
        <div
          onClick={() => setPayModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-stone-900 text-base">Record Customer Payment</h3>
              <button onClick={() => setPayModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                ✕
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Payment Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={invoice.balance_due}
                  value={payAmount}
                  onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm font-bold text-stone-900"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Payment Method *
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white cursor-pointer"
                >
                  <option value="upi">UPI (GPay / PhonePe / Paytm - 7875732006)</option>
                  <option value="cash">Cash Received</option>
                  <option value="bank_transfer">Net Banking / NEFT</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Transaction Reference / UTR (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. UPI/20261129/776654"
                  value={payTxnId}
                  onChange={(e) => setPayTxnId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Paid in full for Nov bill"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPayment}
                  className="px-5 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold disabled:opacity-50"
                >
                  {savingPayment ? "Saving..." : "Confirm & Issue Receipt"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <WhatsAppShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        invoice={invoice}
        initialMode={shareModalMode}
        settings={settings}
        onNotify={(msg) => toast(msg, "success")}
      />

      <EditInvoiceModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        invoice={invoice}
        onSaved={(updated) => setInvoice(updated)}
        onNotify={(msg) => toast(msg, "success")}
      />

      {deleteModalOpen && (
        <div
          onClick={() => setDeleteModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-sm p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">Delete This Invoice?</h3>
                <p className="text-xs text-stone-600 mt-1">
                  Deleting <strong className="font-mono">{invoice.invoice_number}</strong> will
                  permanently remove it from billing, customer history, and all monthly reports.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    const res = await fetch(`/api/invoices/${invoice.id}`, {
                      method: "DELETE",
                    });
                    if (res.ok) {
                      toast("Invoice deleted permanently.", "success");
                      router.push("/admin/invoices");
                    } else {
                      const err = await res.json().catch(() => ({}));
                      toast(err.error || "Failed to delete invoice", "error");
                      setDeleteModalOpen(false);
                    }
                  } finally {
                    setDeleting(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Permanently</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
