"use client";

import { useState } from "react";
import { CreditCard, Loader2, CheckCircle2, AlertCircle } from "lucide-react";
import { formatCurrency, cn } from "@/lib/utils";
import { IS_PAY_NOW_ENABLED } from "@/lib/config";

interface RazorpayCheckoutButtonProps {
  amount: number; // in INR
  invoiceId?: string;
  invoiceNumber?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  buttonText?: string;
  className?: string;
  disabled?: boolean;
  onSuccess?: (verifyData: any) => void;
  onError?: (errorMessage: string) => void;
}

export default function RazorpayCheckoutButton({
  amount,
  invoiceId,
  invoiceNumber,
  customerId,
  customerName,
  customerPhone,
  customerEmail,
  buttonText,
  className,
  disabled = false,
  onSuccess,
  onError,
}: RazorpayCheckoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paidSuccess, setPaidSuccess] = useState(false);

  // If online payments are disabled, hide checkout button cleanly
  if (!IS_PAY_NOW_ENABLED) {
    return null;
  }

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined") {
        resolve(false);
        return;
      }
      if ((window as any).Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handlePay = async () => {
    if (amount <= 0 || disabled || loading) return;

    setLoading(true);
    setErrorMessage(null);

    try {
      // 1. Ensure Razorpay SDK is loaded
      const isScriptLoaded = await loadRazorpayScript();
      if (!isScriptLoaded) {
        throw new Error(
          "Could not load Razorpay SDK. Please check your internet connection."
        );
      }

      // Amount in paise (1 INR = 100 paise)
      const amountInPaise = Math.round(amount * 100);

      // 2. Call backend /api/create-order
      const orderRes = await fetch("/api/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountInPaise,
          currency: "INR",
          receipt: `rcpt_${(invoiceNumber || invoiceId || Date.now().toString()).slice(-20)}`,
          notes: {
            invoiceId: invoiceId || "",
            invoiceNumber: invoiceNumber || "",
            customerId: customerId || "",
          },
        }),
      });

      const orderData = await orderRes.json();

      if (!orderRes.ok) {
        throw new Error(
          orderData.error || "Failed to initialize payment order with Razorpay."
        );
      }

      const { order_id, key_id } = orderData;
      const razorpayKey =
        key_id || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "rzp_live_U6S4z2uZYbTzDP";

      // 3. Open Razorpay Checkout modal
      const options = {
        key: razorpayKey,
        amount: amountInPaise,
        currency: "INR",
        name: "THUSO – Rakhi's Kitchen",
        description: invoiceNumber
          ? `Tiffin Invoice #${invoiceNumber}`
          : "Tiffin Meal Bill Payment",
        image: "/logo.png",
        order_id: order_id,
        prefill: {
          name: customerName || "",
          contact: customerPhone?.replace(/[^0-9]/g, "").slice(-10) || "",
          email: customerEmail || "",
        },
        theme: {
          color: "#d97706", // Amber
        },
        handler: async function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          // 4. Verify payment signature on backend
          try {
            const verifyRes = await fetch("/api/verify-payment", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                invoice_id: invoiceId,
                customer_id: customerId,
                amount: amount,
              }),
            });

            const verifyData = await verifyRes.json();

            if (verifyRes.ok && verifyData.success) {
              setPaidSuccess(true);
              if (onSuccess) onSuccess(verifyData);
            } else {
              throw new Error(
                verifyData.error || "Payment verification failed. Please contact support."
              );
            }
          } catch (err: any) {
            const msg = err.message || "Payment verification failed.";
            setErrorMessage(msg);
            if (onError) onError(msg);
          } finally {
            setLoading(false);
          }
        },
        modal: {
          ondismiss: function () {
            setLoading(false);
            const msg = "Payment cancelled.";
            if (onError) onError(msg);
          },
        },
      };

      const razorpayInstance = new (window as any).Razorpay(options);

      razorpayInstance.on("payment.failed", function (resp: any) {
        setLoading(false);
        const failMsg =
          resp.error?.description ||
          resp.error?.reason ||
          "Payment failed. Please try a different card or UPI.";
        setErrorMessage(failMsg);
        if (onError) onError(failMsg);
      });

      razorpayInstance.open();
    } catch (err: any) {
      setLoading(false);
      const msg = err.message || "An error occurred while opening checkout.";
      setErrorMessage(msg);
      if (onError) onError(msg);
    }
  };

  if (paidSuccess) {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
        <span>Paid Successfully!</span>
      </div>
    );
  }

  return (
    <div className={cn("inline-flex flex-col items-start gap-1", className?.includes("w-full") && "w-full")}>
      <button
        type="button"
        disabled={disabled || loading || amount <= 0}
        onClick={handlePay}
        className={cn(
          "inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed",
          className ||
            "bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-700 hover:to-amber-800 text-white"
        )}
      >
        {loading ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Processing...</span>
          </>
        ) : (
          <>
            <CreditCard className="w-3.5 h-3.5" />
            <span>
              {buttonText || `Pay Online ${formatCurrency(amount)}`}
            </span>
          </>
        )}
      </button>

      {errorMessage && (
        <div className="flex items-center gap-1 text-[11px] text-rose-600 font-semibold animate-in fade-in">
          <AlertCircle className="w-3 h-3 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
