import { NextRequest, NextResponse } from "next/server";
import { getRazorpayClient } from "@/lib/razorpay";
import { IS_PAY_NOW_ENABLED } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    if (!IS_PAY_NOW_ENABLED) {
      return NextResponse.json(
        { error: "Online payments are currently paused. Please pay directly via cash or UPI to Thuso Kitchen." },
        { status: 403 }
      );
    }
    const keyId =
      process.env.RAZORPAY_KEY_ID ||
      process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
      "rzp_live_U6S4z2uZYbTzDP";
    const keySecret =
      process.env.RAZORPAY_KEY_SECRET ||
      "H2HqCagdRp8ozPHXlK1eGJHJ";

    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Authentication failed: Razorpay API keys not configured in environment" },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { amount, currency = "INR", receipt, notes } = body;

    const amountInPaise = Math.round(Number(amount));

    // Validate amount >= 100 paise (₹1.00)
    if (isNaN(amountInPaise) || amountInPaise < 100) {
      return NextResponse.json(
        { error: "Invalid amount. Minimum amount is 100 paise (₹1.00)." },
        { status: 400 }
      );
    }

    const razorpay = getRazorpayClient();
    const options = {
      amount: amountInPaise,
      currency: String(currency).toUpperCase(),
      receipt: receipt || `rcpt_${Date.now().toString().slice(-8)}`,
      notes: notes || {},
    };

    const order = await razorpay.orders.create(options);

    return NextResponse.json(
      {
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        key_id: keyId,
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("POST /api/create-order error:", error);

    // If Razorpay returns an auth error (status 401)
    if (error.statusCode === 401 || error.status === 401) {
      return NextResponse.json(
        {
          error:
            "Razorpay rejected credentials: Authentication failed. Please check that your active Key ID and Key Secret from the Razorpay Dashboard (Test Mode) are current.",
        },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { error: error.error?.description || error.message || "Failed to create Razorpay order" },
      { status: 500 }
    );
  }
}
