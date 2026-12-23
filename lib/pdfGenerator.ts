import { jsPDF } from "jspdf";
import { Invoice, BusinessSettings } from "@/types";
import {
  formatDate,
  formatAmountFixed,
  formatBillingMonthLabel,
  formatPhoneDisplay,
  amountToIndianWords,
  resolveBillPhones,
} from "./utils";
import { THUSO_LOGO_DATA_URL } from "./logoBase64";

type RGB = { r: number; g: number; b: number };

/**
 * Draws a crisp vector Rupee (₹) glyph because jsPDF's built-in WinAnsi fonts do not include U+20B9.
 */
function drawRupeeGlyph(
  doc: jsPDF,
  x: number,
  baselineY: number,
  fontSizePt: number,
  color: RGB,
  bold = false
): number {
  const h = fontSizePt * 0.352778 * 0.68;
  const w = h * 0.62;
  const topY = baselineY - h;

  doc.setDrawColor(color.r, color.g, color.b);
  doc.setLineWidth(fontSizePt * (bold ? 0.044 : 0.032));
  doc.setLineCap("round");
  doc.setLineJoin("round");

  // Top & middle horizontal bars
  doc.line(x, topY, x + w, topY);
  doc.line(x, topY + h * 0.32, x + w, topY + h * 0.32);

  // Bowl curve & diagonal stroke
  doc.moveTo(x + w * 0.28, topY);
  doc.curveTo(
    x + w * 0.78,
    topY,
    x + w * 0.78,
    topY + h * 0.56,
    x + w * 0.12,
    topY + h * 0.56
  );
  doc.lineTo(x + w * 0.82, baselineY);
  doc.stroke();

  return w + fontSizePt * 0.09;
}

/**
 * Draws `₹ <formatted_amount>` cleanly, supporting left or right alignment.
 */
function drawRupeeText(
  doc: jsPDF,
  amount: number,
  x: number,
  baselineY: number,
  fontSizePt: number,
  color: RGB,
  options: { align?: "left" | "right"; bold?: boolean; prefix?: string } = {}
) {
  const { align = "left", bold = false, prefix = "" } = options;
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(fontSizePt);
  doc.setTextColor(color.r, color.g, color.b);

  const amtStr = ` ${formatAmountFixed(amount)}`;
  const amtWidth = doc.getTextWidth(amtStr);
  const glyphAdvance = fontSizePt * 0.352778 * 0.68 * 0.62 + fontSizePt * 0.09;
  const prefixWidth = prefix ? doc.getTextWidth(prefix) : 0;

  let startX = x;
  if (align === "right") {
    startX = x - (prefixWidth + glyphAdvance + amtWidth);
  }

  if (prefix) {
    doc.text(prefix, startX, baselineY);
  }
  const glyphX = startX + prefixWidth;
  drawRupeeGlyph(doc, glyphX, baselineY, fontSizePt, color, bold);
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(fontSizePt);
  doc.setTextColor(color.r, color.g, color.b);
  doc.text(amtStr, glyphX + glyphAdvance - fontSizePt * 0.04, baselineY);
}

/**
 * Draws a decorative curved black + gold page footer.
 */
