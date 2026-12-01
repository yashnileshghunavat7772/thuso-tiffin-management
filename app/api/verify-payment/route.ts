import { NextRequest, NextResponse } from "next/server";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { getInvoiceById, recordPayment } from "@/lib/data/store";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
      invoice_id,
      customer_id,
      amount,
    } = body;

    // Validate missing fields
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields: razorpay_order_id, razorpay_payment_id, and razorpay_signature are required.",
        },
        { status: 400 }
      );
    }

    // Verify signature HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
    const isSignatureValid = verifyRazorpaySignature(
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature
    );

    if (!isSignatureValid) {
      return NextResponse.json(
        {
          success: false,
          error: "Payment verification failed: Invalid payment signature.",
        },
        { status: 400 }
      );
    }

    // Resolve customer & amount from invoice if omitted so the invoice is always marked paid
    let resolvedCustomerId = customer_id;
    let resolvedAmount = Number(amount || 0);
    if (invoice_id && (!resolvedCustomerId || !resolvedAmount)) {
      const inv = await getInvoiceById(invoice_id);
      if (inv) {
        resolvedCustomerId = resolvedCustomerId || inv.customer_id;
        resolvedAmount = resolvedAmount || Number(inv.balance_due || inv.total_amount || 0);
      }
    }

    // Signature matches! Record payment and mark invoice paid
    let recordedPayment = null;
    if (resolvedCustomerId && resolvedAmount > 0) {
      recordedPayment = await recordPayment({
        customerId: resolvedCustomerId,
        invoiceId: invoice_id || undefined,
        amount: resolvedAmount,
        paymentMethod: "razorpay",
        transactionId: razorpay_payment_id,
        notes: `Razorpay Online Payment (Order ID: ${razorpay_order_id})`,
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: "Payment verified and invoice marked paid",
        payment_id: razorpay_payment_id,
        order_id: razorpay_order_id,
        payment: recordedPayment,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("POST /api/verify-payment error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Internal server error during verification" },
      { status: 500 }
    );
  }
}
