import { jsPDF } from "jspdf";
import { Invoice, BusinessSettings } from "@/types";
import {
  formatDate,
  formatAmountFixed,
  formatBillingMonthLabel,
  formatPhoneDisplay,
  amountToIndianWords,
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
function drawPageFooter(doc: jsPDF, pageWidth: number, pageHeight: number, gold: RGB, black: RGB) {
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
    "Thank you for choosing Thuso – Rakhi's Kitchen!",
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
    "Computer-generated invoice from Thuso Tiffin Management System • Contact 7875732006 for any queries",
    pageWidth / 2,
    pageHeight - 3.2,
    { align: "center" }
  );
}

/**
 * Builds a professional jsPDF document matching the official Thuso Rakhi's Kitchen cream & black-gold wave invoice.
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
  const margin = 12;
  const contentWidth = pageWidth - margin * 2; // 186mm

  // Brand Palette matching official invoice
  const creamBg: RGB = { r: 251, g: 248, b: 241 }; // #FBF8F1
  const cardBg: RGB = { r: 255, g: 255, b: 255 };
  const softCreamCard: RGB = { r: 245, g: 239, b: 227 }; // #F5EFE3
  const deepBlack: RGB = { r: 11, g: 10, b: 8 }; // #0B0A08
  const darkCharcoal: RGB = { r: 20, g: 18, b: 15 };
  const gold: RGB = { r: 229, g: 169, b: 60 }; // #E5A93C
  const stone900: RGB = { r: 28, g: 25, b: 23 };
  const stone600: RGB = { r: 87, g: 83, b: 78 };
  const stone500: RGB = { r: 120, g: 113, b: 108 };
  const stoneBorder: RGB = { r: 229, g: 223, b: 210 };
  const mutedCream: RGB = { r: 214, g: 207, b: 194 };
  const badgeRed: RGB = { r: 185, g: 28, b: 28 };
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
    doc.addImage(THUSO_LOGO_DATA_URL, "PNG", margin - 2, -4, 54, 54);
  } catch {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(26);
    doc.setTextColor(255, 255, 255);
    doc.text("Thuso", margin, 26);
  }

  // Right Header: INVOICE + Invoice # + Month + Tagline + Mob
  const rightX = pageWidth - margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(23);
  doc.setTextColor(gold.r, gold.g, gold.b);
  doc.text("INVOICE", rightX, 15.5, { align: "right" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(invoice.invoice_number, rightX, 21.5, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(mutedCream.r, mutedCream.g, mutedCream.b);
  doc.text(
    `Billing Month: ${formatBillingMonthLabel(invoice.billing_month)}`,
    rightX,
    26.2,
    { align: "right" }
  );

  doc.setFontSize(7.8);
  doc.setTextColor(gold.r, gold.g, gold.b);
  doc.text(
    settings?.tagline || "Tiffin Service • Catering • Party Orders",
    rightX,
    31.5,
    { align: "right" }
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text("Mob: 7875732006  |  7385843281", rightX, 36.2, { align: "right" });

  // 2. TWO ROUNDED ADDRESS CARDS (FROM & BILL TO)
  let y = 55;
  const addrGap = 5;
  const addrWidth = (contentWidth - addrGap) / 2; // 90.5mm
  const addrHeight = 33;

  // FROM card
  doc.setFillColor(cardBg.r, cardBg.g, cardBg.b);
  doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, addrWidth, addrHeight, 3.5, 3.5, "FD");

  // Gold dot + FROM
  doc.setFillColor(gold.r, gold.g, gold.b);
  doc.circle(margin + 6.5, y + 6.2, 1.15, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("FROM", margin + 9.5, y + 7.1);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(settings?.business_name || "Thuso – Rakhi's Kitchen", margin + 5.5, y + 13.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Green Park, Lohegaon Wagholi Rd,", margin + 5.5, y + 19);
  doc.text("Opp. Yojna Poultry Farm, Lohegaon,", margin + 5.5, y + 23.5);
  doc.text(`Pune – Maharashtra  |  Ph: ${settings?.phone || "7875732006"}`, margin + 5.5, y + 28);

  // BILL TO card
  const billX = margin + addrWidth + addrGap;
  doc.setFillColor(cardBg.r, cardBg.g, cardBg.b);
  doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
  doc.roundedRect(billX, y, addrWidth, addrHeight, 3.5, 3.5, "FD");

  doc.setFillColor(gold.r, gold.g, gold.b);
  doc.circle(billX + 6.5, y + 6.2, 1.15, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("BILL TO (CUSTOMER)", billX + 9.5, y + 7.1);

  const custName = invoice.customer?.name || "Customer";
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(custName.length > 28 ? custName.slice(0, 26) + "..." : custName, billX + 5.5, y + 13.8);

  doc.setFontSize(8.2);
  const labelColX = billX + 5.5;
  const valColX = billX + 27;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("Customer ID:", labelColX, y + 19.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(invoice.customer?.customer_number || "CUST", valColX, y + 19.5);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("Phone:", labelColX, y + 24);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(formatPhoneDisplay(invoice.customer?.phone), valColX, y + 24);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("Address:", labelColX, y + 28.5);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  const addrRaw = invoice.customer?.address || "Pune – Maharashtra";
  const addrLines = doc.splitTextToSize(addrRaw, addrWidth - 31).slice(0, 2);
  doc.text(addrLines[0] || "", valColX, y + 28.5);

  // 3. FOUR KPI CARDS ROW (INVOICE DATE | DUE DATE | ORDER TYPE | STATUS)
  y += addrHeight + 5; // y = 93
  const kpiGap = 4;
  const kpiWidth = (contentWidth - kpiGap * 3) / 4; // 43.5mm
  const kpiHeight = 19;

  const isCatering =
    invoice.invoice_number?.startsWith("CAT-") ||
    invoice.order_type?.toLowerCase().includes("catering") ||
    invoice.notes?.toLowerCase().includes("catering");
  const resolvedOrderType = invoice.order_type || (isCatering ? "Catering Order" : "Daily Tiffin");

  const kpiCards = [
    { label: "INVOICE DATE", value: formatDate(invoice.created_at) },
    { label: "DUE DATE", value: formatDate(invoice.due_date) },
    { label: "ORDER TYPE", value: resolvedOrderType },
  ];

  kpiCards.forEach((card, i) => {
    const cx = margin + i * (kpiWidth + kpiGap);
    doc.setFillColor(cardBg.r, cardBg.g, cardBg.b);
    doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
    doc.setLineWidth(0.35);
    doc.roundedRect(cx, y, kpiWidth, kpiHeight, 3, 3, "FD");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.8);
    doc.setTextColor(stone500.r, stone500.g, stone500.b);
    doc.text(card.label, cx + 4.5, y + 6.5);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.8);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    const valStr = card.value.length > 18 ? card.value.slice(0, 17) + "..." : card.value;
    doc.text(valStr, cx + 4.5, y + 13.8);
  });

  // 4th KPI Card: Dark STATUS Card
  const statusX = margin + 3 * (kpiWidth + kpiGap);
  doc.setFillColor(darkCharcoal.r, darkCharcoal.g, darkCharcoal.b);
  doc.roundedRect(statusX, y, kpiWidth, kpiHeight, 3, 3, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(gold.r, gold.g, gold.b);
  doc.text("STATUS", statusX + 4.5, y + 6.2);

  let statusLabel = "PAYMENT DUE";
  let pillColor = badgeRed;
  if (invoice.status === "paid" || invoice.balance_due === 0) {
    statusLabel = "PAID";
    pillColor = badgeGreen;
  } else if (invoice.status === "partially_paid") {
    statusLabel = "PARTIALLY PAID";
    pillColor = badgeAmber;
  }
  doc.setFillColor(pillColor.r, pillColor.g, pillColor.b);
  doc.roundedRect(statusX + 4.2, y + 9, kpiWidth - 8.4, 6.8, 3.2, 3.2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(255, 255, 255);
  doc.text(statusLabel, statusX + kpiWidth / 2, y + 13.5, { align: "center" });

  // 4. LINE ITEMS TABLE
  y += kpiHeight + 6; // y = 118

  const drawItemsHeader = (topY: number) => {
    doc.setFillColor(darkCharcoal.r, darkCharcoal.g, darkCharcoal.b);
    doc.roundedRect(margin, topY, contentWidth, 10, 2.5, 2.5, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.6);
    doc.setTextColor(gold.r, gold.g, gold.b);
    doc.text("#", margin + 6.5, topY + 6.3, { align: "center" });
    doc.text("ITEM / MEAL DESCRIPTION", margin + 15, topY + 6.3);
    doc.text("QTY", margin + 108, topY + 6.3, { align: "center" });

    // "RATE (₹)" and "AMOUNT (₹)" using crisp vector Rupee symbol
    doc.text("RATE (", margin + 136, topY + 6.3, { align: "right" });
    drawRupeeGlyph(doc, margin + 136.5, topY + 6.3, 7.6, gold, true);
    doc.text(")", margin + 138.9, topY + 6.3);

    doc.text("AMOUNT (", margin + contentWidth - 8.5, topY + 6.3, { align: "right" });
    drawRupeeGlyph(doc, margin + contentWidth - 8.0, topY + 6.3, 7.6, gold, true);
    doc.text(")", margin + contentWidth - 5.6, topY + 6.3);
  };

  drawItemsHeader(y);
  y += 11.5;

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

  const rowHeight = 14;
  const maxContentY = pageHeight - 102; // Leave comfortable room for payment/summary/footer

  // Draw rounded white container behind contiguous rows
  const itemsStartY = y;
  const maxRowsFirstChunk = Math.max(1, Math.floor((maxContentY - itemsStartY) / rowHeight));
  const firstChunk = finalItems.slice(0, maxRowsFirstChunk);

  if (firstChunk.length > 0) {
    doc.setFillColor(cardBg.r, cardBg.g, cardBg.b);
    doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
    doc.setLineWidth(0.35);
    doc.roundedRect(margin, itemsStartY, contentWidth, firstChunk.length * rowHeight, 3, 3, "FD");
  }

  finalItems.forEach((item, idx) => {
    if (y + rowHeight > maxContentY && idx > 0) {
      drawPageFooter(doc, pageWidth, pageHeight, gold, deepBlack);
      doc.addPage();
      doc.setFillColor(creamBg.r, creamBg.g, creamBg.b);
      doc.rect(0, 0, pageWidth, pageHeight, "F");
      y = 18;
      drawItemsHeader(y);
      y += 11.5;
      const remaining = finalItems.length - idx;
      const chunkRows = Math.min(remaining, Math.floor((pageHeight - 40 - y) / rowHeight));
      doc.setFillColor(cardBg.r, cardBg.g, cardBg.b);
      doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
      doc.roundedRect(margin, y, contentWidth, chunkRows * rowHeight, 3, 3, "FD");
    }

    if (idx > 0 && y > itemsStartY) {
      doc.setDrawColor(240, 236, 228);
      doc.setLineWidth(0.25);
      doc.line(margin + 3, y, margin + contentWidth - 3, y);
    }

    // Gold circular badge around #
    const circleX = margin + 6.5;
    const circleY = y + rowHeight / 2;
    doc.setFillColor(gold.r, gold.g, gold.b);
    doc.circle(circleX, circleY, 2.9, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(String(idx + 1), circleX, circleY + 1, { align: "center" });

    // Item Title + Subtitle
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    const desc =
      item.description.length > 48 ? item.description.slice(0, 46) + "..." : item.description;
    doc.text(desc, margin + 15, y + 6.2);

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
    doc.text(subtitle, margin + 15, y + 10.6);

    // Qty
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(String(item.quantity), margin + 108, y + 8.1, { align: "center" });

    // Rate
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(formatAmountFixed(item.unit_price), margin + 140.5, y + 8.1, { align: "right" });

    // Amount
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(formatAmountFixed(item.amount), margin + contentWidth - 4.5, y + 8.1, {
      align: "right",
    });

    y += rowHeight;
  });

  // Ensure bottom summary sits cleanly above the footer even with few items
  y += 8;
  if (y + 84 > pageHeight - 24) {
    drawPageFooter(doc, pageWidth, pageHeight, gold, deepBlack);
    doc.addPage();
    doc.setFillColor(creamBg.r, creamBg.g, creamBg.b);
    doc.rect(0, 0, pageWidth, pageHeight, "F");
    y = 20;
  }

  // 5. PAYMENT INFORMATION CARD (LEFT) + FINANCIAL SUMMARY & BALANCE DUE (RIGHT)
  const midGap = 6;
  const leftW = 95;
  const rightW = contentWidth - leftW - midGap; // 85mm
  const rightCardX = margin + leftW + midGap;
  const midCardH = 54;

  // Left Payment Information White Card
  doc.setFillColor(cardBg.r, cardBg.g, cardBg.b);
  doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, leftW, midCardH, 3.5, 3.5, "FD");

  doc.setFillColor(gold.r, gold.g, gold.b);
  doc.circle(margin + 6.5, y + 6.5, 1.15, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("PAYMENT INFORMATION (UPI / BANK)", margin + 9.5, y + 7.4);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.8);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  doc.text("Pay via UPI to the official number", margin + 5.5, y + 13);

  // Dark UPI Pill Box
  const upiPhone = settings?.upi_id || "7875732006";
  doc.setFillColor(deepBlack.r, deepBlack.g, deepBlack.b);
  doc.roundedRect(margin + 5.5, y + 15.2, leftW - 11, 10.5, 2.5, 2.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(gold.r, gold.g, gold.b);
  doc.text(upiPhone, margin + 9.5, y + 22.1);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(235, 232, 226);
  doc.text("UPI ID / PHONE", margin + leftW - 9.5, y + 21.5, { align: "right" });

  // Account Name
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.4);
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("Account Name", margin + 5.5, y + 30.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.8);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(settings?.account_name || "Rakhi (Thuso Kitchen)", margin + 5.5, y + 35.5);

  // 4 Payment App Chips
  const apps = ["Google Pay", "PhonePe", "Paytm", "BHIM UPI"];
  let chipX = margin + 5.5;
  const chipY = y + 38.5;
  apps.forEach((app) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    const chipW = doc.getTextWidth(app) + 5.2;
    doc.setFillColor(softCreamCard.r, softCreamCard.g, softCreamCard.b);
    doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
    doc.setLineWidth(0.25);
    doc.roundedRect(chipX, chipY, chipW, 5.5, 1.5, 1.5, "FD");
    doc.setTextColor(stone900.r, stone900.g, stone900.b);
    doc.text(app, chipX + chipW / 2, chipY + 3.8, { align: "center" });
    chipX += chipW + 2.2;
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  const waShareLabel = "After payment, share the screenshot on WhatsApp:";
  doc.text(waShareLabel, margin + 5.5, y + 49.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  doc.text(` +91 ${upiPhone}`, margin + 5.5 + doc.getTextWidth(waShareLabel), y + 49.5);

  // Right Side Financial Summary Rows + Dark Gold-Bordered Balance Due Card
  const subtotal =
    invoice.subtotal !== undefined
      ? invoice.subtotal
      : finalItems.reduce((sum, it) => sum + (Number(it.amount) || 0), 0);

  const summaryRows: Array<{ label: string; amount: number; prefix?: string; bold?: boolean }> = [
    { label: "Subtotal", amount: subtotal },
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
  summaryRows.push({ label: "Paid / Advance", amount: invoice.paid_amount });

  const sumBoxH = Math.max(25, summaryRows.length * 7.2 + 4);
  doc.setFillColor(cardBg.r, cardBg.g, cardBg.b);
  doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
  doc.setLineWidth(0.35);
  doc.roundedRect(rightCardX, y, rightW, sumBoxH, 3.5, 3.5, "FD");

  let sY = y + 6.8;
  summaryRows.forEach((row, rIdx) => {
    if (rIdx > 0) {
      doc.setDrawColor(242, 238, 230);
      doc.setLineWidth(0.2);
      doc.line(rightCardX + 4, sY - 4.7, rightCardX + rightW - 4, sY - 4.7);
    }
    doc.setFont("helvetica", row.bold ? "bold" : "normal");
    doc.setFontSize(8.4);
    doc.setTextColor(
      row.bold ? stone900.r : stone600.r,
      row.bold ? stone900.g : stone600.g,
      row.bold ? stone900.b : stone600.b
    );
    doc.text(row.label, rightCardX + 5, sY);
    drawRupeeText(doc, row.amount, rightCardX + rightW - 5, sY, 8.6, stone900, {
      align: "right",
      bold: Boolean(row.bold),
      prefix: row.prefix,
    });
    sY += 7.2;
  });

  // Dark Gold-Bordered BALANCE DUE Card
  const balY = y + sumBoxH + 3.5;
  const balH = Math.max(23, midCardH - sumBoxH - 3.5);
  doc.setFillColor(deepBlack.r, deepBlack.g, deepBlack.b);
  doc.setDrawColor(gold.r, gold.g, gold.b);
  doc.setLineWidth(0.85);
  doc.roundedRect(rightCardX, balY, rightW, balH, 3.5, 3.5, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(gold.r, gold.g, gold.b);
  doc.text("BALANCE DUE", rightCardX + 5.5, balY + 6.2);

  drawRupeeText(
    doc,
    invoice.balance_due,
    rightCardX + 5.5,
    balY + 14.8,
    17,
    { r: 255, g: 255, b: 255 },
    { align: "left", bold: true }
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(mutedCream.r, mutedCream.g, mutedCream.b);
  doc.text(
    invoice.balance_due <= 0
      ? "Paid in full — Thank you!"
      : `Please pay by ${formatDate(invoice.due_date)}`,
    rightCardX + 5.5,
    balY + 20.5
  );

  // 6. FULL-WIDTH CREAM CARD: AMOUNT IN WORDS | NOTE
  const wordsY = Math.max(y + midCardH, balY + balH) + 6;
  const wordsH = 18;
  doc.setFillColor(softCreamCard.r, softCreamCard.g, softCreamCard.b);
  doc.setDrawColor(stoneBorder.r, stoneBorder.g, stoneBorder.b);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, wordsY, contentWidth, wordsH, 3, 3, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("AMOUNT IN WORDS", margin + 5.5, wordsY + 6.2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.4);
  doc.setTextColor(stone900.r, stone900.g, stone900.b);
  const wordsLines = doc.splitTextToSize(
    amountToIndianWords(invoice.total_amount),
    contentWidth * 0.5 - 8
  );
  doc.text(wordsLines.slice(0, 2), margin + 5.5, wordsY + 11.8);

  const noteColX = margin + contentWidth * 0.53;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(stone500.r, stone500.g, stone500.b);
  doc.text("NOTE", noteColX, wordsY + 6.2);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(stone600.r, stone600.g, stone600.b);
  const noteStr =
    invoice.notes ||
    `Invoice for ${custName} (${formatBillingMonthLabel(invoice.billing_month)})`;
  const noteLines = doc.splitTextToSize(noteStr, contentWidth * 0.44);
  doc.text(noteLines.slice(0, 2), noteColX, wordsY + 11.8);

  // 7. DECORATIVE CURVED BLACK + GOLD WAVE FOOTER
  drawPageFooter(doc, pageWidth, pageHeight, gold, deepBlack);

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
