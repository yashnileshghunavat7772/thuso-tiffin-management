"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Sun,
  Moon,
  CheckCircle2,
  Clock,
  CreditCard,
  Receipt,
  Sparkles,
  Phone,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Check,
  MessageSquare,
  Headset,
  AlertTriangle,
  Pause,
  HelpCircle,
  History,
  FileText,
  BadgeCheck,
  X,
  Send,
  Utensils,
} from "lucide-react";
import { Customer, Subscription, Invoice } from "@/types";
import {
  formatCurrency,
  formatDate,
  getDeliveryStatusDetails,
  getTodayDateIST,
  formatTodayLabelIST,
  cn,
} from "@/lib/utils";
import { IS_PAY_NOW_ENABLED } from "@/lib/config";
import RazorpayCheckoutButton from "@/components/RazorpayCheckoutButton";
import { useResolvedCustomerId } from "@/lib/useResolvedCustomerId";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { KpiGridSkeleton, CardsListSkeleton } from "@/components/ui/Skeleton";

export default function CustomerDashboardPage() {
  const { customerId, resolving } = useResolvedCustomerId();
  const { toast: globalToast } = useFeedback();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [calendarSummary, setCalendarSummary] = useState<any>(null);
  const [todayData, setTodayData] = useState<any>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [votingMeal, setVotingMeal] = useState<"lunch" | "dinner" | null>(null);

  // Pay Now Modal state (preserved for when IS_PAY_NOW_ENABLED is turned on)
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payMethod, setPayMethod] = useState("upi");
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [processingPay, setProcessingPay] = useState(false);

  // Support Modals (Report Late/Miss, Pause/Modify, FAQs)
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueMeal, setIssueMeal] = useState<"Lunch" | "Dinner">("Lunch");
  const [issueType, setIssueType] = useState("Delivery delayed / late");
  const [issueNotes, setIssueNotes] = useState("");

  const [pauseModalOpen, setPauseModalOpen] = useState(false);
  const [pauseFrom, setPauseFrom] = useState(() => getTodayDateIST());
  const [pauseTo, setPauseTo] = useState(() => getTodayDateIST());
  const [pauseReason, setPauseReason] = useState("Pause tiffin (out of station)");

  const [faqModalOpen, setFaqModalOpen] = useState(false);

  const showToast = (msg: string) => {
    globalToast(msg, "success");
  };

  const todayStr = getTodayDateIST();
  const currentMonthTitle = useMemo(() => {
    const d = new Date(`${todayStr}T00:00:00+05:30`);
    return new Intl.DateTimeFormat("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(d);
  }, [todayStr]);

  const fetchCustomerData = async (silent = false, refreshInvoices = !silent) => {
    if (!customerId) {
      setLoading(false);
      return;
    }
    if (!silent) {
      setLoading(true);
    }
    try {
      const [yStr, mStr] = todayStr.split("-");
      const currentYear = parseInt(yStr, 10);
      const currentMonth = parseInt(mStr, 10);

      const [custRes, invRes] = await Promise.all([
        fetch(`/api/customers/${customerId}?calendar=true&year=${currentYear}&month=${currentMonth}`, {
          cache: "no-store",
        }),
        refreshInvoices
          ? fetch(`/api/invoices?customerId=${customerId}`, { cache: "no-store" })
          : Promise.resolve(null),
      ]);

      if (custRes.ok) {
        const data = await custRes.json();
        setCustomer(data.customer);
        setSubscription(data.subscription);
        setCalendarSummary(data.calendar?.summary);

        const today =
          data.calendar?.days?.find((d: any) => d.date === todayStr) ||
          data.calendar?.days?.[data.calendar.days.length - 1];
        setTodayData(today);
      } else if (!silent) {
        setCustomer(null);
      }

      if (invRes && invRes.ok) {
        const invData = await invRes.json();
        setInvoices(Array.isArray(invData) ? invData : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!resolving && customerId) {
      fetchCustomerData();
    } else if (!resolving) {
      setLoading(false);
    }
  }, [customerId, resolving]);

  const activeInvoice = invoices.find((inv) => inv.balance_due > 0) || invoices[0];
  const totalOutstanding = invoices.reduce((sum, inv) => sum + (Number(inv.balance_due) || 0), 0);

  // Customer self-voting for today's meal (Instant Optimistic UI + Background Sync)
  const handleVoteMeal = async (mealType: "lunch" | "dinner", vote: "yes" | "no") => {
    if (!customer) return;
    const prevTodayData = todayData;
    const newStatus = vote === "yes" ? "ordered" : "no_meal";
    const mealPrice =
      mealType === "lunch"
        ? subscription?.lunch_rate ?? 60
        : subscription?.dinner_rate ?? 60;

    // 1. Instant optimistic UI update (0ms wait)
    setTodayData((prev: any) => ({
      ...(prev || { date: todayStr }),
      [mealType]: {
        ...(prev?.[mealType] || {}),
        status: newStatus,
        quantity: vote === "yes" ? 1 : 0,
        price: mealPrice,
      },
    }));
    setVotingMeal(mealType);

    try {
      const res = await fetch("/api/daily-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customer.id,
          dateStr: todayStr,
          mealType,
          status: newStatus,
          quantity: vote === "yes" ? 1 : 0,
          notes: `Customer portal vote: ${vote.toUpperCase()}`,
          updatedBy: `${customer.name} (Customer)`,
        }),
      });

      if (res.ok) {
        showToast(
          vote === "yes"
            ? `${mealType === "lunch" ? "Lunch" : "Dinner"} confirmed! Kitchen notified.`
            : `${mealType === "lunch" ? "Lunch" : "Dinner"} marked NO. ₹0 will be charged.`
        );
        // Silent background refresh of monthly summary without hiding UI
        fetchCustomerData(true);
      } else {
        setTodayData(prevTodayData);
        showToast("Could not save your vote. Please try again.");
      }
    } catch (err) {
      console.error(err);
      setTodayData(prevTodayData);
      showToast("Network error saving your vote.");
    } finally {
      setVotingMeal(null);
    }
  };

  const handlePayNow = async () => {
    if (!activeInvoice) return;
    setProcessingPay(true);

    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customer?.id,
          invoiceId: activeInvoice.id,
          amount: activeInvoice.balance_due,
          paymentMethod: payMethod,
          transactionId: `RAZORPAY_${Date.now()}`,
          notes: "Customer portal instant payment",
        }),
      });

      if (res.ok) {
        setPaymentSuccess(true);
        setTimeout(() => {
          setPaymentSuccess(false);
          setPayModalOpen(false);
          fetchCustomerData();
        }, 2000);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Payment failed. Please try again.");
      }
    } catch (err) {
      console.error(err);
      showToast("Network error during payment.");
    } finally {
      setProcessingPay(false);
    }
  };

  useEffect(() => {
    if (!issueModalOpen && !pauseModalOpen && !faqModalOpen && !payModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIssueModalOpen(false);
        setPauseModalOpen(false);
        setFaqModalOpen(false);
        setPayModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [issueModalOpen, pauseModalOpen, faqModalOpen, payModalOpen]);

  const openSupportWhatsApp = (messageText: string) => {
    const url = `https://wa.me/917875732006?text=${encodeURIComponent(messageText)}`;
    window.open(url, "_blank");
  };

  const handleSendIssueReport = (e: React.FormEvent) => {
    e.preventDefault();
    const msg =
      `*THUSO Kitchen Support — Delivery Escalation*\n` +
      `Customer: ${customer?.name} (${customer?.customer_number})\n` +
      `Phone: ${customer?.phone}\n` +
      `Meal: ${issueMeal} (${formatDate(todayStr)})\n` +
      `Issue: ${issueType}\n` +
      (issueNotes.trim() ? `Details: ${issueNotes.trim()}\n` : "");
    openSupportWhatsApp(msg);
    setIssueModalOpen(false);
    setIssueNotes("");
    showToast("Opening WhatsApp to send escalation to Rakhi's Kitchen...");
  };

  const handleSendPauseRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const msg =
      `*THUSO Kitchen — Pause / Meal Modification Request*\n` +
      `Customer: ${customer?.name} (${customer?.customer_number})\n` +
      `Phone: ${customer?.phone}\n` +
      `Dates: ${pauseFrom} to ${pauseTo}\n` +
      `Request: ${pauseReason}\n`;
    openSupportWhatsApp(msg);
    setPauseModalOpen(false);
    showToast("Opening WhatsApp with your pause/modify request...");
  };

  if (loading || resolving) {
    return (
      <div className="space-y-5">
        <KpiGridSkeleton count={3} />
        <CardsListSkeleton count={3} />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="bg-white border border-stone-200 rounded-3xl p-10 text-center space-y-3 max-w-lg mx-auto shadow-sm">
        <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
        <h3 className="text-base font-bold text-stone-900">Account Not Found</h3>
        <p className="text-xs text-stone-500">
          This customer profile may have been removed or requires signing in.
        </p>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
          >
            Go to Customer Login
          </Link>
        </div>
      </div>
    );
  }

  const lunchRawStatus = todayData?.lunch?.status || "pending";
  const dinnerRawStatus = todayData?.dinner?.status || "pending";
  const lunchStatus = getDeliveryStatusDetails(lunchRawStatus);
  const dinnerStatus = getDeliveryStatusDetails(dinnerRawStatus);

  const isLunchYes =
    lunchRawStatus === "ordered" ||
    lunchRawStatus === "delivered" ||
    lunchRawStatus === "extra" ||
    lunchRawStatus === "scheduled";
  const isLunchNo =
    lunchRawStatus === "no_meal" ||
    lunchRawStatus === "not_taken" ||
    lunchRawStatus === "cancelled";

  const isDinnerYes =
    dinnerRawStatus === "ordered" ||
    dinnerRawStatus === "delivered" ||
    dinnerRawStatus === "extra" ||
    dinnerRawStatus === "scheduled";
  const isDinnerNo =
    dinnerRawStatus === "no_meal" ||
    dinnerRawStatus === "not_taken" ||
    dinnerRawStatus === "cancelled";

  const directChatText = `Hello Rakhi's Kitchen! I am ${customer.name} (${customer.customer_number}). I need assistance regarding my tiffin.`;

  return (
    <div className="space-y-5">
      {/* Responsive Desktop Grid (12 cols on lg+, stacked mobile app layout on < lg) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* LEFT / MAIN COLUMN (7 cols on Desktop) */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. Hero Welcome Card */}
          <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#261E1A] via-[#1E1714] to-[#120D0B] text-white p-5 sm:p-7 shadow-xl">
            <div className="absolute -right-8 -bottom-10 w-44 h-44 bg-[#ea580c]/25 rounded-full blur-3xl pointer-events-none" />
            <div className="absolute top-0 right-4 w-28 h-28 bg-amber-400/10 rounded-full blur-2xl pointer-events-none" />

            <div className="relative z-10">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/10 text-amber-300 text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{formatTodayLabelIST("long")}</span>
                </div>
                <div className="bg-black/80 border border-amber-500/30 rounded-xl p-1.5 shadow-sm shrink-0">
                  <img
                    src="/logo.png"
                    alt="Thuso"
                    className="h-7 sm:h-9 w-auto object-contain"
                  />
                </div>
              </div>

              <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight text-white leading-snug">
                Namaste, <span className="text-amber-400">{customer.name}!</span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed max-w-xl">
                Decide your meals daily, track your delivery status, and manage bills with zero hassle.
              </p>

              {/* Customer Identity Chips */}
              <div className="mt-4 pt-3.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-300 flex items-center gap-1.5">
                  <BadgeCheck className="w-4 h-4 text-amber-400" />
                  <span>
                    ID: <strong className="text-white font-bold font-mono">{customer.customer_number}</strong>
                  </span>
                </span>

                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[11px] font-semibold">
                  {subscription?.plan_name || "Daily Flexible Plan"} (
                  {subscription?.billing_type === "fixed_monthly" ? "Fixed Monthly" : "Vote Daily"})
                </span>
              </div>
            </div>
          </section>

          {/* 2. Prominent Billing Card on Mobile (< lg shows here right below Hero; hidden on lg+ because shown in Right Column) */}
          <div className="lg:hidden">
            <BillingCard
              customerId={customerId}
              customer={customer}
              activeInvoice={activeInvoice}
              totalOutstanding={totalOutstanding}
              onPaymentSuccess={() => {
                showToast("Payment verified & marked Paid!");
                fetchCustomerData(true, true);
              }}
              onPaymentError={(msg) => showToast(msg)}
            />
          </div>

          {/* 3. Today's Meal Decisions & Delivery */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
                  <span>Today&apos;s Meal Decisions</span>
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                  </span>
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-500">
                  Synced live with daily kitchen orders
                </p>
              </div>
              <span className="text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-lg shadow-2xs">
                {formatDate(todayStr)}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Afternoon Lunch Card */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-orange-100/90 shadow-[0_2px_12px_-2px_rgba(28,25,23,0.06)] flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100 shrink-0">
                        <Sun className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-slate-900 leading-tight">
                          Afternoon Lunch
                        </h3>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>12:30 PM - 01:30 PM</span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "text-[10px] font-extrabold tracking-wide uppercase px-2.5 py-1 rounded-full border whitespace-nowrap",
                        lunchStatus.color
                      )}
                    >
                      {lunchStatus.shortLabel}
                    </span>
                  </div>

                  <div className="mt-3 py-2 px-3 rounded-xl bg-stone-50 border border-stone-100 text-[11px] text-stone-600 flex items-center justify-between gap-2">
                    <span className="truncate">Fresh Home-style Veg Tiffin</span>
                    <span className="text-xs text-amber-700 font-bold whitespace-nowrap tabular-nums">
                      {formatCurrency(subscription?.lunch_rate ?? 60)}
                    </span>
                  </div>
                </div>

                <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600">Vote for Today:</span>
                  <div className="inline-flex gap-2">
                    <button
                      type="button"
                      disabled={votingMeal === "lunch"}
                      onClick={() => handleVoteMeal("lunch", "yes")}
                      className={cn(
                        "px-3.5 py-1.5 rounded-lg text-xs font-bold active:scale-95 transition flex items-center gap-1 border",
                        isLunchYes
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-sm ring-2 ring-emerald-500/20"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-400"
                      )}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>YES</span>
                    </button>
                    <button
                      type="button"
                      disabled={votingMeal === "lunch"}
                      onClick={() => handleVoteMeal("lunch", "no")}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-bold active:scale-95 transition border",
                        isLunchNo
                          ? "bg-slate-800 text-white border-slate-800 shadow-sm"
                          : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                      )}
                    >
                      NO
                    </button>
                  </div>
                </div>
              </div>

              {/* Evening Dinner Card */}
              <div className="bg-white rounded-2xl p-4 sm:p-5 border border-orange-100/90 shadow-[0_2px_12px_-2px_rgba(28,25,23,0.06)] flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100 shrink-0">
                        <Moon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-sm text-slate-900 leading-tight">
                          Evening Dinner
                        </h3>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>07:30 PM - 08:30 PM</span>
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        "text-[10px] font-extrabold tracking-wide uppercase px-2.5 py-1 rounded-full border whitespace-nowrap",
                        dinnerStatus.color
                      )}
                    >
                      {dinnerStatus.shortLabel}
                    </span>
                  </div>

                  <div className="mt-3 py-2 px-3 rounded-xl bg-stone-50 border border-stone-100 text-[11px] text-stone-600 flex items-center justify-between gap-2">
                    <span className="truncate">Fresh Home-style Veg Tiffin</span>
                    <span className="text-xs text-amber-700 font-bold whitespace-nowrap tabular-nums">
                      {formatCurrency(subscription?.dinner_rate ?? 60)}
                    </span>
                  </div>
                </div>

                <div className="mt-3.5 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600">Vote for Today:</span>
                  <div className="inline-flex gap-2">
                    <button
                      type="button"
                      disabled={votingMeal === "dinner"}
                      onClick={() => handleVoteMeal("dinner", "yes")}
                      className={cn(
                        "px-3.5 py-1.5 rounded-lg text-xs font-bold active:scale-95 transition flex items-center gap-1 border",
                        isDinnerYes
                          ? "bg-emerald-600 text-white border-emerald-600 shadow-sm ring-2 ring-emerald-500/20"
                          : "bg-white border-slate-200 text-slate-700 hover:bg-emerald-50 hover:border-emerald-400"
                      )}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>YES</span>
                    </button>
                    <button
                      type="button"
                      disabled={votingMeal === "dinner"}
                      onClick={() => handleVoteMeal("dinner", "no")}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-bold active:scale-95 transition border",
                        isDinnerNo
                          ? "bg-slate-800 text-white border-slate-800 shadow-sm"
                          : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                      )}
                    >
                      NO
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Monthly Consumption Overview */}
          <section className="bg-white rounded-2xl p-4 sm:p-5 border border-orange-100/90 shadow-[0_2px_12px_-2px_rgba(28,25,23,0.06)]">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  {currentMonthTitle} Consumption
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-400">
                  Total verified meals received this month
                </p>
              </div>
              <Link
                href={`/customer/calendar?customer=${customerId}`}
                className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-0.5"
              >
                <span>Calendar</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:gap-3">
              <div className="bg-slate-50 rounded-xl p-2.5 sm:p-3 text-center border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight block">
                  Lunch
                </span>
                <span className="text-lg sm:text-2xl font-black text-slate-800 leading-tight block mt-0.5">
                  {calendarSummary?.lunchDelivered || 0}
                </span>
                <span className="text-[10px] text-emerald-600 font-semibold">Delivered</span>
              </div>

              <div className="bg-slate-50 rounded-xl p-2.5 sm:p-3 text-center border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight block">
                  Dinner
                </span>
                <span className="text-lg sm:text-2xl font-black text-slate-800 leading-tight block mt-0.5">
                  {calendarSummary?.dinnerDelivered || 0}
                </span>
                <span className="text-[10px] text-emerald-600 font-semibold">Delivered</span>
              </div>

              <div className="bg-slate-50 rounded-xl p-2.5 sm:p-3 text-center border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight block">
                  Guest
                </span>
                <span className="text-lg sm:text-2xl font-black text-blue-600 leading-tight block mt-0.5">
                  {calendarSummary?.extraCount || 0}
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Extra meals</span>
              </div>

              <div className="bg-slate-50 rounded-xl p-2.5 sm:p-3 text-center border border-slate-100">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight block">
                  Skipped
                </span>
                <span className="text-lg sm:text-2xl font-black text-slate-500 leading-tight block mt-0.5">
                  {calendarSummary?.cancelledCount || 0}
                </span>
                <span className="text-[10px] text-slate-400 font-medium">₹0 charged</span>
              </div>
            </div>

            <div className="mt-3.5 bg-emerald-50/80 border border-emerald-200 rounded-xl p-3 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="text-emerald-900 font-medium text-[11px] sm:text-xs">
                  Total Billable Meals this month: <strong>{calendarSummary?.totalMeals || 0}</strong>
                </span>
              </div>
              <span className="font-extrabold text-emerald-800 font-mono">
                {formatCurrency(calendarSummary?.totalBillable || 0)}
              </span>
            </div>
          </section>
        </div>

        {/* RIGHT SIDEBAR COLUMN (5 cols on Desktop; Billing shown here on lg+, Support shown on all sizes) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Desktop Billing Card (visible lg+) */}
          <div className="hidden lg:block">
            <BillingCard
              customerId={customerId}
              customer={customer}
              activeInvoice={activeInvoice}
              totalOutstanding={totalOutstanding}
              onPaymentSuccess={() => {
                showToast("Payment verified & marked Paid!");
                fetchCustomerData(true, true);
              }}
              onPaymentError={(msg) => showToast(msg)}
            />
          </div>

          {/* 5. Kitchen Help & Support Hub */}
          <section
            id="support"
            className="bg-gradient-to-br from-amber-50 to-orange-50/80 rounded-2xl p-4 sm:p-5 border border-orange-200/80 shadow-[0_2px_12px_-2px_rgba(28,25,23,0.06)]"
          >
            <div className="flex items-center justify-between mb-3.5 gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#181C24] text-[#E5A93C] flex items-center justify-center shadow-sm shrink-0">
                  <Headset className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">
                    Kitchen Help &amp; Support
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Rakhi&apos;s Care Desk (8 AM - 10 PM)
                  </p>
                </div>
              </div>

              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100/90 border border-emerald-300 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                ● Kitchen Online
              </span>
            </div>

            {/* 2x2 Support Action Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              {/* WhatsApp Direct Chat */}
              <a
                href={`https://wa.me/917875732006?text=${encodeURIComponent(directChatText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-white hover:bg-emerald-50 border border-emerald-200 rounded-xl p-3 flex items-center gap-2.5 shadow-sm active:scale-95 transition text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 leading-snug">WhatsApp</p>
                  <p className="text-[10px] text-slate-500 truncate">Direct Kitchen chat</p>
                </div>
              </a>

              {/* Helpline Call */}
              <a
                href="tel:+917875732006"
                className="bg-white hover:bg-blue-50 border border-blue-200 rounded-xl p-3 flex items-center gap-2.5 shadow-sm active:scale-95 transition text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                  <Phone className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 leading-snug">Helpline Call</p>
                  <p className="text-[10px] text-slate-500 truncate">Quick assistance</p>
                </div>
              </a>

              {/* Report Late / Missing */}
              <button
                type="button"
                onClick={() => setIssueModalOpen(true)}
                className="bg-white hover:bg-rose-50 border border-rose-200 rounded-xl p-3 flex items-center gap-2.5 shadow-sm active:scale-95 transition text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-rose-500 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 leading-snug">Report Late/Miss</p>
                  <p className="text-[10px] text-slate-500 truncate">Fast escalation</p>
                </div>
              </button>

              {/* Pause / Modify */}
              <button
                type="button"
                onClick={() => setPauseModalOpen(true)}
                className="bg-white hover:bg-amber-50 border border-amber-200 rounded-xl p-3 flex items-center gap-2.5 shadow-sm active:scale-95 transition text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                  <Pause className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 leading-snug">Pause / Modify</p>
                  <p className="text-[10px] text-slate-500 truncate">Diet &amp; dates pause</p>
                </div>
              </button>
            </div>

            <div className="mt-3 pt-2.5 border-t border-orange-200/60 flex items-center justify-between text-[11px] text-amber-900">
              <span className="flex items-center gap-1.5 font-medium">
                <HelpCircle className="w-3.5 h-3.5 text-amber-700" />
                <span>Have questions about cutoff timing?</span>
              </span>
              <button
                type="button"
                onClick={() => setFaqModalOpen(true)}
                className="font-bold text-amber-700 hover:underline shrink-0"
              >
                View FAQs
              </button>
            </div>
          </section>

          {/* Desktop Quick Navigation Shortcuts */}
          <div className="hidden lg:grid grid-cols-2 gap-3">
            <Link
              href={`/customer/history?customer=${customerId}`}
              className="bg-white hover:bg-orange-50/40 border border-orange-100 rounded-2xl p-4 shadow-2xs flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">Meal History</div>
                  <div className="text-[10px] text-slate-500">Past delivery log</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </Link>

            <Link
              href={`/customer/bills?customer=${customerId}`}
              className="bg-white hover:bg-orange-50/40 border border-orange-100 rounded-2xl p-4 shadow-2xs flex items-center justify-between transition-colors"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                  <Receipt className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900">All Invoices</div>
                  <div className="text-[10px] text-slate-500">Download PDF bills</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </Link>
          </div>
        </div>
      </div>

      {/* REPORT LATE / MISSING MODAL */}
      {issueModalOpen && (
        <div
          onClick={() => setIssueModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-rose-500 text-white flex items-center justify-center">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Report Late / Missing Tiffin</h3>
                  <p className="text-[11px] text-slate-500">Instant WhatsApp escalation to Rakhi&apos;s Kitchen</p>
                </div>
              </div>
              <button onClick={() => setIssueModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendIssueReport} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Which Meal?</label>
                <div className="grid grid-cols-2 gap-2">
                  {(["Lunch", "Dinner"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setIssueMeal(m)}
                      className={cn(
                        "py-2 rounded-xl border font-bold",
                        issueMeal === m
                          ? "border-[#ea580c] bg-orange-50 text-[#c2410c]"
                          : "border-slate-200 text-slate-600"
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Issue Type</label>
                <select
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
                >
                  <option value="Delivery delayed / late">Delivery delayed / late</option>
                  <option value="Tiffin not received">Tiffin not received</option>
                  <option value="Missing item (Roti / Sabzi / Dal)">Missing item (Roti / Sabzi / Dal)</option>
                  <option value="Wrong meal delivered">Wrong meal delivered</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Additional Details (Optional)</label>
                <textarea
                  rows={2}
                  value={issueNotes}
                  onChange={(e) => setIssueNotes(e.target.value)}
                  placeholder="Add any quick note for the kitchen team..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Escalation on WhatsApp</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PAUSE / MODIFY MODAL */}
      {pauseModalOpen && (
        <div
          onClick={() => setPauseModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                  <Pause className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Pause / Modify Tiffin</h3>
                  <p className="text-[11px] text-slate-500">Schedule a pause or diet change via WhatsApp</p>
                </div>
              </div>
              <button onClick={() => setPauseModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendPauseRequest} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">From Date</label>
                  <input
                    type="date"
                    value={pauseFrom}
                    onChange={(e) => setPauseFrom(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">To Date</label>
                  <input
                    type="date"
                    value={pauseTo}
                    onChange={(e) => setPauseTo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Modification / Note</label>
                <input
                  type="text"
                  value={pauseReason}
                  onChange={(e) => setPauseReason(e.target.value)}
                  placeholder="e.g. Out of town / Less spicy / Extra roti"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#ea580c] hover:bg-[#c2410c] text-white font-bold flex items-center justify-center gap-2 shadow-sm"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Request on WhatsApp</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* FAQS MODAL */}
      {faqModalOpen && (
        <div
          onClick={() => setFaqModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                  <HelpCircle className="w-4 h-4" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm">Kitchen Timings &amp; FAQs</h3>
              </div>
              <button onClick={() => setFaqModalOpen(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-orange-100">
                <div className="font-bold text-slate-900 mb-0.5">What are the daily cutoff timings?</div>
                <p>Lunch votes/changes should be submitted before <strong>10:00 AM</strong>. Dinner votes before <strong>4:30 PM</strong>.</p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-orange-100">
                <div className="font-bold text-slate-900 mb-0.5">Am I billed if I mark NO?</div>
                <p>No! Days marked <strong>NO</strong> or <strong>Cancelled</strong> in advance are ₹0 charged on your monthly bill.</p>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F5] border border-orange-100">
                <div className="font-bold text-slate-900 mb-0.5">How do I pay my bill?</div>
                <p>You can pay via UPI/GPay/PhonePe to <strong>7875732006 (Rakhi)</strong> or cash, and view receipts under the Bills tab.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setFaqModalOpen(false)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* PAY NOW MODAL (Preserved cleanly when IS_PAY_NOW_ENABLED is active) */}
      {payModalOpen && activeInvoice && (
        <div
          onClick={() => setPayModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#ea580c] text-white flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">Secure Online Payment</h3>
                  <p className="text-[11px] text-slate-400">Thuso Instant Payment Gateway</p>
                </div>
              </div>
              <button onClick={() => setPayModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            {paymentSuccess ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto animate-bounce" />
                <h4 className="font-extrabold text-slate-900 text-lg">Payment Verified &amp; Successful!</h4>
                <p className="text-xs text-slate-500">
                  Receipt generated automatically. Your outstanding balance has been updated.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 flex justify-between items-center">
                  <div>
                    <div className="text-slate-400 text-[11px]">Paying Invoice</div>
                    <div className="font-bold text-slate-800 text-sm">{activeInvoice.invoice_number}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-400 text-[11px]">Total Due</div>
                    <div className="font-extrabold text-emerald-700 text-base">
                      {formatCurrency(activeInvoice.balance_due)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPayMethod("upi")}
                    className={cn(
                      "p-3 rounded-xl border text-left font-semibold transition-all flex items-center gap-2",
                      payMethod === "upi"
                        ? "border-[#ea580c] bg-orange-50 text-[#c2410c]"
                        : "border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <Utensils className="w-4 h-4 text-[#ea580c]" />
                    <span>Instant UPI / QR</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPayMethod("card")}
                    className={cn(
                      "p-3 rounded-xl border text-left font-semibold transition-all flex items-center gap-2",
                      payMethod === "card"
                        ? "border-[#ea580c] bg-orange-50 text-[#c2410c]"
                        : "border-slate-200 hover:bg-slate-50"
                    )}
                  >
                    <CreditCard className="w-4 h-4 text-[#ea580c]" />
                    <span>Debit/Credit Card</span>
                  </button>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPayModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handlePayNow}
                    disabled={processingPay}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#ea580c] to-amber-500 text-white font-bold text-center shadow-md transition-all disabled:opacity-50"
                  >
                    {processingPay ? "Processing..." : `Confirm Pay ${formatCurrency(activeInvoice.balance_due)}`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function BillingCard({
  customerId,
  customer,
  activeInvoice,
  totalOutstanding,
  onPaymentSuccess,
  onPaymentError,
}: {
  customerId: string;
  customer: Customer | null;
  activeInvoice?: Invoice;
  totalOutstanding: number;
  onPaymentSuccess: () => void;
  onPaymentError: (msg: string) => void;
}) {
  const hasDues = activeInvoice && activeInvoice.balance_due > 0;

  return (
    <section className="bg-white rounded-2xl p-4 sm:p-5 border border-orange-100 shadow-[0_2px_12px_-2px_rgba(28,25,23,0.06)] relative overflow-hidden">
      {/* Top Title & Status Badge */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
            <Receipt className="w-3.5 h-3.5" />
          </div>
          <h2 className="text-sm font-bold text-stone-900">Current Bill &amp; Dues</h2>
        </div>

        {hasDues ? (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
            {activeInvoice.invoice_number}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" />
            <span>All Cleared</span>
          </span>
        )}
      </div>

      {/* Bill Amount & Cycle Details */}
      {activeInvoice ? (
        <div className="mt-3.5 flex items-baseline justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {hasDues ? "Current Payable" : "Latest Bill"}
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {formatCurrency(hasDues ? totalOutstanding : activeInvoice.total_amount)}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                / {activeInvoice.billing_month}
              </span>
            </div>
          </div>

          <div className="text-right">
            {hasDues ? (
              <span className="text-[10px] text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
                Due by {formatDate(activeInvoice.due_date)}
              </span>
            ) : (
              <span className="text-[10px] text-emerald-800 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 inline-block">
                Paid in Full
              </span>
            )}
            <p className="text-[11px] text-slate-400 mt-1">
              Total: {formatCurrency(activeInvoice.total_amount)} • Paid: {formatCurrency(activeInvoice.paid_amount)}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-4 py-2 text-xs text-emerald-700 font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>No pending invoices! Your account is up to date.</span>
        </div>
      )}

      {/* Pay Now CTA (Gated by IS_PAY_NOW_ENABLED toggle) */}
      <div className="mt-4">
        {IS_PAY_NOW_ENABLED && hasDues && activeInvoice ? (
          <RazorpayCheckoutButton
            amount={activeInvoice.balance_due}
            invoiceId={activeInvoice.id}
            invoiceNumber={activeInvoice.invoice_number}
            customerId={customerId}
            customerName={customer?.name}
            customerPhone={customer?.phone}
            customerEmail={customer?.email}
            buttonText={`Pay Now • ${formatCurrency(activeInvoice.balance_due)}`}
            className="w-full bg-gradient-to-r from-[#181C24] to-stone-800 hover:from-black hover:to-black text-white font-bold py-3 px-4 rounded-xl shadow-md text-sm border border-amber-500/30"
            onSuccess={onPaymentSuccess}
            onError={onPaymentError}
          />
        ) : (
          <Link
            href={`/customer/bills?customer=${customerId}`}
            className="w-full bg-gradient-to-r from-[#261E1A] to-[#181C24] hover:from-black hover:to-black text-white font-bold py-2.5 px-4 rounded-xl shadow-sm flex items-center justify-between text-xs sm:text-sm transition-all"
          >
            <span className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-amber-400" />
              <span>View &amp; Download Bills</span>
            </span>
            <span className="text-xs font-semibold text-amber-300 flex items-center gap-1">
              PDFs →
            </span>
          </Link>
        )}
      </div>

      {/* Secondary Links */}
      <div className="mt-3.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-medium px-1">
        <Link
          href={`/customer/bills?customer=${customerId}`}
          className="hover:text-[#c2410c] transition flex items-center gap-1"
        >
          <FileText className="w-3.5 h-3.5 text-slate-400" />
          <span>Detailed Invoice</span>
        </Link>
        <span className="text-slate-300">•</span>
        <Link
          href={`/customer/payments?customer=${customerId}`}
          className="hover:text-[#c2410c] transition flex items-center gap-1"
        >
          <History className="w-3.5 h-3.5 text-slate-400" />
          <span>Payment History &amp; Receipts</span>
        </Link>
      </div>
    </section>
  );
}