function drawPageFooter(
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  gold: RGB,
  black: RGB,
  businessName: string = "Thuso – Rakhi's Kitchen",
  contactPhone: string = "7875732006"
) {
  // Gold top trim wave
  doc.setFillColor(gold.r, gold.g, gold.b);
  doc.moveTo(0, pageHeight - 23.5);
  doc.curveTo(65, pageHeight - 17, 145, pageHeight - 17, pageWidth, pageHeight - 23.5);
  doc.lineTo(pageWidth, pageHeight);
  doc.lineTo(0, pageHeight);
  doc.fill();

  // Deep black footer wave
  doc.setFillColor(black.r, black.g, black.b);
  doc.moveTo(0, pageHeight - 21.5);
  doc.curveTo(65, pageHeight - 15, 145, pageHeight - 15, pageWidth, pageHeight - 21.5);
  doc.lineTo(pageWidth, pageHeight);
  doc.lineTo(0, pageHeight);
  doc.fill();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(gold.r, gold.g, gold.b);
  doc.text(
    `Thank you for choosing ${businessName}!`,
    pageWidth / 2,
    pageHeight - 11.5,
    { align: "center" }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(255, 255, 255);
  doc.text(
    "Authentic, Hygienic & Delicious Home Food",
    pageWidth / 2,
    pageHeight - 7,
    { align: "center" }
  );

  doc.setFontSize(6.3);
  doc.setTextColor(156, 150, 142);
  doc.text(
    `Powered by Thuso Tiffin Management System • Contact ${contactPhone} for any queries`,
    pageWidth / 2,
    pageHeight - 3.2,
    { align: "center" }
  );
}

/**
 * Builds a professional jsPDF document matching the official Thuso Rakhi's Kitchen editorial cream & black-gold wave invoice.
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
  const margin = 15;
  const contentWidth = pageWidth - margin * 2; // 180mm

  // Brand Palette matching official invoice
  const creamBg: RGB = { r: 251, g: 248, b: 241 }; // #FBF8F1
  const noteCardBg: RGB = { r: 243, g: 236, b: 224 }; // #F3ECE0
  const deepBlack: RGB = { r: 11, g: 10, b: 8 }; // #0B0A08
  const gold: RGB = { r: 229, g: 169, b: 60 }; // #E5A93C
  const labelGoldBrown: RGB = { r: 154, g: 129, b: 85 }; // #9A8155
  const stone900: RGB = { r: 28, g: 25, b: 23 };
  const stone600: RGB = { r: 110, g: 104, b: 95 };
  const stone500: RGB = { r: 140, g: 131, b: 119 };
  const stoneBorder: RGB = { r: 229, g: 223, b: 210 };
  const mutedCream: RGB = { r: 214, g: 207, b: 194 };
  const badgeCoralRed: RGB = { r: 209, g: 72, b: 72 }; // #D14848
  const badgeGreen: RGB = { r: 4, g: 120, b: 87 };
  const badgeAmber: RGB = { r: 217, g: 119, b: 6 };

  // Paint cream background canvas
  doc.setFillColor(creamBg.r, creamBg.g, creamBg.b);
  doc.rect(0, 0, pageWidth, pageHeight, "F");

  // 1. TOP CURVED HEADER WAVE (Gold lower edge + Deep Black top wave)
  doc.setFillColor(gold.r, gold.g, gold.b);
  doc.moveTo(0, 0);
  doc.lineTo(pageWidth, 0);
  doc.lineTo(pageWidth, 43);
  doc.curveTo(145, 36, 70, 56, 0, 50);
  doc.lineTo(0, 0);
  doc.fill();

  doc.setFillColor(deepBlack.r, deepBlack.g, deepBlack.b);
  doc.moveTo(0, 0);
  doc.lineTo(pageWidth, 0);
  doc.lineTo(pageWidth, 40.5);
  doc.curveTo(145, 33.5, 70, 53.5, 0, 47.5);
  doc.lineTo(0, 0);
  doc.fill();

  // Official Thuso Logo on top-left dark wave
  try {
    doc.addImage(THUSO_LOGO_DATA_URL, "PNG", margin - 3, -3, 54, 54);
  } catch {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.setTextColor(255, 255, 255);
    doc.text("Thuso", margin, 26);
  }

  // Right Header: INVOICE + Invoice # + Month + Tagline + Mob
  const rightX = pageWidth - margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(gold.r, gold.g, gold.b);
  doc.text("INVOICE", rightX, 15, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(invoice.invoice_number, rightX, 21, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(mutedCream.r, mutedCream.g, mutedCream.b);
  doc.text(
    `Billing Month: ${formatBillingMonthLabel(invoice.billing_month)}`,
    rightX,
    25.8,
    { align: "right" }
  );

  doc.setFontSize(7.6);
  doc.setTextColor(gold.r, gold.g, gold.b);
  doc.text(
    settings?.tagline || "Fresh, Pure & Nutritious Homemade Meals Daily",
    rightX,
    31,
    { align: "right" }
  );

  const { primaryPhone, altPhone, upiPhone, whatsappSharePhone } = resolveBillPhones(settings);
  const mobLine = altPhone ? `Mob: ${primaryPhone}  |  ${altPhone}` : `Mob: ${primaryPhone}`;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(mobLine, rightX, 35.8, { align: "right" });

  // 2. CLEAN 5-COLUMN METADATA STRIP (Order Date | Invoice Date | Due Date | Order Type | Status Pill)
  let y = 61;

  const isCatering =
    invoice.invoice_number?.startsWith("CAT-") ||
    invoice.order_type?.toLowerCase().includes("catering") ||
    invoice.notes?.toLowerCase().includes("catering");
  const resolvedOrderType = invoice.order_type || (isCatering ? "Catering Order" : "Daily Tiffin");

  const orderDateText =
    invoice.period_start && invoice.period_end && invoice.period_start !== invoice.period_end
      ? `${formatDate(invoice.period_start)} – ${formatDate(invoice.period_end)}`
      : formatDate(invoice.period_start || invoice.created_at);
  const invoiceDateText = formatDate(invoice.invoice_date || invoice.created_at);
  const dueDateText = formatDate(invoice.due_date);

  const metaCols = [
    { x: margin, label: "Order Date", value: orderDateText, sub: invoice.event_time || "" },
    { x: margin + 36, label: "Invoice Date", value: invoiceDateText, sub: "" },
    { x: margin + 72, label: "Due Date", value: dueDateText, sub: "" },
    { x: margin + 108, label: "Order Type", value: resolvedOrderType, sub: "" },
  ];

  metaCols.forEach((col) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.6);
    doc.setTextColor(stone500.r, stone500.g, stone500.b);
    doc.text(col.label, col.x, y);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    const valStr = col.value.length > 21 ? col.value.slice(0, 19) + ".." : col.value;
    doc.text(valStr, col.x, y + 5.2);

    if (col.sub) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.4);
      doc.setTextColor(stone500.r, stone500.g, stone500.b);
      doc.text(col.sub, col.x, y + 9.5);
    }
  });

  // Status Pill on far right
  let statusLabel = "PAYMENT DUE";
  let pillColor = badgeCoralRed;
  if (invoice.status === "paid" || invoice.balance_due <= 0) {
    statusLabel = "PAID";
    pillColor = badgeGreen;
  } else if (invoice.status === "partially_paid") {
    statusLabel = "PARTIALLY PAID";
    pillColor = badgeAmber;
  }
  const pillW = 34;
  const pillH = 7.4;
  const pillX = rightX - pillW;
  const pillY = y - 1.2;
  doc.setFillColor(pillColor.r, pillColor.g, pillColor.b);
  doc.roundedRect(pillX, pillY, pillW, pillH, 3.7, 3.7, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(255, 255, 255);
  doc.text(statusLabel, pillX + pillW / 2, pillY + 4.9, { align: "center" });

  // Horizontal divider after metadata
  y += 15;
  doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
  doc.setLineWidth(0.3);
  doc.line(margin, y, rightX, y);

  // 3. OPEN TWO-COLUMN BILL TO (LEFT) & FROM (RIGHT)
  y += 8.5;
  const custName = invoice.customer?.name || "Customer";
  const rightColX = margin + contentWidth * 0.52;

  // BILL TO
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(labelGoldBrown.r, labelGoldBrown.g, labelGoldBrown.b);
  doc.text("BILL TO", margin, y);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(custName.length > 34 ? custName.slice(0, 32) + "..." : custName, margin, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text(`ID: ${invoice.customer?.customer_number || "CUST"}`, margin, y + 11.2);
  doc.text(`Phone: ${formatPhoneDisplay(invoice.customer?.phone)}`, margin, y + 15.8);
  const addrRaw = invoice.customer?.address || "Pune – Maharashtra";
  const addrLines = doc.splitTextToSize(`Address: ${addrRaw}`, contentWidth * 0.48).slice(0, 2);
  doc.text(addrLines, margin, y + 20.4);

  // FROM
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(labelGoldBrown.r, labelGoldBrown.g, labelGoldBrown.b);
  doc.text("FROM", rightColX, y);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(settings?.business_name || "Thuso – Rakhi's Kitchen", rightColX, y + 6);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  if (settings?.address) {
    const bizAddrLines = doc.splitTextToSize(`${settings.address} | ${primaryPhone}`, contentWidth * 0.46).slice(0, 3);
    doc.text(bizAddrLines, rightColX, y + 11.2);
  } else {
    doc.text("Green Park, Lohegaon Wagholi Rd,", rightColX, y + 11.2);
    doc.text("Opp. Yojna Poultry Farm, Lohegaon,", rightColX, y + 15.8);
    doc.text(`Pune – Maharashtra  |  ${primaryPhone}`, rightColX, y + 20.4);
  }

  // Horizontal divider after addresses
  y += 29;
  doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
  doc.setLineWidth(0.3);
  doc.line(margin, y, rightX, y);

  // 4. MINIMAL EDITORIAL LINE ITEMS TABLE
  y += 9;

  const drawItemsHeader = (topY: number) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.4);
    doc.setTextColor(stone600.r, stone600.g, stone600.b);
    doc.text("ITEM / MEAL DESCRIPTION", margin, topY);
    doc.text("QTY", margin + 106, topY, { align: "center" });

    doc.text("RATE (", margin + 137.5, topY, { align: "right" });
    drawRupeeGlyph(doc, margin + 138, topY, 7.4, stone600, true);
    doc.text(")", margin + 140.4, topY);

    doc.text("AMOUNT (", rightX - 4.2, topY, { align: "right" });
    drawRupeeGlyph(doc, rightX - 3.7, topY, 7.4, stone600, true);
    doc.text(")", rightX - 1.3, topY);

    // Thick black underline
    doc.setDrawColor(stone900.r, stone900.g, stone900.b);
    doc.setLineWidth(0.65);
    doc.line(margin, topY + 3, rightX, topY + 3);
  };

  drawItemsHeader(y);
  y += 10.5;

  const displayItems =
    invoice.items && invoice.items.length > 0
      ? invoice.items.filter(
          (it) =>
            it.meal_type !== "discount" &&
            it.meal_type !== "adjustment" &&
            it.unit_price > 0
        )
      : [];

  const finalItems =
    displayItems.length > 0
      ? displayItems
      : [
          {
            id: "fallback-item",
            invoice_id: invoice.id,
            description: `Tiffin Service - ${formatBillingMonthLabel(invoice.billing_month)}`,
            quantity: 1,
            unit: "",
            unit_price: invoice.total_amount,
            amount: invoice.total_amount,
            meal_type: "lunch" as const,
            created_at: invoice.created_at,
          },
        ];

  const rowHeight = 14.5;
  const maxContentY = pageHeight - 98;

  finalItems.forEach((item, idx) => {
    if (y + rowHeight > maxContentY && idx > 0) {
      drawPageFooter(doc, pageWidth, pageHeight, gold, deepBlack, settings?.business_name || "Thuso – Rakhi's Kitchen", primaryPhone);
      doc.addPage();
      doc.setFillColor(creamBg.r, creamBg.g, creamBg.b);
      doc.rect(0, 0, pageWidth, pageHeight, "F");
      y = 20;
      drawItemsHeader(y);
      y += 10.5;
    }

    // Item Title + Subtitle
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.8);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    const desc =
      item.description.length > 52 ? item.description.slice(0, 50) + "..." : item.description;
    doc.text(desc, margin, y);

    const subtitle =
      (item as any).unit
        ? String((item as any).unit)
        : item.meal_type === "extra" && isCatering
        ? "Catering item"
        : item.meal_type === "extra"
        ? "Extra / Add-on"
        : resolvedOrderType;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.4);
    doc.setTextColor(stone500.r, stone500.g, stone500.b);
    doc.text(subtitle, margin, y + 4.4);

    // Qty
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(String(item.quantity), margin + 106, y + 1.5, { align: "center" });

    // Rate
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(formatAmountFixed(item.unit_price), margin + 141.5, y + 1.5, { align: "right" });

    // Amount
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(formatAmountFixed(item.amount), rightX, y + 1.5, { align: "right" });

    // Bottom hairline after row
    doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
    doc.setLineWidth(0.25);
    doc.line(margin, y + 8.5, rightX, y + 8.5);

    y += rowHeight;
  });

  // Ensure split summary & notes fit cleanly above footer
  y += 6;
  if (y + 72 > pageHeight - 24) {
    drawPageFooter(doc, pageWidth, pageHeight, gold, deepBlack, settings?.business_name || "Thuso – Rakhi's Kitchen", primaryPhone);
    doc.addPage();
    doc.setFillColor(creamBg.r, creamBg.g, creamBg.b);
    doc.rect(0, 0, pageWidth, pageHeight, "F");
    y = 22;
  }

  // 5. OPEN SPLIT SECTION: PAY VIA UPI (LEFT) + FINANCIAL SUMMARY & BALANCE DUE (RIGHT)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  doc.setTextColor(labelGoldBrown.r, labelGoldBrown.g, labelGoldBrown.b);
  doc.text("PAY VIA UPI", margin, y);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(upiPhone, margin, y + 8);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text(settings?.account_name || settings?.business_name || "Thuso Kitchen", margin, y + 13.5);

  doc.setFontSize(7.4);
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("Google Pay • PhonePe • Paytm • BHIM UPI", margin, y + 18.2);

  doc.setFontSize(7.6);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Share the payment screenshot on WhatsApp:", margin, y + 26);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(whatsappSharePhone, margin, y + 30.8);

  // Right Side Summary Rows + Divider + Balance Due
  const sumLeftX = margin + 96;
  const subtotal =
    invoice.subtotal !== undefined
      ? invoice.subtotal
      : finalItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);

  const summaryRows: Array<{ label: string; amount: number; prefix?: string; bold?: boolean }> = [
    { label: "Subtotal", amount: subtotal, bold: false },
  ];
  if (invoice.discount_amount && invoice.discount_amount > 0) {
    summaryRows.push({ label: "Discount", amount: invoice.discount_amount, prefix: "-" });
  }
  if (invoice.delivery_charges && invoice.delivery_charges > 0) {
    summaryRows.push({ label: "Delivery", amount: invoice.delivery_charges, prefix: "+" });
  }
  if (invoice.gst_amount && invoice.gst_amount > 0) {
    summaryRows.push({ label: "GST", amount: invoice.gst_amount, prefix: "+" });
  }
  summaryRows.push({ label: "Total Amount", amount: invoice.total_amount, bold: true });
  summaryRows.push({ label: "Paid / Advance", amount: invoice.paid_amount, bold: false });

  let sY = y + 1;
  summaryRows.forEach((row) => {
    doc.setFont("helvetica", row.bold ? "bold" : "normal");
    doc.setFontSize(8.8);
    doc.setTextColor(stone600.r, stone600.g, stone600.b);
    doc.text(row.label, sumLeftX, sY);
    drawRupeeText(doc, row.amount, rightX, sY, 9, stone900, {
      align: "right",
      bold: true,
      prefix: row.prefix,
    });
    sY += 6.6;
  });

  // Crisp dark divider before Balance Due
  doc.setDrawColor(stone900.r, stone900.g, stone900.b);
  doc.setLineWidth(0.35);
  doc.line(sumLeftX, sY - 1.5, rightX, sY - 1.5);

  const balRowY = sY + 4.8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.2);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text("Balance Due", sumLeftX, balRowY);

  drawRupeeText(doc, invoice.balance_due, rightX, balRowY, 12.2, stone900, {
    align: "right",
    bold: true,
  });

  // Right-aligned Amount in Words & Please pay by date
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  const wordsText = amountToIndianWords(invoice.total_amount);
  doc.text(wordsText, rightX, balRowY + 5.2, { align: "right" });
  doc.text(
    invoice.balance_due <= 0
      ? "Paid in full — Thank you!"
      : `Please pay by ${dueDateText}`,
    rightX,
    balRowY + 9.4,
    { align: "right" }
  );

  // 6. BOTTOM SOFT CREAM NOTES BANNER WITH VERTICAL GOLD LEFT ACCENT
  const notesY = Math.max(y + 38, balRowY + 18);
  const noteStr =
    invoice.notes ||
    `Invoice for ${custName} (${formatBillingMonthLabel(invoice.billing_month)})`;
  const noteLines = doc.splitTextToSize(noteStr, contentWidth - 14).slice(0, 3);
  const notesH = Math.max(13, noteLines.length * 4.6 + 6.5);

  doc.setFillColor(noteCardBg.r, noteCardBg.g, noteCardBg.b);
  doc.roundedRect(margin, notesY, contentWidth, notesH, 2.5, 2.5, "F");

  // Left vertical gold accent bar
  doc.setFillColor(gold.r, gold.g, gold.b);
  doc.rect(margin, notesY, 1.4, notesH, "F");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(noteLines, margin + 6.5, notesY + 7.2);

  // 7. DECORATIVE CURVED BLACK + GOLD WAVE FOOTER
  drawPageFooter(doc, pageWidth, pageHeight, gold, deepBlack, settings?.business_name || "Thuso – Rakhi's Kitchen", primaryPhone);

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
