import { NextRequest, NextResponse } from "next/server";
import { verifyRazorpaySignature } from "@/lib/razorpay";
import { recordPayment } from "@/lib/data/store";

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

    // Signature matches! Record payment in database if customer/invoice provided
    let recordedPayment = null;
    if (customer_id && amount) {
      try {
        recordedPayment = await recordPayment({
          customerId: customer_id,
          invoiceId: invoice_id || undefined,
          amount: Number(amount),
          paymentMethod: "razorpay",
          transactionId: razorpay_payment_id,
          notes: `Razorpay Online Payment (Order ID: ${razorpay_order_id})`,
        });
      } catch (dbErr: any) {
        console.error("Payment verified, but recording in store failed:", dbErr);
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "Payment verified successfully",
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
