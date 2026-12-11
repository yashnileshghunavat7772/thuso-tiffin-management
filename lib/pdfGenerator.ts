import { jsPDF } from "jspdf";
import { Invoice, BusinessSettings } from "@/types";
import { formatDate } from "./utils";

/**
 * Builds a professional jsPDF document matching the Thuso Tiffin Invoice layout.
 */
export function generateInvoicePdfDoc(
  invoice: Invoice,
  settings?: BusinessSettings | null
): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  // Colors
  const darkNavy = { r: 24, g: 28, b: 36 }; // #181C24
  const thusoGold = { r: 229, g: 169, b: 60 }; // #E5A93C
  const stone900 = { r: 28, g: 25, b: 23 };
  const stone600 = { r: 87, g: 83, b: 78 };
  const stone400 = { r: 168, g: 162, b: 158 };
  const stone100 = { r: 245, g: 245, b: 244 };
  const stone50 = { r: 250, g: 250, b: 249 };
  const emerald700 = { r: 4, g: 120, b: 87 };
  const rose700 = { r: 190, g: 18, b: 60 };

  // 1. TOP HEADER BANNER (Dark Navy)
  doc.setFillColor(darkNavy.r, darkNavy.g, darkNavy.b);
  doc.rect(0, 0, pageWidth, 36, "F");

  // Gold accent bar
  doc.setFillColor(thusoGold.r, thusoGold.g, thusoGold.b);
  doc.rect(0, 36, pageWidth, 2.5, "F");

  // Brand Name
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(thusoGold.r, thusoGold.g, thusoGold.b);
  doc.text("THUSO", margin, 16);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text("Rakhi's Kitchen", margin + 30, 16);

  // Tagline & Mob
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(214, 211, 209);
  doc.text(
    settings?.tagline || "Tiffin Service • Catering • Party Orders",
    margin,
    23
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(255, 255, 255);
  doc.text("Mob: 7875732006 | 7385843281", margin, 29);

  // Right Header: INVOICE label
  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(thusoGold.r, thusoGold.g, thusoGold.b);
  doc.text("INVOICE", pageWidth - margin, 18, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(
    `No: ${invoice.invoice_number}`,
    pageWidth - margin,
    26,
    { align: "right" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(214, 211, 209);
  doc.text(
    `Billing Month: ${invoice.billing_month}`,
    pageWidth - margin,
    31,
    { align: "right" }
  );

  // 2. METADATA SECTION (FROM / BILL TO / INVOICE DATES)
  let y = 46;

  // Background card for metadata
  doc.setFillColor(stone50.r, stone50.g, stone50.b);
  doc.roundedRect(margin, y, contentWidth, 36, 2, 2, "F");
  doc.setDrawColor(231, 229, 228);
  doc.roundedRect(margin, y, contentWidth, 36, 2, 2, "S");

  // Col 1: FROM (Business)
  const col1X = margin + 4;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(stone400.r, stone400.g, stone400.b);
  doc.text("FROM:", col1X, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text("Thuso – Rakhi's Kitchen", col1X, y + 11);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Green Park, Lohegaon Wagholi Rd,", col1X, y + 16);
  doc.text("Opp. Yojna Poultry Farm, Lohegaon,", col1X, y + 20);
  doc.text("Pune – Maharashtra", col1X, y + 24);
  doc.text("Phone: 7875732006", col1X, y + 28);

  // Col 2: BILL TO (Customer)
  const col2X = margin + 68;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(stone400.r, stone400.g, stone400.b);
  doc.text("BILL TO (CUSTOMER):", col2X, y + 6);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  const custName = invoice.customer?.name || "Customer";
  doc.text(custName, col2X, y + 11);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(thusoGold.r, thusoGold.g, thusoGold.b);
  doc.text(`ID: ${invoice.customer?.customer_number || "CUST"}`, col2X, y + 16);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text(`Phone: ${invoice.customer?.phone || "N/A"}`, col2X, y + 20);
  const rawAddr = invoice.customer?.address || "Pune";
  const truncatedAddr = rawAddr.length > 36 ? rawAddr.slice(0, 34) + "..." : rawAddr;
  doc.text(`Address: ${truncatedAddr}`, col2X, y + 24);
  if (invoice.customer?.company) {
    doc.text(`Company: ${invoice.customer.company}`, col2X, y + 28);
  }

  // Col 3: DATES & STATUS
  const col3X = margin + 130;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(stone400.r, stone400.g, stone400.b);
  doc.text("INVOICE SUMMARY:", col3X, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Invoice Date:", col3X, y + 12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(formatDate(invoice.created_at), col3X + 26, y + 12);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Due Date:", col3X, y + 17);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(formatDate(invoice.due_date), col3X + 26, y + 17);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Order Type:", col3X, y + 22);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  const resolvedOrderType =
    invoice.order_type ||
    (invoice.invoice_number?.startsWith("CAT-") || invoice.notes?.toLowerCase().includes("catering")
      ? "Catering Order"
      : "Daily Tiffin");
  doc.text(resolvedOrderType, col3X + 26, y + 22);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Status:", col3X, y + 27);
  doc.setFont("helvetica", "bold");
  if (invoice.status === "paid") {
    doc.setTextColor(emerald700.r, emerald700.g, emerald700.b);
    doc.text("PAID", col3X + 26, y + 27);
  } else if (invoice.status === "partially_paid") {
    doc.setTextColor(thusoGold.r, thusoGold.g, thusoGold.b);
    doc.text("PARTIALLY PAID", col3X + 26, y + 27);
  } else {
    doc.setTextColor(rose700.r, rose700.g, rose700.b);
    doc.text("PAYMENT DUE", col3X + 26, y + 27);
  }

  // 3. TABLE OF LINE ITEMS
  y = 88;

  // Table header background
  doc.setFillColor(darkNavy.r, darkNavy.g, darkNavy.b);
  doc.roundedRect(margin, y, contentWidth, 8, 1, 1, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text("#", margin + 3, y + 5.5);
  doc.text("ITEM / MEAL DESCRIPTION", margin + 12, y + 5.5);
  doc.text("QTY", margin + 105, y + 5.5, { align: "center" });
  doc.text("RATE (INR)", margin + 138, y + 5.5, { align: "right" });
  doc.text("AMOUNT (INR)", margin + contentWidth - 3, y + 5.5, { align: "right" });

  y += 8;

  // Line items
  const items =
    invoice.items && invoice.items.length > 0
      ? invoice.items
      : [
          {
            id: "fallback-item",
            invoice_id: invoice.id,
            description: `Tiffin Service - Billing for ${invoice.billing_month}`,
            quantity: 1,
            unit: "month",
            unit_price: invoice.total_amount,
            amount: invoice.total_amount,
            created_at: invoice.created_at,
          },
        ];

  doc.setFontSize(8);
  items.forEach((item, idx) => {
    // Alternating row background
    if (idx % 2 === 1) {
      doc.setFillColor(stone50.r, stone50.g, stone50.b);
      doc.rect(margin, y, contentWidth, 7, "F");
    }

    doc.setDrawColor(240, 240, 240);
    doc.line(margin, y + 7, margin + contentWidth, y + 7);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(stone600.r, stone600.g, stone600.b);
    doc.text(String(idx + 1), margin + 3, y + 5);

    doc.setFont("helvetica", "bold");
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    const desc = item.description.length > 50 ? item.description.slice(0, 48) + "..." : item.description;
    doc.text(desc, margin + 12, y + 5);

    doc.setFont("helvetica", "normal");
    doc.setTextColor(stone600.r, stone600.g, stone600.b);
    const qtyStr = `${item.quantity} ${item.unit || ""}`.trim();
    doc.text(qtyStr, margin + 105, y + 5, { align: "center" });

    doc.text(item.unit_price.toFixed(2), margin + 138, y + 5, { align: "right" });

    doc.setFont("helvetica", "bold");
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(item.amount.toFixed(2), margin + contentWidth - 3, y + 5, { align: "right" });

    y += 7;
  });

  y += 4;

  // 4. FINANCIAL SUMMARY & PAYMENT BOXES
  const summaryBoxY = y;
  const summaryWidth = 75;
  const summaryX = margin + contentWidth - summaryWidth;

  // Payment Box (Left Side)
  const payBoxWidth = contentWidth - summaryWidth - 6;
  doc.setFillColor(stone50.r, stone50.g, stone50.b);
  doc.roundedRect(margin, summaryBoxY, payBoxWidth, 48, 2, 2, "F");
  doc.setDrawColor(231, 229, 228);
  doc.roundedRect(margin, summaryBoxY, payBoxWidth, 48, 2, 2, "S");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(darkNavy.r, darkNavy.g, darkNavy.b);
  doc.text("PAYMENT INFORMATION (UPI / BANK)", margin + 4, summaryBoxY + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Please make payments via UPI to the following official number:", margin + 4, summaryBoxY + 12);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text("UPI ID / Phone: 7875732006", margin + 4, summaryBoxY + 18);
  doc.text("Account Name: Rakhi (Thuso Kitchen)", margin + 4, summaryBoxY + 23);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Supported: Google Pay, PhonePe, Paytm, BHIM UPI", margin + 4, summaryBoxY + 28);
  doc.text("After payment, please share screenshot on WhatsApp:", margin + 4, summaryBoxY + 33);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(thusoGold.r, thusoGold.g, thusoGold.b);
  doc.text("+91 7875732006", margin + 4, summaryBoxY + 38);

  if (invoice.notes) {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(7);
    doc.setTextColor(stone600.r, stone600.g, stone600.b);
    const noteText = invoice.notes.length > 55 ? invoice.notes.slice(0, 52) + "..." : invoice.notes;
    doc.text(`Note: ${noteText}`, margin + 4, summaryBoxY + 44);
  }

  // Summary Table (Right Side)
  let sumY = summaryBoxY + 4;
  doc.setFontSize(8);

  // Subtotal
  const subtotal = invoice.subtotal || invoice.total_amount;
  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Subtotal:", summaryX + 4, sumY);
  doc.text(`Rs. ${subtotal.toFixed(2)}`, margin + contentWidth - 3, sumY, { align: "right" });
  sumY += 5.5;

  // Discount
  if (invoice.discount_amount && invoice.discount_amount > 0) {
    doc.text("Discount:", summaryX + 4, sumY);
    doc.setTextColor(emerald700.r, emerald700.g, emerald700.b);
    doc.text(`-Rs. ${invoice.discount_amount.toFixed(2)}`, margin + contentWidth - 3, sumY, { align: "right" });
    sumY += 5.5;
  }

  // Delivery Charges
  if (invoice.delivery_charges && invoice.delivery_charges > 0) {
    doc.setTextColor(stone600.r, stone600.g, stone600.b);
    doc.text("Delivery Charges:", summaryX + 4, sumY);
    doc.text(`+Rs. ${invoice.delivery_charges.toFixed(2)}`, margin + contentWidth - 3, sumY, { align: "right" });
    sumY += 5.5;
  }

  // GST
  if (invoice.gst_amount && invoice.gst_amount > 0) {
    doc.setTextColor(stone600.r, stone600.g, stone600.b);
    doc.text("GST:", summaryX + 4, sumY);
    doc.text(`+Rs. ${invoice.gst_amount.toFixed(2)}`, margin + contentWidth - 3, sumY, { align: "right" });
    sumY += 5.5;
  }

  // Grand Total Box
  doc.setFillColor(darkNavy.r, darkNavy.g, darkNavy.b);
  doc.roundedRect(summaryX, sumY, summaryWidth, 8, 1, 1, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(thusoGold.r, thusoGold.g, thusoGold.b);
  doc.text("TOTAL AMOUNT:", summaryX + 4, sumY + 5.5);
  doc.text(`Rs. ${invoice.total_amount.toFixed(2)}`, margin + contentWidth - 3, sumY + 5.5, { align: "right" });
  sumY += 12;

  // Paid
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Paid / Advance:", summaryX + 4, sumY);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(emerald700.r, emerald700.g, emerald700.b);
  doc.text(`Rs. ${invoice.paid_amount.toFixed(2)}`, margin + contentWidth - 3, sumY, { align: "right" });
  sumY += 5.5;

  // Balance Due
  doc.setFont("helvetica", "bold");
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text("Balance Due:", summaryX + 4, sumY);
  if (invoice.balance_due > 0) {
    doc.setTextColor(rose700.r, rose700.g, rose700.b);
  } else {
    doc.setTextColor(emerald700.r, emerald700.g, emerald700.b);
  }
  doc.text(`Rs. ${invoice.balance_due.toFixed(2)}`, margin + contentWidth - 3, sumY, { align: "right" });

  // 5. FOOTER
  const footerY = pageHeight - 16;
  doc.setDrawColor(231, 229, 228);
  doc.line(margin, footerY, margin + contentWidth, footerY);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(
    "Thank you for choosing Thuso – Rakhi's Kitchen! | Authentic, Hygienic & Delicious Home Food",
    pageWidth / 2,
    footerY + 5,
    { align: "center" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(stone400.r, stone400.g, stone400.b);
  doc.text(
    "This is a computer-generated invoice from Thuso Tiffin Management System. Contact 7875732006 for any queries.",
    pageWidth / 2,
    footerY + 9,
    { align: "center" }
  );

  return doc;
}

/**
 * Downloads the invoice as a PDF file directly in the user's browser.
 */
export function downloadInvoicePdf(
  invoice: Invoice,
  settings?: BusinessSettings | null
) {
  const doc = generateInvoicePdfDoc(invoice, settings);
  const fileName = `Thuso_Invoice_${invoice.invoice_number}.pdf`;
  doc.save(fileName);
  return fileName;
}

/**
 * Returns the PDF document as a Blob.
 */
export function getInvoicePdfBlob(
  invoice: Invoice,
  settings?: BusinessSettings | null
): Blob {
  const doc = generateInvoicePdfDoc(invoice, settings);
  return doc.output("blob");
}

/**
 * Returns the PDF document as a standard File object.
 */
export function getInvoicePdfFile(
  invoice: Invoice,
  settings?: BusinessSettings | null
): File {
  const blob = getInvoicePdfBlob(invoice, settings);
  return new File([blob], `Thuso_Invoice_${invoice.invoice_number}.pdf`, {
    type: "application/pdf",
  });
}

/**
 * Builds the direct customer online bill link for an invoice.
 */
export function getOnlineBillUrl(invoice: Invoice): string {
  const origin =
    typeof window !== "undefined" && window.location.origin
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://tiffin.thuso.in";

  if (!invoice.customer_id) return "";
  const invoiceQuery = invoice.id ? `&invoice=${invoice.id}` : "";
  return `${origin}/customer/bills?customer=${invoice.customer_id}${invoiceQuery}`;
}

/**
 * Formats clean, professional WhatsApp text message for the invoice.
 */
export function formatWhatsAppInvoiceText(invoice: Invoice): string {
  const customerName = invoice.customer?.name || "Customer";
  const onlineBillUrl = getOnlineBillUrl(invoice);
  const isCatering =
    invoice.invoice_number?.startsWith("CAT-") ||
    invoice.order_type?.toLowerCase().includes("catering") ||
    invoice.notes?.toLowerCase().includes("catering");
  const resolvedOrderType = invoice.order_type || (isCatering ? "Catering Order" : "Daily Tiffin");
  const itemsText =
    invoice.items && invoice.items.length > 0
      ? invoice.items
          .map(
            (it) =>
              `  • ${it.description}: ${it.quantity} × ₹${it.unit_price} = ₹${it.amount}`
          )
          .join("\n")
      : `  • Monthly Tiffin: ₹${invoice.total_amount}`;

  return (
    `*THUSO – Rakhi's Kitchen*\n` +
    `*Tiffin & Catering Invoice*\n` +
    `═══════════════════════\n` +
    `Hello *${customerName}*,\n` +
    (isCatering
      ? `Here is your catering bill (*${invoice.period_start}*):\n\n`
      : `Here is your tiffin bill for *${invoice.billing_month}*:\n\n`) +
    `🧾 *Invoice No:* ${invoice.invoice_number}\n` +
    `📅 *Billing Period:* ${isCatering ? invoice.period_start : invoice.billing_month}\n` +
    `🍽 *Order Type:* ${resolvedOrderType}\n\n` +
    `*${isCatering ? "Items Breakdown" : "Meal Breakdown"}:*\n` +
    `${itemsText}\n` +
    `───────────────────────\n` +
    `💰 *Total Amount:* ₹${invoice.total_amount}\n` +
    `✅ *Paid Amount:* ₹${invoice.paid_amount}\n` +
    `⏳ *Balance Due:* ₹${invoice.balance_due}\n\n` +
    (onlineBillUrl
      ? `📄 *View & Download Bill Online:*\n${onlineBillUrl}\n\n`
      : "") +
    `📲 *UPI Payment Details:*\n` +
    `Pay to: *7875732006* (A/c Name: Rakhi)\n` +
    `Apps: Google Pay, PhonePe, Paytm\n\n` +
    `Thank you for trusting Thuso Rakhi's Kitchen! 🙏`
  );
}

/**
 * Normalizes any Indian/international phone string into a clean WhatsApp phone format (e.g. "919922144556")
 */
export function formatWhatsAppPhone(phoneStr?: string): string {
  if (!phoneStr) return "";
  const digits = phoneStr.replace(/[^0-9]/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return digits;
}

/**
 * Builds a direct wa.me link for a given phone and text message.
 */
export function getWhatsAppShareUrl(phone: string, text: string): string {
  const clean = formatWhatsAppPhone(phone);
  return `https://wa.me/${clean ? clean : ""}?text=${encodeURIComponent(text)}`;
}

/**
 * Formats the official message accompanying the PDF invoice.
 */
export function formatWhatsAppPdfText(invoice: Invoice): string {
  const customerName = invoice.customer?.name || "Customer";
  const onlineBillUrl = getOnlineBillUrl(invoice);

  return (
    `*THUSO – Rakhi's Kitchen*\n` +
    `*Official Invoice PDF - ${invoice.invoice_number}*\n` +
    `═══════════════════════\n` +
    `Hello *${customerName}*,\n` +
    `Please find attached your official monthly bill PDF for *${invoice.billing_month}*.\n\n` +
    `🧾 *Invoice No:* ${invoice.invoice_number}\n` +
    `💰 *Total Amount:* ₹${invoice.total_amount}\n` +
    `⏳ *Balance Due:* ₹${invoice.balance_due}\n` +
    (onlineBillUrl
      ? `📄 *View & Download Bill Online:*\n${onlineBillUrl}\n\n`
      : `\n`) +
    `📲 *UPI Payment:* 7875732006 (Rakhi)\n\n` +
    `Thank you! 🙏`
  );
}

/**
 * Option 1: Share Invoice on WhatsApp as Text Breakdown.
 * Can be sent directly to registered phone or custom number.
 */
export function shareInvoiceWhatsAppText(invoice: Invoice, targetPhone?: string) {
  const text = formatWhatsAppInvoiceText(invoice);
  const phoneToUse = targetPhone !== undefined ? targetPhone : invoice.customer?.phone || "";
  const url = getWhatsAppShareUrl(phoneToUse, text);
  window.open(url, "_blank");
}

/**
 * Option 2: Share Invoice on WhatsApp as PDF.
 * Downloads the PDF to device and opens direct wa.me chat for the customer contact with message & online bill link.
 */
export async function shareInvoiceWhatsAppPdf(
  invoice: Invoice,
  settings?: BusinessSettings | null,
  onNotify?: (msg: string) => void,
  targetPhone?: string
): Promise<{ success: boolean; method: "direct_whatsapp" | "native_share" }> {
  const text = formatWhatsAppPdfText(invoice);
  const phoneToUse = targetPhone !== undefined ? targetPhone : invoice.customer?.phone || "";

  // 1. Download PDF file to user's device so it is ready to attach
  downloadInvoicePdf(invoice, settings);

  // 2. Open direct WhatsApp chat with the customer's contact via wa.me
  const whatsappUrl = getWhatsAppShareUrl(phoneToUse, text);
  window.open(whatsappUrl, "_blank");

  if (onNotify) {
    const contactName = invoice.customer?.name || "Customer";
    onNotify(
      `PDF downloaded! Opened WhatsApp chat for ${contactName}. Simply attach Thuso_Invoice_${invoice.invoice_number}.pdf and press Send.`
    );
  }

  return { success: true, method: "direct_whatsapp" };
}
