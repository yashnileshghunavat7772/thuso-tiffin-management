/**
 * Application Global Configuration & Feature Toggles
 *
 * Online "Pay Now" Razorpay checkout is ACTIVE across the website.
 * Set NEXT_PUBLIC_ENABLE_PAY_NOW=false in .env / Vercel to pause it again.
 */
export const IS_PAY_NOW_ENABLED: boolean =
  process.env.NEXT_PUBLIC_ENABLE_PAY_NOW === "false" ? false : true;
