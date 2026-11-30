"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calculator,
  Receipt,
  CheckCircle2,
  AlertCircle,
  FileText,
  ArrowRight,
  Sparkles,
  MessageSquare,
  Download,
  Share2,
} from "lucide-react";
import { Customer, Invoice } from "@/types";
import { formatCurrency } from "@/lib/utils";
import {
  shareInvoiceWhatsAppText,
  shareInvoiceWhatsAppPdf,
  downloadInvoicePdf,
} from "@/lib/pdfGenerator";
import WhatsAppShareModal from "@/components/WhatsAppShareModal";

export default function BillingEnginePage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [billingMonth, setBillingMonth] = useState<string>("2026-11");
  const [discount, setDiscount] = useState<number>(0);
  const [orderType, setOrderType] = useState<string>("Daily Tiffin");
  const [deliveryCharges, setDeliveryCharges] = useState<number>(0);
  const [gstPercent, setGstPercent] = useState<number>(0);
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [notes, setNotes] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [successInvoiceId, setSuccessInvoiceId] = useState<string | null>(null);
  const [generatedInvoice, setGeneratedInvoice] = useState<Invoice | null>(null);
  const [sharingPdf, setSharingPdf] = useState<boolean>(false);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [shareModalMode, setShareModalMode] = useState<"text" | "pdf">("text");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  useEffect(() => {
    fetch("/api/customers")
      .then((res) => res.json())
      .then((data) => {
        setCustomers(data);
        if (data.length > 0) setSelectedCustomerId(data[0].id);
      })
      .catch(console.error);
  }, []);

  // Optional extra items for catering / party orders
  const [extraItems, setExtraItems] = useState<
    Array<{ description: string; quantity: number; unit: string; unit_price: number }>
  >([]);

  const addExtraItem = () => {
    setExtraItems([
      ...extraItems,
      { description: "", quantity: 1, unit: "pcs", unit_price: 0 },
    ]);
  };

  const removeExtraItem = (index: number) => {
    setExtraItems(extraItems.filter((_, i) => i !== index));
  };

  const updateExtraItem = (
    index: number,
    field: "description" | "quantity" | "unit" | "unit_price",
    val: any
  ) => {
    const updated = [...extraItems];
    updated[index] = { ...updated[index], [field]: val };
    setExtraItems(updated);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId) return;
    setLoading(true);
    setError(null);
    setSuccessInvoiceId(null);
    setGeneratedInvoice(null);

    try {
      const validCustomItems = extraItems.filter(
        (it) => it.description.trim() && it.quantity > 0 && it.unit_price > 0
      );

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: selectedCustomerId,
          billingMonth,
          orderType,
          discount: Number(discount) || 0,
          deliveryCharges: Number(deliveryCharges) || 0,
          gstPercent: Number(gstPercent) || 0,
          advancePaid: Number(advancePaid) || 0,
          customItems: validCustomItems,
          notes,
        }),
      });

      if (res.ok) {
        const inv = await res.json();
        setSuccessInvoiceId(inv.id);
        setGeneratedInvoice(inv);
      } else {
        const err = await res.json();
        setError(err.error || "Failed to generate invoice");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Billing Engine</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Generate accurate monthly tiffin bills from verified delivery records. Supports per-tiffin, fixed monthly, and custom discounts.
        </p>
      </div>

      {toastMessage && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {successInvoiceId && generatedInvoice && (
        <div className="p-5 sm:p-6 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 space-y-4 shadow-sm animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200/80 pb-3.5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <h2 className="font-extrabold text-sm sm:text-base text-emerald-950">
                  Bill Generated Successfully!
                </h2>
                <p className="text-xs text-emerald-800">
                  Invoice <span className="font-bold">{generatedInvoice.invoice_number}</span> for{" "}
                  <span className="font-bold">{generatedInvoice.customer?.name}</span> ({generatedInvoice.billing_month})
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-xs text-emerald-800 font-semibold">Total Bill Amount</div>
              <div className="text-lg font-black text-emerald-950">
                {formatCurrency(generatedInvoice.total_amount)}
              </div>
            </div>
          </div>

          {/* Dual WhatsApp Sharing Options */}
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 mb-2">
              Share Bill with Customer:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Option 1: Share Text on WhatsApp */}
              <button
                type="button"
                onClick={() => {
                  setShareModalMode("text");
                  setShareModalOpen(true);
                }}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all hover:shadow"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Share Bill Text on WhatsApp</span>
              </button>

              {/* Option 2: Share PDF on WhatsApp */}
              <button
                type="button"
                onClick={() => {
                  setShareModalMode("pdf");
                  setShareModalOpen(true);
                }}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#181c24] hover:bg-black text-[#e5a93c] border border-stone-800 font-bold text-xs shadow-sm transition-all hover:shadow"
              >
                <FileText className="w-4 h-4 text-[#e5a93c]" />
                <span>Share Bill PDF on WhatsApp</span>
              </button>
            </div>
          </div>

          {/* Quick Actions (Download PDF & Full View) */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5 border-t border-emerald-200/80">
            <button
              type="button"
              onClick={() => {
                downloadInvoicePdf(generatedInvoice);
                showToast(`Downloaded Thuso_Invoice_${generatedInvoice.invoice_number}.pdf`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-900 font-semibold text-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              <span>Download PDF</span>
            </button>

            <Link
              href={`/admin/invoices/${successInvoiceId}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-all shadow-2xs"
            >
              <span>View &amp; Print Bill</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/admin/invoices"
              className="text-xs font-semibold text-emerald-800 hover:underline ml-auto"
            >
              View all invoices →
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-2xs">
        <form onSubmit={handleGenerate} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Select Customer *
              </label>
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600 cursor-pointer"
              >
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.customer_number})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Billing Month *
              </label>
              <input
                type="month"
                required
                value={billingMonth}
                onChange={(e) => setBillingMonth(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Order Type
              </label>
              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600 cursor-pointer"
              >
                <option value="Daily Tiffin">Daily Tiffin</option>
                <option value="Tiffin + Catering">Tiffin + Catering</option>
                <option value="Monthly Subscription">Monthly Subscription</option>
                <option value="Party Order">Party Order</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Special Note / Memo on Invoice
              </label>
              <input
                type="text"
                placeholder="e.g. November tiffin & party order"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Discount (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={discount}
                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Delivery Charges (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={deliveryCharges}
                onChange={(e) => setDeliveryCharges(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                GST (%)
              </label>
              <input
                type="number"
                min="0"
                max="28"
                step="any"
                value={gstPercent}
                onChange={(e) => setGstPercent(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Advance Paid (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={advancePaid}
                onChange={(e) => setAdvancePaid(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>
          </div>

          {/* Optional Extra Line Items (e.g. Catering, Sweets, Snacks) */}
          <div className="pt-2 border-t border-stone-100">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-stone-800">
                Custom / Catering Line Items (Optional)
              </span>
              <button
                type="button"
                onClick={addExtraItem}
                className="text-xs font-semibold text-thuso-600 hover:text-thuso-700 hover:underline"
              >
                + Add Item (e.g. Catering, Sweets)
              </button>
            </div>

            {extraItems.length > 0 && (
              <div className="space-y-2 mb-3">
                {extraItems.map((item, idx) => (
                  <div key={idx} className="flex flex-wrap items-center gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200/70">
                    <input
                      type="text"
                      placeholder="Item name (e.g. Catering Buffet, Sweet Dish)"
                      value={item.description}
                      onChange={(e) => updateExtraItem(idx, "description", e.target.value)}
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs bg-white"
                    />
                    <input
                      type="number"
                      placeholder="Qty"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => updateExtraItem(idx, "quantity", parseFloat(e.target.value) || 0)}
                      className="w-16 px-2 py-1.5 rounded-lg border border-stone-200 text-xs bg-white text-center"
                    />
                    <input
                      type="text"
                      placeholder="Unit (days/pcs/guests)"
                      value={item.unit}
                      onChange={(e) => updateExtraItem(idx, "unit", e.target.value)}
                      className="w-20 px-2 py-1.5 rounded-lg border border-stone-200 text-xs bg-white text-center"
                    />
                    <input
                      type="number"
                      placeholder="Rate (₹)"
                      min="0"
                      value={item.unit_price}
                      onChange={(e) => updateExtraItem(idx, "unit_price", parseFloat(e.target.value) || 0)}
                      className="w-20 px-2 py-1.5 rounded-lg border border-stone-200 text-xs bg-white text-right"
                    />
                    <button
                      type="button"
                      onClick={() => removeExtraItem(idx)}
                      className="text-rose-500 hover:text-rose-700 text-xs font-bold px-2 py-1"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 text-xs text-stone-600 space-y-1">
            <div className="font-semibold text-stone-800">Billing Principle:</div>
            <p>
              Charges are strictly computed from actual delivery entries (marked <em>Delivered</em> or <em>Extra</em>) during the selected period. Cancelled or unfulfilled days are never billed.
            </p>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-thuso-600/30 transition-all disabled:opacity-50"
            >
              <Calculator className="w-4 h-4" />
              <span>{loading ? "Calculating & Generating..." : "Generate Monthly Bill"}</span>
            </button>
          </div>
        </form>
      </div>

      <WhatsAppShareModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        invoice={generatedInvoice}
        initialMode={shareModalMode}
        onNotify={showToast}
      />
    </div>
  );
}
