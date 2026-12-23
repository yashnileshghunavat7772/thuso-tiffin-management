import { NextRequest, NextResponse } from "next/server";
import {
  getInvoiceById,
  updateInvoicePaymentStatus,
  updateInvoiceDetails,
  deleteInvoiceById,
} from "@/lib/data/store";
import { getSessionFromRequest, getProviderIdFromSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId =
      session?.role === "admin" ? getProviderIdFromSession(session) : undefined;
    const invoice = await getInvoiceById(params.id, providerId);
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    return NextResponse.json(invoice, {
      headers: { "Cache-Control": "no-store, no-cache, must-revalidate" },
    });
  } catch (error: any) {
    console.error(`GET /api/invoices/${params.id} error:`, error);
    return NextResponse.json({ error: error.message || "Failed to fetch invoice" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const body = await request.json();
    const {
      status,
      amount,
      paidAmount,
      paymentMethod,
      transactionId,
      notes,
      items,
      discount,
      deliveryCharges,
      gstPercent,
      totalAmount,
      invoiceDate,
      dueDate,
    } = body || {};

    const allowedStatuses = ["paid", "partially_paid", "issued", "overdue", "cancelled"];
    if (status !== undefined && !allowedStatuses.includes(status)) {
      return NextResponse.json(
        { error: "Valid payment status is required (paid, partially_paid, issued, overdue, cancelled)." },
        { status: 400 }
      );
    }

    const hasFullEditFields =
      items !== undefined ||
      discount !== undefined ||
      deliveryCharges !== undefined ||
      gstPercent !== undefined ||
      totalAmount !== undefined ||
      paidAmount !== undefined ||
      invoiceDate !== undefined ||
      dueDate !== undefined;

    // Dashboard partial-payment incremental flow passes { status: "partially_paid", amount } without paidAmount
    const updated =
      !hasFullEditFields && status && amount !== undefined
        ? await updateInvoicePaymentStatus(
            {
              invoiceId: params.id,
              status,
              amount: Number(amount),
              paymentMethod,
              transactionId,
              notes,
            },
            providerId
          )
        : await updateInvoiceDetails(
            {
              invoiceId: params.id,
              items,
              discount,
              deliveryCharges,
              gstPercent,
              totalAmount,
              status,
              paidAmount: paidAmount !== undefined ? Number(paidAmount) : undefined,
              paymentMethod,
              invoiceDate,
              dueDate,
              notes,
            },
            providerId
          );

    if (!updated) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error(`PATCH /api/invoices/${params.id} error:`, error);
    return NextResponse.json(
      { error: error.message || "Failed to update invoice" },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getSessionFromRequest(request);
    const providerId = getProviderIdFromSession(session);
    const deleted = await deleteInvoiceById(params.id, providerId);
    if (!deleted) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`DELETE /api/invoices/${params.id} error:`, error);
    return NextResponse.json(
      { error: error.message || "Failed to delete invoice" },
      { status: 500 }
    );
  }
}
