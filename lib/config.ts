/**
 * Application Global Configuration & Feature Toggles
 *
 * To re-activate the "Pay Now" online payment checkout feature across the entire website:
 * 1. Change IS_PAY_NOW_ENABLED to true below, OR
 * 2. Set NEXT_PUBLIC_ENABLE_PAY_NOW=true in .env / Vercel Environment Variables.
 */
export const IS_PAY_NOW_ENABLED: boolean =
  process.env.NEXT_PUBLIC_ENABLE_PAY_NOW === "true" ? true : false;
