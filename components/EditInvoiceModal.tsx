"use client";

import { useState, useEffect, useMemo } from "react";
import { X, Plus, Trash2, Save, Loader2, Edit3, AlertCircle } from "lucide-react";
import { Invoice } from "@/types";
import { formatCurrency, getTodayDateIST, cn } from "@/lib/utils";

interface EditInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: Invoice | null;
  onSaved: (updated: Invoice) => void;
  onNotify?: (msg: string) => void;
}

interface EditableRow {
  id: string;
  description: string;
  quantity: string;
  unit_price: string;
  meal_type: string;
}

function toIsoDate(val?: string | null): string {
  if (!val) return getTodayDateIST();
  const s = String(val).slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : getTodayDateIST();
}

export default function EditInvoiceModal({
  isOpen,
  onClose,
  invoice,
  onSaved,
  onNotify,
}: EditInvoiceModalProps) {
  const [rows, setRows] = useState<EditableRow[]>([]);
  const [discount, setDiscount] = useState("0");
  const [deliveryCharges, setDeliveryCharges] = useState("0");
  const [gstPercent, setGstPercent] = useState("0");
  const [status, setStatus] = useState<"paid" | "partially_paid" | "issued" | "overdue" | "cancelled">("issued");
  const [paidAmount, setPaidAmount] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "cash" | "bank_transfer">("upi");
  const [invoiceDate, setInvoiceDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !invoice) return;

    const allItems = invoice.items || [];
    const regularRows = allItems.filter(
      (it) => it.meal_type !== "discount" && it.meal_type !== "adjustment" && Number(it.unit_price) >= 0
    );

    if (regularRows.length > 0) {
      setRows(
        regularRows.map((it) => ({
          id: it.id || `${Date.now()}-${Math.random()}`,
          description: it.description || "",
          quantity: String(it.quantity || 1),
          unit_price: String(it.unit_price || 0),
          meal_type: it.meal_type || "lunch",
        }))
      );
    } else {
      setRows([
        {
          id: "row-1",
          description: `Invoice Service (${invoice.billing_month})`,
          quantity: "1",
          unit_price: String(invoice.total_amount || 0),
          meal_type: invoice.invoice_number?.startsWith("CAT-") ? "extra" : "lunch",
        },
      ]);
    }

    const discItem = allItems.find((it) => it.meal_type === "discount");
    const delivItem = allItems.find(
      (it) => it.meal_type === "adjustment" && it.description === "Delivery Charges"
    );
    const gstItem = allItems.find(
      (it) => it.meal_type === "adjustment" && it.description?.startsWith("GST")
    );

    const discVal =
      invoice.discount_amount !== undefined
        ? Number(invoice.discount_amount)
        : discItem
          ? Math.abs(Number(discItem.amount || 0))
          : 0;
    const delivVal =
      invoice.delivery_charges !== undefined
        ? Number(invoice.delivery_charges)
        : delivItem
          ? Number(delivItem.amount || 0)
          : 0;

    let inferredGstPct = "0";
    if (gstItem && gstItem.description) {
      const m = gstItem.description.match(/GST\s*\(([\d.]+)%\)/i);
      if (m && m[1]) inferredGstPct = m[1];
    }

    setDiscount(String(discVal));
    setDeliveryCharges(String(delivVal));
    setGstPercent(inferredGstPct);

    const invStatus =
      invoice.status === "paid" || invoice.balance_due <= 0
        ? invoice.status === "cancelled"
          ? "cancelled"
          : "paid"
        : invoice.status === "partially_paid"
          ? "partially_paid"
          : invoice.status === "overdue"
            ? "overdue"
            : "issued";
    setStatus(invStatus);
    setPaidAmount(String(invoice.paid_amount || 0));
    setPaymentMethod("upi");
    setInvoiceDate(toIsoDate(invoice.invoice_date || invoice.created_at));
    setDueDate(toIsoDate(invoice.due_date));
    setNotes(invoice.notes || "");
    setError(null);
  }, [isOpen, invoice]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const preview = useMemo(() => {
    const subtotal = rows.reduce((s, r) => {
      const q = Math.max(0, Number(r.quantity) || 0);
      const p = Math.max(0, Number(r.unit_price) || 0);
      return s + q * p;
    }, 0);
    const disc = Math.max(0, Number(discount) || 0);
    const deliv = Math.max(0, Number(deliveryCharges) || 0);
    const gstPct = Math.max(0, Number(gstPercent) || 0);
    const baseAfterDisc = Math.max(0, subtotal - disc + deliv);
    const gstAmt = Math.round(((baseAfterDisc * gstPct) / 100) * 100) / 100;
    const grandTotal = Math.max(0, Math.round((baseAfterDisc + gstAmt) * 100) / 100);

    let effectivePaid = 0;
    if (status === "paid") effectivePaid = grandTotal;
    else if (status === "partially_paid") {
      effectivePaid = Math.min(grandTotal, Math.max(0, Number(paidAmount) || 0));
    }
    const balanceDue =
      status === "cancelled" ? 0 : Math.max(0, Math.round((grandTotal - effectivePaid) * 100) / 100);

    return { subtotal, disc, deliv, gstAmt, grandTotal, effectivePaid, balanceDue };
  }, [rows, discount, deliveryCharges, gstPercent, status, paidAmount]);

  if (!isOpen || !invoice) return null;

  const handleAddRow = () => {
    setRows((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description: "",
        quantity: "1",
        unit_price: "0",
        meal_type: invoice.invoice_number?.startsWith("CAT-") ? "extra" : "lunch",
      },
    ]);
  };

  const handleUpdateRow = (id: string, field: keyof EditableRow, value: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, [field]: value } : r)));
  };

  const handleRemoveRow = (id: string) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((r) => r.id !== id) : prev));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validItems = rows
      .filter((r) => r.description.trim() && Number(r.quantity) > 0)
      .map((r) => ({
        description: r.description.trim(),
        quantity: Math.max(1, Math.round(Number(r.quantity) || 1)),
        unit_price: Math.max(0, Number(r.unit_price) || 0),
        meal_type: r.meal_type,
      }));

    if (validItems.length === 0) {
      setError("Please keep at least one line item with a description and quantity.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/invoices/${invoice.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: validItems,
          discount: Number(discount) || 0,
          deliveryCharges: Number(deliveryCharges) || 0,
          gstPercent: Number(gstPercent) || 0,
          status,
          paidAmount: status === "partially_paid" ? Number(paidAmount) || 0 : undefined,
          paymentMethod,
          invoiceDate,
          dueDate,
          notes,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update invoice");
      }

      onNotify?.(`Invoice ${data.invoice_number} updated across website & reports.`);
      onSaved(data);
      onClose();
    } catch (err: any) {
      setError(err.message || "Error updating invoice");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/65 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-stone-200 bg-stone-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-600 text-white">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Edit Invoice ({invoice.invoice_number})
              </h2>
              <p className="text-[11px] text-stone-500">
                {invoice.customer?.name || "Customer"} • Changes sync across dashboard, bills & all reports
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/70"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Items & Prices */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                Items &amp; Prices
              </label>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-2">
              {rows.map((r) => (
                <div
                  key={r.id}
                  className="grid grid-cols-12 gap-2 items-center bg-stone-50 p-2.5 rounded-xl border border-stone-200"
                >
                  <div className="col-span-12 sm:col-span-6">
                    <input
                      type="text"
                      required
                      value={r.description}
                      onChange={(e) => handleUpdateRow(r.id, "description", e.target.value)}
                      placeholder="Item / meal description"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs sm:text-sm"
                    />
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      min="1"
                      required
                      value={r.quantity}
                      onChange={(e) => handleUpdateRow(r.id, "quantity", e.target.value)}
                      placeholder="Qty"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs sm:text-sm text-center"
                    />
                  </div>
                  <div className="col-span-6 sm:col-span-3">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={r.unit_price}
                      onChange={(e) => handleUpdateRow(r.id, "unit_price", e.target.value)}
                      placeholder="Price (₹)"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-stone-300 bg-white text-xs sm:text-sm text-right font-semibold"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(r.id)}
                      disabled={rows.length === 1}
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Adjustments */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Discount (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Delivery (₹)</label>
              <input
                type="number"
                min="0"
                step="any"
                value={deliveryCharges}
                onChange={(e) => setDeliveryCharges(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">GST (%)</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>
          </div>

          {/* Payment Status Section */}
          <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-3">
            <div className="font-bold uppercase tracking-wider text-stone-700 text-[11px]">
              Payment Status
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
              {(
                [
                  { id: "issued", label: "Unpaid", activeCls: "bg-rose-600 text-white border-rose-600" },
                  { id: "paid", label: "Paid (Full)", activeCls: "bg-emerald-600 text-white border-emerald-600" },
                  { id: "partially_paid", label: "Partial Paid", activeCls: "bg-amber-600 text-white border-amber-600" },
                  { id: "overdue", label: "Overdue", activeCls: "bg-rose-800 text-white border-rose-800" },
                  { id: "cancelled", label: "Cancelled", activeCls: "bg-stone-700 text-white border-stone-700" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setStatus(opt.id)}
                  className={cn(
                    "px-2.5 py-2 rounded-lg border text-xs font-bold transition-all",
                    status === opt.id
                      ? opt.activeCls
                      : "bg-white text-stone-700 border-stone-200 hover:bg-stone-100"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {(status === "paid" || status === "partially_paid") && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {status === "partially_paid" && (
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Paid Amount (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max={preview.grandTotal}
                      step="any"
                      value={paidAmount}
                      onChange={(e) => setPaidAmount(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-sm font-bold"
                    />
                  </div>
                )}
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">Payment Method</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as "upi" | "cash" | "bank_transfer")
                    }
                    className="w-full px-3 py-1.5 rounded-xl border border-stone-300 bg-white text-sm"
                  >
                    <option value="upi">UPI</option>
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Dates & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">
                Invoice Date (Bill Date)
              </label>
              <input
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-stone-300 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1">Invoice Note</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-stone-300 text-xs sm:text-sm"
            />
          </div>

          {/* Live Summary Banner */}
          <div className="bg-stone-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-stone-300 space-y-0.5">
              <div>
                Updated Total:{" "}
                <strong className="text-amber-400 text-sm">
                  {formatCurrency(preview.grandTotal)}
                </strong>
              </div>
              <div>
                Paid: <strong className="text-emerald-400">{formatCurrency(preview.effectivePaid)}</strong>{" "}
                • Balance Due:{" "}
                <strong className="text-rose-300">{formatCurrency(preview.balanceDue)}</strong>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-stone-600 text-stone-200 hover:bg-stone-800 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save Changes</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
