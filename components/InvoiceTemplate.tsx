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
  const tagline = settings?.tagline || "Fresh, Pure & Nutritious Homemade Meals Daily";
  const primaryPhone = settings?.phone || "7875732006";
  const altPhone = settings?.alternate_phone || "7385843281";
  const phones = altPhone ? `Mob: ${primaryPhone}  |  ${altPhone}` : `Mob: ${primaryPhone}`;
  const upiPhone = settings?.upi_id || primaryPhone;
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

  const orderDateText =
    invoice.period_start && invoice.period_end && invoice.period_start !== invoice.period_end
      ? `${formatDate(invoice.period_start)} – ${formatDate(invoice.period_end)}`
      : formatDate(invoice.period_start || invoice.created_at);
  const invoiceDate = formatDate(invoice.invoice_date || invoice.created_at);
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
      : "bg-[#D14848]";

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
        <div className="relative z-10 px-6 sm:px-10 pt-6 pb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center">
            <img
              src="/logo.png"
              alt="Thuso - Rakhi's Kitchen"
              className="h-20 sm:h-24 w-auto object-contain"
            />
          </div>

          <div className="text-left sm:text-right space-y-0.5">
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
      <div className="px-6 sm:px-12 py-6 space-y-6">
        {/* 2. Clean 5-Column Metadata Strip (Order Date | Invoice Date | Due Date | Order Type | Status Pill) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 items-center pb-5 border-b border-[#E5DFD2]">
          <div>
            <div className="text-[11px] text-[#8C8377] font-medium">Order Date</div>
            <div className="text-sm font-extrabold text-stone-900 mt-0.5">{orderDateText}</div>
            {invoice.event_time && (
              <div className="text-[11px] text-[#8C8377] mt-0.5">{invoice.event_time}</div>
            )}
          </div>

          <div>
            <div className="text-[11px] text-[#8C8377] font-medium">Invoice Date</div>
            <div className="text-sm font-extrabold text-stone-900 mt-0.5">{invoiceDate}</div>
          </div>

          <div>
            <div className="text-[11px] text-[#8C8377] font-medium">Due Date</div>
            <div className="text-sm font-extrabold text-stone-900 mt-0.5">{dueDate}</div>
          </div>

          <div>
            <div className="text-[11px] text-[#8C8377] font-medium">Order Type</div>
            <div className="text-sm font-extrabold text-stone-900 mt-0.5">{orderType}</div>
          </div>

          <div className="col-span-2 sm:col-span-1 flex sm:justify-end">
            <span
              className={cn(
                "inline-flex items-center justify-center py-1.5 px-5 rounded-full text-[11px] font-extrabold uppercase tracking-wider text-white shadow-xs",
                statusPillBg
              )}
            >
              {statusLabel}
            </span>
          </div>
        </div>

        {/* 3. Open Two-Column BILL TO & FROM Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-5 border-b border-[#E5DFD2]">
          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#9A8155]">
              BILL TO
            </div>
            <div className="text-base sm:text-lg font-extrabold text-stone-900 pt-0.5">
              {customer?.name || "Valued Customer"}
            </div>
            <div className="text-xs text-[#6E685F] space-y-0.5 leading-relaxed">
              <div>ID: {customer?.customer_number || "CUST"}</div>
              <div>Phone: {formatPhoneDisplay(customer?.phone)}</div>
              <div>Address: {customer?.address || "Pune – Maharashtra"}</div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#9A8155]">
              FROM
            </div>
            <div className="text-base sm:text-lg font-extrabold text-stone-900 pt-0.5">
              {businessName}
            </div>
            <div className="text-xs text-[#6E685F] leading-relaxed">
              {settings?.address ? (
                <div>{settings.address}</div>
              ) : (
                <>
                  <div>Green Park, Lohegaon Wagholi Rd,</div>
                  <div>Opp. Yojna Poultry Farm, Lohegaon,</div>
                </>
              )}
              <div>Pune – Maharashtra | {primaryPhone}</div>
            </div>
          </div>
        </div>

        {/* 4. Minimal Open Line Items Table */}
        <div className="space-y-0">
          <div className="grid grid-cols-12 items-center pb-2.5 border-b-2 border-stone-900 text-[11px] font-bold uppercase tracking-wider text-[#6E685F]">
            <div className="col-span-6">ITEM / MEAL DESCRIPTION</div>
            <div className="col-span-2 text-center">QTY</div>
            <div className="col-span-2 text-right">RATE (₹)</div>
            <div className="col-span-2 text-right">AMOUNT (₹)</div>
          </div>

          <div className="divide-y divide-[#E5DFD2] border-b border-[#E5DFD2]">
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
                  className="py-4 grid grid-cols-12 items-center text-xs sm:text-sm"
                >
                  <div className="col-span-6 pr-2">
                    <div className="font-bold text-stone-900">{item.description}</div>
                    <div className="text-[11px] text-[#8C8377] mt-0.5">{subtitle}</div>
                  </div>
                  <div className="col-span-2 text-center font-bold text-stone-900">
                    {item.quantity}
                  </div>
                  <div className="col-span-2 text-right text-stone-800">
                    {formatAmountFixed(item.unit_price)}
                  </div>
                  <div className="col-span-2 text-right font-extrabold text-stone-900">
                    {formatAmountFixed(item.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. Open Split Footer Details: PAY VIA UPI (Left) & Summary Totals + Balance Due (Right) */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-1 items-start">
          {/* Left: PAY VIA UPI */}
          <div className="md:col-span-6 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#9A8155]">
              PAY VIA UPI
            </div>
            <div className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900 pt-0.5">
              {upiPhone}
            </div>
            <div className="text-xs font-medium text-[#57534E]">{acName}</div>
            <div className="text-[11px] text-[#8C8377] pt-0.5">
              Google Pay • PhonePe • Paytm • BHIM UPI
            </div>
            <div className="text-xs text-[#6E685F] pt-3">
              <div>Share the payment screenshot on WhatsApp:</div>
              <div className="font-bold text-stone-900 mt-0.5">+91 {upiPhone}</div>
            </div>
          </div>

          {/* Right: Financial Summary & Balance Due */}
          <div className="md:col-span-6 space-y-2.5 text-xs sm:text-sm">
            <div className="flex items-center justify-between text-[#57534E]">
              <span>Subtotal</span>
              <span className="font-bold text-stone-900">
                ₹ {formatAmountFixed(computedSubtotal)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex items-center justify-between text-rose-700">
                <span>Discount</span>
                <span className="font-semibold">- ₹ {formatAmountFixed(discountAmount)}</span>
              </div>
            )}
            {deliveryCharges > 0 && (
              <div className="flex items-center justify-between text-[#57534E]">
                <span>Delivery</span>
                <span className="font-semibold text-stone-900">
                  + ₹ {formatAmountFixed(deliveryCharges)}
                </span>
              </div>
            )}
            {gstAmount > 0 && (
              <div className="flex items-center justify-between text-[#57534E]">
                <span>GST</span>
                <span className="font-semibold text-stone-900">
                  + ₹ {formatAmountFixed(gstAmount)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-[#57534E]">
              <span>Total Amount</span>
              <span className="font-extrabold text-stone-900">
                ₹ {formatAmountFixed(grandTotal)}
              </span>
            </div>
            <div className="flex items-center justify-between text-[#57534E]">
              <span>Paid / Advance</span>
              <span className="font-bold text-stone-900">
                ₹ {formatAmountFixed(advancePaid)}
              </span>
            </div>

            <div className="border-t border-stone-900 pt-2.5 mt-1">
              <div className="flex items-baseline justify-between">
                <span className="text-sm font-extrabold text-stone-900">Balance Due</span>
                <span className="text-lg sm:text-xl font-black text-stone-900">
                  ₹ {formatAmountFixed(balanceDue)}
                </span>
              </div>
              <div className="text-right text-[11px] text-[#8C8377] mt-1">
                <div>{amountToIndianWords(grandTotal)}</div>
                <div className="mt-0.5">
                  {balanceDue <= 0 ? "Paid in full — Thank you!" : `Please pay by ${dueDate}`}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 6. Soft Cream Notes Strip with Vertical Gold Left Accent */}
        <div className="bg-[#F3ECE0] rounded-xl overflow-hidden flex items-stretch">
          <div className="w-1.5 bg-[#E5A93C] shrink-0" />
          <div className="px-4 py-3.5 text-xs text-stone-700 leading-relaxed">
            {invoice.notes ||
              `Invoice for ${customer?.name || "Customer"} (${formatBillingMonthLabel(invoice.billing_month)})`}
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
