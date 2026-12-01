import Razorpay from "razorpay";
import crypto from "crypto";

/**
 * Resolves active Razorpay credentials consistently for both order creation and signature verification.
 */
export function getRazorpayCredentials(): { keyId: string; keySecret: string } {
  const keyId = (
    process.env.RAZORPAY_KEY_ID ||
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
    "rzp_live_U6S4z2uZYbTzDP"
  ).trim();
  const keySecret = (
    process.env.RAZORPAY_KEY_SECRET ||
    "H2HqCagdRp8ozPHXlK1eGJHJ"
  ).trim();

  if (!keyId || !keySecret) {
    const error: any = new Error(
      "Razorpay API credentials missing. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in .env."
    );
    error.status = 401;
    throw error;
  }

  return { keyId, keySecret };
}

/**
 * Returns a configured Razorpay server client instance.
 */
export function getRazorpayClient(): Razorpay {
  const { keyId, keySecret } = getRazorpayCredentials();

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
  const { keySecret } = getRazorpayCredentials();

  const expectedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const actualBuf = Buffer.from(String(signature || "").trim(), "utf8");

  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }

  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
