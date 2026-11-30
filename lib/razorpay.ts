import Razorpay from "razorpay";
import crypto from "crypto";

/**
 * Returns a configured Razorpay server client instance.
 * Reads RAZORPAY_KEY_ID (or NEXT_PUBLIC_RAZORPAY_KEY_ID) and RAZORPAY_KEY_SECRET from process.env.
 */
export function getRazorpayClient(): Razorpay {
  const keyId =
    process.env.RAZORPAY_KEY_ID ||
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
    "rzp_test_U6Rm3luks8EDWk";
  const keySecret =
    process.env.RAZORPAY_KEY_SECRET ||
    "u3l9dIk73DCw7uQp49k0qwKG";

  if (!keyId || !keySecret) {
    const error: any = new Error(
      "Razorpay API credentials missing. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env."
    );
    error.status = 401;
    throw error;
  }

  return new Razorpay({
    key_id: keyId,
    key_secret: keySecret,
  });
}

/**
 * Verifies Razorpay payment signature using HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET).
 */
export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const keySecret =
    process.env.RAZORPAY_KEY_SECRET ||
    "u3l9dIk73DCw7uQp49k0qwKG";
  if (!keySecret) {
    throw new Error("RAZORPAY_KEY_SECRET is not configured in environment");
  }

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  return expectedSignature === signature;
}
