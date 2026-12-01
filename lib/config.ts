/**
 * Application Global Configuration & Feature Toggles
 *
 * Online "Pay Now" Razorpay checkout is currently PAUSED across the website.
 * Set NEXT_PUBLIC_ENABLE_PAY_NOW=true in .env / Vercel (or flip below) to re-enable it.
 */
export const IS_PAY_NOW_ENABLED: boolean =
  process.env.NEXT_PUBLIC_ENABLE_PAY_NOW === "true";
