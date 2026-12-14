import { NextRequest, NextResponse } from "next/server";
import { getInvoiceById, updateInvoicePaymentStatus } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const invoice = await getInvoiceById(params.id);
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    return NextResponse.json(invoice);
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
    const body = await request.json();
    const { status, amount, paymentMethod, transactionId, notes } = body || {};

    const allowedStatuses = ["paid", "partially_paid", "issued", "overdue", "cancelled"];
    if (!status || !allowedStatuses.includes(status)) {
      return NextResponse.json(
        { error: "Valid payment status is required (paid, partially_paid, issued, overdue, cancelled)." },
        { status: 400 }
      );
    }

    const updated = await updateInvoicePaymentStatus({
      invoiceId: params.id,
      status,
      amount: amount !== undefined ? Number(amount) : undefined,
      paymentMethod,
      transactionId,
      notes,
    });

    if (!updated) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error(`PATCH /api/invoices/${params.id} error:`, error);
    return NextResponse.json(
      { error: error.message || "Failed to update payment status" },
      { status: 400 }
    );
  }
}
