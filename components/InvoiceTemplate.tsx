"use client";

import React from "react";
import { Invoice, BusinessSettings } from "@/types";
import { formatCurrency, formatDate } from "@/lib/utils";

interface InvoiceTemplateProps {
  invoice: Invoice;
  settings?: BusinessSettings | null;
}

export default function InvoiceTemplate({ invoice, settings }: InvoiceTemplateProps) {
  const customer = invoice.customer;

  // Business info fallback to official template data
  const businessName = settings?.business_name || "Thuso – Rakhi's Kitchen";
  const tagline = settings?.tagline || "Tiffin Service • Catering • Party Orders";
  const phones = "Mob: 7875732006 | 7385843281";
  const addressLines = [
    "Green Park, Lohegaon Wagoli Road,",
    "Opposite Yojna Poultry Farm,",
    "Lohegaon, Pune – Maharashtra",
  ];
  const upiPhone = settings?.upi_id || "7875732006";
  const acName = settings?.account_name || "Rakhi";

  // Derive or fallback financials
  const items = invoice.items && invoice.items.length > 0 ? invoice.items : [];
  
  // Subtotal
  const computedSubtotal =
    invoice.subtotal !== undefined
      ? invoice.subtotal
      : items.reduce((sum, item) => sum + (item.unit_price > 0 ? item.amount : 0), 0) ||
        invoice.total_amount;

  // Discount
  const discountAmount =
    invoice.discount_amount !== undefined
      ? invoice.discount_amount
      : items
          .filter((it) => it.amount < 0 || it.meal_type === "discount")
          .reduce((sum, it) => sum + Math.abs(it.amount), 0);

  // Delivery Charges
  const deliveryCharges = invoice.delivery_charges !== undefined ? invoice.delivery_charges : 0;

  // GST
  const gstAmount = invoice.gst_amount !== undefined ? invoice.gst_amount : 0;

  // Grand Total
  const grandTotal = invoice.total_amount;

  // Advance Paid & Balance Due
  const advancePaid = invoice.advance_paid !== undefined ? invoice.advance_paid : invoice.paid_amount;
  const balanceDue = invoice.balance_due;

  // Formatted date
  const invoiceDate = formatDate(invoice.created_at);
  const dueDate = formatDate(invoice.due_date);
  const isCatering =
    invoice.invoice_number?.startsWith("CAT-") ||
    invoice.order_type?.toLowerCase().includes("catering") ||
    invoice.notes?.toLowerCase().includes("catering");
  const orderType = invoice.order_type || (isCatering ? "Catering Order" : "Daily Tiffin");

  return (
    <div className="w-full max-w-4xl mx-auto bg-white rounded-2xl overflow-hidden shadow-md border border-stone-200 print:border-none print:shadow-none print:rounded-none text-stone-800">
      {/* 1. Header (Dark Navy/Charcoal Band) */}
      <div className="bg-[#181c24] text-white px-6 sm:px-10 py-6 sm:py-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        {/* Left: Thuso Logo on black background card for maximum contrast */}
        <div className="flex items-center gap-3">
          <div className="bg-black border border-stone-800 rounded-xl p-2 shadow-md flex items-center justify-center">
            <img
              src="/logo.png"
              alt="Thuso - Rakhi's Kitchen"
              className="h-12 sm:h-14 w-auto object-contain"
            />
          </div>
        </div>

        {/* Right: INVOICE title & info */}
        <div className="text-left sm:text-right space-y-1">
          <h1 className="text-3xl sm:text-4xl font-black tracking-wider text-[#e5a93c] uppercase font-sans">
            INVOICE
          </h1>
          <p className="text-xs sm:text-sm text-stone-200 font-medium tracking-wide">
            {tagline}
          </p>
          <p className="text-xs sm:text-sm text-white font-bold tracking-wide">
            {phones}
          </p>
        </div>
      </div>

      {/* Gold Accent Divider */}
      <div className="h-1.5 bg-[#e5a93c] w-full" />

      {/* 2. Addresses & Meta Details Grid */}
      <div className="px-6 sm:px-10 py-6 sm:py-8 bg-white grid grid-cols-1 md:grid-cols-3 gap-6 text-xs sm:text-[13px] border-b border-stone-100">
        {/* Column 1: FROM */}
        <div className="space-y-1 leading-relaxed">
          <div className="text-[11px] font-bold text-stone-400 uppercase tracking-widest mb-1.5">
            FROM
          </div>
          <div className="text-sm sm:text-base font-extrabold text-stone-900">
            {businessName}
          </div>
          {addressLines.map((line, idx) => (
            <div key={idx} className="text-stone-600">
              {line}
            </div>
          ))}
          <div className="font-semibold text-stone-800 pt-0.5">
            Mob: 7875732006 / 7385843281
          </div>
        </div>

        {/* Column 2: BILL TO */}
        <div className="space-y-1 leading-relaxed">
          <div className="text-[11px] font-bold text-stone-400 uppercase tracking-widest mb-1.5">
            BILL TO
          </div>
          <div className="text-sm sm:text-base font-extrabold text-stone-900">
            {customer?.name || "Valued Customer"}
          </div>
          <div className="text-stone-600">
            {customer?.address || "Lohegaon / Wagholi, Pune"}
          </div>
          {customer?.company && (
            <div className="text-stone-500 italic text-[11px]">{customer.company}</div>
          )}
          <div className="font-semibold text-stone-800 pt-0.5">
            Mob: {customer?.phone || "—"}
          </div>
        </div>

        {/* Column 3: Invoice Info Box */}
        <div className="flex md:justify-end">
          <div className="w-full md:max-w-[240px] border border-stone-200/90 rounded-xl p-3.5 bg-stone-50/60 shadow-2xs space-y-2 text-xs">
            <div className="flex items-center justify-between pb-1.5 border-b border-stone-200">
              <span className="text-stone-500 font-medium">Invoice No.</span>
              <span className="font-bold text-stone-900 font-mono text-[13px]">
                {invoice.invoice_number}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500 font-medium">Date</span>
              <span className="font-semibold text-stone-800">{invoiceDate}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-stone-500 font-medium">Due Date</span>
              <span className="font-semibold text-stone-800">{dueDate}</span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-stone-100">
              <span className="text-stone-500 font-medium">Order Type</span>
              <span className="font-bold text-stone-800 text-right">{orderType}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Items Table */}
      <div className="px-6 sm:px-10 py-4">
        <div className="overflow-x-auto rounded-xl border border-stone-200/80">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#181c24] text-[#e5a93c] text-[11px] font-extrabold uppercase tracking-wider">
                <th className="py-3 px-3.5 text-center w-12 border-r border-stone-700/60">#</th>
                <th className="py-3 px-4">DESCRIPTION</th>
                <th className="py-3 px-4 text-center sm:text-right w-24">QTY</th>
                <th className="py-3 px-4 text-right w-28">RATE</th>
                <th className="py-3 px-4 text-right w-32">AMOUNT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200 text-stone-700">
              {items
                .filter((it) => it.meal_type !== "discount" && it.unit_price > 0)
                .map((item, index) => {
                  const unitLabel =
                    item.unit ||
                    (item.meal_type === "lunch" || item.meal_type === "dinner"
                      ? "days"
                      : item.meal_type === "extra"
                      ? "pcs"
                      : "");
                  return (
                    <tr key={item.id || index} className="hover:bg-stone-50/70 transition-colors">
                      <td className="py-3.5 px-3.5 text-center font-bold text-stone-500 border-r border-stone-100">
                        {index + 1}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-stone-800">
                        {item.description}
                      </td>
                      <td className="py-3.5 px-4 text-center sm:text-right font-medium text-stone-600 whitespace-nowrap">
                        {item.quantity} {unitLabel}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-stone-700 whitespace-nowrap">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-stone-900 whitespace-nowrap">
                        {formatCurrency(item.amount)}
                      </td>
                    </tr>
                  );
                })}

              {items.filter((it) => it.meal_type !== "discount" && it.unit_price > 0).length === 0 && (
                <tr>
                  <td className="py-3.5 px-3.5 text-center font-bold text-stone-500">1</td>
                  <td className="py-3.5 px-4 font-semibold text-stone-800">
                    Monthly Tiffin Service ({invoice.billing_month})
                  </td>
                  <td className="py-3.5 px-4 text-center sm:text-right font-medium text-stone-600">
                    1 month
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-stone-700">
                    {formatCurrency(invoice.total_amount)}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono font-bold text-stone-900">
                    {formatCurrency(invoice.total_amount)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Payment Details & Totals Summary */}
      <div className="px-6 sm:px-10 py-6 grid grid-cols-1 md:grid-cols-2 gap-8 text-xs sm:text-[13px]">
        {/* Left: Payment Details */}
        <div className="space-y-3">
          <div className="font-extrabold uppercase tracking-wider text-stone-900 text-[11px]">
            PAYMENT DETAILS
          </div>

          <div className="space-y-1.5 text-stone-700 leading-relaxed">
            <div className="flex items-center gap-1.5">
              <span className="font-medium text-stone-600">UPI / GPay / PhonePe:</span>
              <span className="font-bold text-stone-900 font-mono text-sm">{upiPhone}</span>
            </div>

            <div className="text-stone-600">Cash / Bank transfer accepted</div>

            <div className="pt-1 flex items-center gap-2">
              <span className="font-medium text-stone-600">A/c Name:</span>
              <span className="font-bold text-stone-900">{acName}</span>
              <span className="text-stone-400 font-mono text-xs hidden sm:inline">
                _____________________
              </span>
            </div>

            <div className="pt-1 flex items-center flex-wrap gap-2">
              <span className="font-medium text-stone-600">Payment mode:</span>
              <span className="text-stone-400 font-mono text-xs hidden sm:inline">
                _______________
              </span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs">
                ADVANCE PAID
              </span>
            </div>
          </div>
        </div>

        {/* Right: Calculations Breakdown */}
        <div className="space-y-2">
          {/* Subtotal */}
          <div className="flex justify-between items-center py-1 text-stone-600 font-medium">
            <span>Subtotal</span>
            <span className="font-mono text-stone-800">{formatCurrency(computedSubtotal)}</span>
          </div>

          {/* Discount if present */}
          {discountAmount > 0 && (
            <div className="flex justify-between items-center py-1 text-rose-600 font-semibold">
              <span>Discount {invoice.discount_percent ? `(${invoice.discount_percent}%)` : ""}</span>
              <span className="font-mono">-{formatCurrency(discountAmount)}</span>
            </div>
          )}

          {/* Delivery Charges */}
          {deliveryCharges > 0 && (
            <div className="flex justify-between items-center py-1 text-stone-600 font-medium">
              <span>Delivery Charges</span>
              <span className="font-mono text-stone-800">{formatCurrency(deliveryCharges)}</span>
            </div>
          )}

          {/* GST if applicable */}
          {gstAmount > 0 && (
            <div className="flex justify-between items-center py-1 text-stone-600 font-medium">
              <span>GST (5%)</span>
              <span className="font-mono text-stone-800">{formatCurrency(gstAmount)}</span>
            </div>
          )}

          {/* GRAND TOTAL (Dark Highlighted Banner) */}
          <div className="bg-[#181c24] text-white px-4 py-3 rounded-xl flex items-center justify-between shadow-xs my-2">
            <span className="text-xs font-black uppercase tracking-wider text-stone-200">
              GRAND TOTAL
            </span>
            <span className="text-lg sm:text-xl font-black font-mono text-[#e5a93c]">
              {formatCurrency(grandTotal)}
            </span>
          </div>

          {/* Advance Paid */}
          <div className="flex justify-between items-center py-1 text-stone-600 font-medium">
            <span>Advance Paid</span>
            <span className="font-mono text-stone-700">{formatCurrency(advancePaid)}</span>
          </div>

          {/* Balance Due */}
          <div className="flex justify-between items-center py-1.5 border-t border-stone-200 text-stone-900">
            <span className="font-bold text-sm">Balance Due</span>
            <span className="font-mono font-black text-base sm:text-lg text-stone-900">
              {formatCurrency(balanceDue)}
            </span>
          </div>
        </div>
      </div>

      {/* 5. Terms & Conditions */}
      <div className="px-6 sm:px-10 pt-4 pb-6 border-t border-stone-100 text-xs">
        <div className="font-extrabold uppercase tracking-wider text-stone-900 text-[11px] mb-2.5">
          TERMS &amp; CONDITIONS
        </div>
        <ul className="space-y-1.5 text-stone-600 text-[11px] sm:text-xs leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="text-stone-400">•</span>
            <span>Monthly tiffin payment is to be made in advance, on or before the 5th of every month.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-stone-400">•</span>
            <span>Catering orders must be confirmed 48 hours before the event with 50% advance payment.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-stone-400">•</span>
            <span>Tiffin may be paused with at least 1 day prior notice; no refund for same-day cancellation.</span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-stone-400">•</span>
            <span>Please return tiffin boxes daily. Lost or damaged boxes will be charged.</span>
          </li>
        </ul>
      </div>

      {/* 6. Signature & Footer */}
      <div className="px-6 sm:px-10 pb-10 pt-6">
        <div className="w-56 sm:w-64 border-t border-stone-400 ml-auto mb-1.5" />
        <div className="text-xs font-bold text-stone-700 text-right">
          Authorised Signature – Rakhi&apos;s Kitchen
        </div>
      </div>
    </div>
  );
}
