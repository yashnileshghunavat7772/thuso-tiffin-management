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
} from "lucide-react";
import { Customer } from "@/types";
import { formatCurrency } from "@/lib/utils";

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
  const [error, setError] = useState<string | null>(null);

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

      {successInvoiceId && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-3">
          <div className="flex items-center gap-2.5 font-bold text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>Invoice Generated Successfully!</span>
          </div>
          <p className="text-xs text-emerald-800">
            Delivery records were compiled, line items calculated, and the invoice is now visible to the customer.
          </p>
          <div className="pt-1 flex items-center gap-3">
            <Link
              href={`/admin/invoices/${successInvoiceId}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold transition-all shadow-sm"
            >
              <span>View & Print PDF Invoice</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/admin/invoices"
              className="text-xs font-semibold text-emerald-800 hover:underline"
            >
              Go to all invoices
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
    </div>
  );
}
