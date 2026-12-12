"use client";

import React from "react";
import { Invoice, BusinessSettings } from "@/types";
import {
  formatDate,
  formatAmountFixed,
  formatBillingMonthLabel,
  formatPhoneDisplay,
  amountToIndianWords,
  cn,
} from "@/lib/utils";

interface InvoiceTemplateProps {
  invoice: Invoice;
  settings?: BusinessSettings | null;
}

export default function InvoiceTemplate({ invoice, settings }: InvoiceTemplateProps) {
  const customer = invoice.customer;

  // Business info fallback to official template data
  const businessName = settings?.business_name || "Thuso – Rakhi's Kitchen";
  const tagline = settings?.tagline || "Tiffin Service • Catering • Party Orders";
  const phones = "Mob: 7875732006  |  7385843281";
  const upiPhone = settings?.upi_id || "7875732006";
  const acName = settings?.account_name || "Rakhi (Thuso Kitchen)";

  const rawItems = invoice.items && invoice.items.length > 0 ? invoice.items : [];
  const lineItems = rawItems.filter(
    (it) =>
      it.meal_type !== "discount" &&
      it.meal_type !== "adjustment" &&
      it.unit_price > 0
  );

  const computedSubtotal =
    invoice.subtotal !== undefined
      ? invoice.subtotal
      : lineItems.reduce((sum, item) => sum + (Number(item.amount) || 0), 0) ||
        invoice.total_amount;

  const discountAmount =
    invoice.discount_amount !== undefined
      ? invoice.discount_amount
      : rawItems
          .filter((it) => it.amount < 0 || it.meal_type === "discount")
          .reduce((sum, it) => sum + Math.abs(it.amount), 0);

  const deliveryCharges =
    invoice.delivery_charges !== undefined ? invoice.delivery_charges : 0;
  const gstAmount = invoice.gst_amount !== undefined ? invoice.gst_amount : 0;
  const grandTotal = invoice.total_amount;
  const advancePaid =
    invoice.advance_paid !== undefined ? invoice.advance_paid : invoice.paid_amount;
  const balanceDue = invoice.balance_due;

  const invoiceDate = formatDate(invoice.created_at);
  const dueDate = formatDate(invoice.due_date);
  const isCatering =
    invoice.invoice_number?.startsWith("CAT-") ||
    invoice.order_type?.toLowerCase().includes("catering") ||
    invoice.notes?.toLowerCase().includes("catering");
  const orderType =
    invoice.order_type || (isCatering ? "Catering Order" : "Daily Tiffin");

  const statusLabel =
    invoice.status === "paid" || balanceDue <= 0
      ? "PAID"
      : invoice.status === "partially_paid"
      ? "PARTIALLY PAID"
      : "PAYMENT DUE";

  const statusPillBg =
    statusLabel === "PAID"
      ? "bg-emerald-700"
      : statusLabel === "PARTIALLY PAID"
      ? "bg-amber-600"
      : "bg-red-700";

  const finalDisplayItems =
    lineItems.length > 0
      ? lineItems
      : [
          {
            id: "fallback-item",
            invoice_id: invoice.id,
            description: `Monthly Tiffin Service (${formatBillingMonthLabel(invoice.billing_month)})`,
            quantity: 1,
            unit: "",
            unit_price: grandTotal,
            amount: grandTotal,
            meal_type: "lunch" as const,
            created_at: invoice.created_at,
          },
        ];

  return (
    <div
      className="w-full max-w-4xl mx-auto bg-[#FBF8F1] rounded-2xl overflow-hidden shadow-lg border border-[#E5DFD2] print:border-none print:shadow-none print:rounded-none text-stone-900"
      style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
    >
      {/* 1. Curved Dark + Gold Header Wave Banner */}
      <div className="relative bg-[#0B0A08] text-white overflow-hidden">
        <div className="relative z-10 px-6 sm:px-10 pt-6 pb-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          {/* Official Thuso Logo */}
          <div className="flex items-center">
            <img
              src="/logo.png"
              alt="Thuso - Rakhi's Kitchen"
              className="h-20 sm:h-24 w-auto object-contain"
            />
          </div>

          {/* Right: INVOICE & Metadata */}
          <div className="text-left sm:text-right space-y-1">
            <h1 className="text-3xl sm:text-4xl font-black tracking-wider text-[#E5A93C] uppercase">
              INVOICE
            </h1>
            <div className="text-xs sm:text-sm font-bold text-white tracking-wide font-mono">
              {invoice.invoice_number}
            </div>
            <div className="text-xs text-[#D6CFC2]">
              Billing Month: {formatBillingMonthLabel(invoice.billing_month)}
            </div>
            <div className="pt-1 text-xs font-medium text-[#E5A93C]">{tagline}</div>
            <div className="text-xs font-bold text-white">{phones}</div>
          </div>
        </div>

        {/* Gold + Cream Curved Bottom Wave */}
        <svg
          viewBox="0 0 1440 90"
          preserveAspectRatio="none"
          className="block w-full h-8 sm:h-11"
        >
          <path
            d="M0,45 C420,95 960,10 1440,38 L1440,90 L0,90 Z"
            fill="#E5A93C"
          />
          <path
            d="M0,58 C420,106 960,22 1440,48 L1440,90 L0,90 Z"
            fill="#FBF8F1"
          />
        </svg>
      </div>

      {/* Main Content Container */}
      <div className="px-5 sm:px-8 py-5 space-y-5">
        {/* 2. FROM & BILL TO Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* FROM Card */}
          <div className="bg-white rounded-2xl border border-[#E5DFD2] p-5 shadow-2xs space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-stone-500">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E5A93C] inline-block" />
              <span>FROM</span>
            </div>
            <div className="text-base sm:text-lg font-extrabold text-stone-900 pt-0.5">
              {businessName}
            </div>
            <div className="text-xs text-stone-600 leading-relaxed">
              <div>Green Park, Lohegaon Wagholi Rd,</div>
              <div>Opp. Yojna Poultry Farm, Lohegaon,</div>
              <div>Pune – Maharashtra | Ph: {settings?.phone || "7875732006"}</div>
            </div>
          </div>

          {/* BILL TO Card */}
          <div className="bg-white rounded-2xl border border-[#E5DFD2] p-5 shadow-2xs space-y-1.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-stone-500">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E5A93C] inline-block" />
              <span>BILL TO (CUSTOMER)</span>
            </div>
            <div className="text-base sm:text-lg font-extrabold text-stone-900 pt-0.5">
              {customer?.name || "Valued Customer"}
            </div>
            <div className="grid grid-cols-[90px_1fr] gap-y-1 text-xs pt-0.5">
              <span className="text-stone-500">Customer ID:</span>
              <span className="font-bold text-stone-900 font-mono">
                {customer?.customer_number || "CUST"}
              </span>
              <span className="text-stone-500">Phone:</span>
              <span className="font-bold text-stone-900">
                {formatPhoneDisplay(customer?.phone)}
              </span>
              <span className="text-stone-500">Address:</span>
              <span className="text-stone-700">
                {customer?.address || "Pune – Maharashtra"}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Four KPI Cards Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-xl border border-[#E5DFD2] p-3.5 shadow-2xs">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              INVOICE DATE
            </div>
            <div className="text-sm sm:text-base font-extrabold text-stone-900 mt-1">
              {invoiceDate}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5DFD2] p-3.5 shadow-2xs">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              DUE DATE
            </div>
            <div className="text-sm sm:text-base font-extrabold text-stone-900 mt-1">
              {dueDate}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5DFD2] p-3.5 shadow-2xs">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              ORDER TYPE
            </div>
            <div className="text-sm sm:text-base font-extrabold text-stone-900 mt-1">
              {orderType}
            </div>
          </div>

          <div className="bg-[#14120F] rounded-xl p-3.5 shadow-2xs flex flex-col justify-between">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#E5A93C]">
              STATUS
            </div>
            <div className="mt-1.5">
              <span
                className={cn(
                  "block w-full text-center py-1 px-3 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-white",
                  statusPillBg
                )}
              >
                {statusLabel}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Line Items Table */}
        <div className="space-y-1.5">
          <div className="bg-[#14120F] text-[#E5A93C] rounded-xl px-4 py-3 grid grid-cols-12 items-center text-[11px] font-extrabold uppercase tracking-wider">
            <div className="col-span-1 text-center">#</div>
            <div className="col-span-5 sm:col-span-5">ITEM / MEAL DESCRIPTION</div>
            <div className="col-span-2 text-center">QTY</div>
            <div className="col-span-2 text-right">RATE (₹)</div>
            <div className="col-span-2 text-right">AMOUNT (₹)</div>
          </div>

          <div className="bg-white rounded-xl border border-[#E5DFD2] divide-y divide-stone-100 overflow-hidden shadow-2xs">
            {finalDisplayItems.map((item, idx) => {
              const subtitle =
                (item as any).unit
                  ? String((item as any).unit)
                  : item.meal_type === "extra" && isCatering
                  ? "Catering item"
                  : item.meal_type === "extra"
                  ? "Extra / Add-on"
                  : orderType;

              return (
                <div
                  key={item.id || idx}
                  className="px-4 py-3.5 grid grid-cols-12 items-center text-xs sm:text-sm hover:bg-stone-50/70 transition-colors"
                >
                  <div className="col-span-1 flex justify-center">
                    <span className="w-6 h-6 rounded-full bg-[#E5A93C] text-stone-900 font-extrabold text-xs flex items-center justify-center">
                      {idx + 1}
                    </span>
                  </div>
                  <div className="col-span-5 pr-2">
                    <div className="font-bold text-stone-900">{item.description}</div>
                    <div className="text-[11px] text-stone-500">{subtitle}</div>
                  </div>
                  <div className="col-span-2 text-center font-bold text-stone-800">
                    {item.quantity}
                  </div>
                  <div className="col-span-2 text-right font-mono text-stone-700">
                    {formatAmountFixed(item.unit_price)}
                  </div>
                  <div className="col-span-2 text-right font-mono font-extrabold text-stone-900">
                    {formatAmountFixed(item.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. Payment Info Card & Totals + Balance Due Card */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          {/* Left: Payment Information Card */}
          <div className="md:col-span-7 bg-white rounded-2xl border border-[#E5DFD2] p-5 shadow-2xs flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-stone-500">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E5A93C] inline-block" />
                <span>PAYMENT INFORMATION (UPI / BANK)</span>
              </div>
              <p className="text-xs text-stone-600 mt-1.5">
                Pay via UPI to the official number
              </p>

              {/* Black UPI Pill Box */}
              <div className="mt-2.5 bg-[#0B0A08] rounded-xl px-4 py-2.5 flex items-center justify-between">
                <span className="text-xl sm:text-2xl font-black tracking-wide text-[#E5A93C] font-mono">
                  {upiPhone}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-200">
                  UPI ID / PHONE
                </span>
              </div>

              <div className="mt-3">
                <div className="text-[11px] text-stone-500">Account Name</div>
                <div className="text-sm font-extrabold text-stone-900">{acName}</div>
              </div>

              {/* 4 App Chips */}
              <div className="flex flex-wrap items-center gap-1.5 mt-2.5">
                {["Google Pay", "PhonePe", "Paytm", "BHIM UPI"].map((app) => (
                  <span
                    key={app}
                    className="px-2.5 py-1 rounded-md bg-[#F5EFE3] border border-[#E5DFD2] text-[10px] font-bold text-stone-800"
                  >
                    {app}
                  </span>
                ))}
              </div>
            </div>

            <div className="text-[11px] text-stone-600 pt-1">
              After payment, share the screenshot on WhatsApp:{" "}
              <strong className="text-stone-900">+91 {upiPhone}</strong>
            </div>
          </div>

          {/* Right: Summary Rows + Dark Gold-Bordered Balance Due Card */}
          <div className="md:col-span-5 flex flex-col gap-3 justify-between">
            <div className="bg-white rounded-2xl border border-[#E5DFD2] divide-y divide-stone-100 px-4 py-1.5 text-xs shadow-2xs">
              <div className="py-2 flex items-center justify-between text-stone-600">
                <span>Subtotal</span>
                <span className="font-mono font-semibold text-stone-900">
                  ₹ {formatAmountFixed(computedSubtotal)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="py-2 flex items-center justify-between text-rose-600 font-semibold">
                  <span>Discount</span>
                  <span className="font-mono">-₹ {formatAmountFixed(discountAmount)}</span>
                </div>
              )}
              {deliveryCharges > 0 && (
                <div className="py-2 flex items-center justify-between text-stone-600">
                  <span>Delivery</span>
                  <span className="font-mono text-stone-900">
                    +₹ {formatAmountFixed(deliveryCharges)}
                  </span>
                </div>
              )}
              {gstAmount > 0 && (
                <div className="py-2 flex items-center justify-between text-stone-600">
                  <span>GST</span>
                  <span className="font-mono text-stone-900">
                    +₹ {formatAmountFixed(gstAmount)}
                  </span>
                </div>
              )}
              <div className="py-2 flex items-center justify-between font-bold text-stone-900">
                <span>Total Amount</span>
                <span className="font-mono">₹ {formatAmountFixed(grandTotal)}</span>
              </div>
              <div className="py-2 flex items-center justify-between text-stone-600">
                <span>Paid / Advance</span>
                <span className="font-mono font-semibold text-stone-900">
                  ₹ {formatAmountFixed(advancePaid)}
                </span>
              </div>
            </div>

            {/* Balance Due Dark Card with Gold Border */}
            <div className="bg-[#0B0A08] border-2 border-[#E5A93C] rounded-2xl p-4 text-white shadow-sm">
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#E5A93C]">
                BALANCE DUE
              </div>
              <div className="text-2xl sm:text-3xl font-black tracking-tight mt-1 font-mono">
                ₹ {formatAmountFixed(balanceDue)}
              </div>
              <div className="text-[11px] text-[#D6CFC2] mt-1">
                {balanceDue <= 0
                  ? "Paid in full — Thank you!"
                  : `Please pay by ${dueDate}`}
              </div>
            </div>
          </div>
        </div>

        {/* 6. Full-Width Cream Card: Amount In Words & Note */}
        <div className="bg-[#F5EFE3] border border-[#E5DFD2] rounded-2xl p-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              AMOUNT IN WORDS
            </div>
            <div className="font-bold text-stone-900 mt-1">
              {amountToIndianWords(grandTotal)}
            </div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              NOTE
            </div>
            <div className="text-stone-700 mt-1">
              {invoice.notes ||
                `Invoice for ${customer?.name || "Customer"} (${formatBillingMonthLabel(invoice.billing_month)})`}
            </div>
          </div>
        </div>
      </div>

      {/* 7. Bottom Dark Curved Wave Footer */}
      <div className="relative bg-[#0B0A08] text-white mt-2">
        <svg
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          className="block w-full h-6 sm:h-8 bg-[#FBF8F1]"
        >
          <path
            d="M0,12 C480,44 960,44 1440,12 L1440,48 L0,48 Z"
            fill="#E5A93C"
          />
          <path
            d="M0,22 C480,52 960,52 1440,22 L1440,48 L0,48 Z"
            fill="#0B0A08"
          />
        </svg>
        <div className="px-6 pb-5 pt-1 text-center space-y-1">
          <div className="text-sm font-extrabold text-[#E5A93C]">
            Thank you for choosing Thuso – Rakhi&apos;s Kitchen!
          </div>
          <div className="text-xs text-white font-medium">
            Authentic, Hygienic &amp; Delicious Home Food
          </div>
          <div className="text-[10px] text-stone-400">
            Computer-generated invoice from Thuso Tiffin Management System • Contact 7875732006 for any queries
          </div>
        </div>
      </div>
    </div>
  );
}
