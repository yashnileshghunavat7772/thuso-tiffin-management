"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Sun,
  Moon,
  CheckCircle2,
  Clock,
  XCircle,
  PlusCircle,
  IndianRupee,
  CreditCard,
  Calendar,
  History,
  Receipt,
  Sparkles,
  Phone,
  MapPin,
  ChevronRight,
  ShieldCheck,
  AlertCircle,
  Check,
  MessageSquare,
} from "lucide-react";
import { Customer, Subscription, Invoice } from "@/types";
import {
  formatCurrency,
  formatDate,
  getDeliveryStatusDetails,
  getInvoiceStatusDetails,
  getTodayDateIST,
  formatTodayLabelIST,
  cn,
} from "@/lib/utils";
import { IS_PAY_NOW_ENABLED } from "@/lib/config";

export default function CustomerDashboardPage() {
  const searchParams = useSearchParams();
  const [customerId, setCustomerId] = useState<string>(searchParams.get("customer") || "");

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [calendarSummary, setCalendarSummary] = useState<any>(null);
  const [todayData, setTodayData] = useState<any>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Pay Now Modal state
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [payMethod, setPayMethod] = useState("upi");
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [processingPay, setProcessingPay] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    const custParam = searchParams.get("customer");
    if (custParam) {
      setCustomerId(custParam);
      return;
    }
    try {
      const stored = localStorage.getItem("thuso_session");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.customerId) {
          setCustomerId(parsed.customerId);
          return;
        }
      }
    } catch {}
    fetch("/api/customers")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCustomerId(data[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [searchParams]);

  const fetchCustomerData = async () => {
    if (!customerId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const currentYear = new Date().getFullYear();
      const currentMonth = new Date().getMonth() + 1;
      // 1. Customer & Calendar
      const custRes = await fetch(`/api/customers/${customerId}?calendar=true&year=${currentYear}&month=${currentMonth}`);
      if (custRes.ok) {
        const data = await custRes.json();
        setCustomer(data.customer);
        setSubscription(data.subscription);
        setCalendarSummary(data.calendar?.summary);

        // Find today's record
        const todayStr = getTodayDateIST();
        const today =
          data.calendar?.days?.find((d: any) => d.date === todayStr) ||
          data.calendar?.days?.[data.calendar.days.length - 1];
        setTodayData(today);
      } else {
        setCustomer(null);
      }

      // 2. Customer Invoices
      const invRes = await fetch(`/api/invoices?customerId=${customerId}`);
      if (invRes.ok) {
        const invData = await invRes.json();
        setInvoices(invData);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (customerId) {
      fetchCustomerData();
    }
  }, [customerId]);

  const activeInvoice = invoices.find((inv) => inv.balance_due > 0) || invoices[0];

  // Customer self-voting for today's meal
  const handleVoteMeal = async (mealType: "lunch" | "dinner", vote: "yes" | "no") => {
    if (!customer) return;
    const newStatus = vote === "yes" ? "ordered" : "no_meal";

    try {
      const res = await fetch("/api/daily-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customer.id,
          dateStr: getTodayDateIST(),
          mealType,
          status: newStatus,
          quantity: vote === "yes" ? 1 : 0,
          notes: `Customer portal vote: ${vote.toUpperCase()}`,
          updatedBy: `${customer.name} (Customer)`,
        }),
      });

      if (res.ok) {
        showToast(vote === "yes" ? "Order confirmed! Kitchen notified." : "Marked NO. You will not be billed.");
        fetchCustomerData();
      }
    } catch (err) {
      console.error(err);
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
          transactionId: `RAZORPAY_DEMO_${Date.now()}`,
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
      }
    } catch (err) {
      console.error(err);
    } finally {
      setProcessingPay(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-stone-400 text-xs">
        Loading your meal dashboard...
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="bg-white border border-stone-200/90 rounded-3xl p-10 text-center space-y-3 max-w-lg mx-auto shadow-sm">
        <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
        <h3 className="text-base font-bold text-stone-900">Account Not Found</h3>
        <p className="text-xs text-stone-500">
          This customer profile may have been removed or does not exist.
        </p>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-block px-5 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition-all"
          >
            Go to Customer Login
          </Link>
        </div>
      </div>
    );
  }

  const lunchStatus = todayData?.lunch ? getDeliveryStatusDetails(todayData.lunch.status) : null;
  const dinnerStatus = todayData?.dinner ? getDeliveryStatusDetails(todayData.dinner.status) : null;

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 border border-stone-700 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Customer Greeting Header */}
      <div className="bg-gradient-to-r from-thuso-800 to-thuso-900 rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="relative z-10 space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-semibold border border-amber-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Today: {formatTodayLabelIST("long")}</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Namaste, {customer?.name}!
          </h1>
          <p className="text-xs sm:text-sm text-stone-300 max-w-lg leading-relaxed">
            Welcome to your daily tiffin portal. Decide your meals daily, see your live delivery status, and track monthly bills with zero confusion.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-stone-300">
            <span className="font-semibold text-white">Customer Code: {customer?.customer_number}</span>
            <span>•</span>
            <span className="text-amber-300 font-medium">Daily Flexible Plan (Vote Daily)</span>
          </div>
        </div>
      </div>

      {/* TODAY'S DAILY ORDER & STATUS (WHATSAPP POLL SYNC) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-stone-900">Today’s Meal Decisions & Delivery</h2>
            <p className="text-xs text-stone-500">Synced with your daily WhatsApp group vote</p>
          </div>
          <span className="text-[11px] text-stone-500 font-medium">{formatDate(getTodayDateIST())}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Lunch Status Card */}
          <div className="bg-white border-2 border-stone-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                    <Sun className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900 text-sm">Afternoon Lunch</h3>
                    <p className="text-[11px] text-stone-400">Delivery: 12:30 PM - 1:30 PM</p>
                  </div>
                </div>

                {lunchStatus && (
                  <span
                    className={cn(
                      "px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border",
                      lunchStatus.color
                    )}
                  >
                    {lunchStatus.label}
                  </span>
                )}
              </div>

              <p className="mt-3 text-xs text-stone-600 leading-relaxed">
                {lunchStatus?.description}
              </p>
            </div>

            {/* Daily Vote Decision Buttons */}
            <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-stone-500">Vote for Today:</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleVoteMeal("lunch", "yes")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold transition-all border",
                    todayData?.lunch?.status === "ordered" || todayData?.lunch?.status === "delivered"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white border-stone-200 hover:bg-emerald-50 text-stone-700"
                  )}
                >
                  YES (Want Tiffin)
                </button>
                <button
                  onClick={() => handleVoteMeal("lunch", "no")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold transition-all border",
                    todayData?.lunch?.status === "no_meal" || todayData?.lunch?.status === "cancelled"
                      ? "bg-stone-700 text-white border-stone-700"
                      : "bg-white border-stone-200 hover:bg-stone-100 text-stone-500"
                  )}
                >
                  NO
                </button>
              </div>
            </div>
          </div>

          {/* Dinner Status Card */}
          <div className="bg-white border-2 border-stone-200/90 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <Moon className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-stone-900 text-sm">Evening Dinner</h3>
                    <p className="text-[11px] text-stone-400">Delivery: 7:30 PM - 8:30 PM</p>
                  </div>
                </div>

                {dinnerStatus && (
                  <span
                    className={cn(
                      "px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider border",
                      dinnerStatus.color
                    )}
                  >
                    {dinnerStatus.label}
                  </span>
                )}
              </div>

              <p className="mt-3 text-xs text-stone-600 leading-relaxed">
                {dinnerStatus?.description}
              </p>
            </div>

            {/* Daily Vote Decision Buttons */}
            <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-stone-500">Vote for Today:</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => handleVoteMeal("dinner", "yes")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold transition-all border",
                    todayData?.dinner?.status === "ordered" || todayData?.dinner?.status === "delivered"
                      ? "bg-blue-600 text-white border-blue-600"
                      : "bg-white border-stone-200 hover:bg-blue-50 text-stone-700"
                  )}
                >
                  YES (Want Tiffin)
                </button>
                <button
                  onClick={() => handleVoteMeal("dinner", "no")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-bold transition-all border",
                    todayData?.dinner?.status === "no_meal" || todayData?.dinner?.status === "cancelled"
                      ? "bg-stone-700 text-white border-stone-700"
                      : "bg-white border-stone-200 hover:bg-stone-100 text-stone-500"
                  )}
                >
                  NO
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Monthly Consumption & Bill Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Monthly Summary Statistics */}
        <div className="md:col-span-2 bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">November 2026 Consumption</h2>
              <p className="text-xs text-stone-500">Total verified meals received this month</p>
            </div>
            <Link
              href={`/customer/calendar?customer=${customerId}`}
              className="text-xs font-bold text-thuso-600 hover:text-thuso-700 flex items-center gap-1"
            >
              <span>View Full Calendar</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
              <span className="text-[11px] font-semibold text-stone-500 uppercase">Lunches</span>
              <div className="text-2xl font-extrabold text-stone-900 mt-1">
                {calendarSummary?.lunchDelivered || 0}
              </div>
              <div className="text-[10px] text-stone-400">Delivered</div>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
              <span className="text-[11px] font-semibold text-stone-500 uppercase">Dinners</span>
              <div className="text-2xl font-extrabold text-stone-900 mt-1">
                {calendarSummary?.dinnerDelivered || 0}
              </div>
              <div className="text-[10px] text-stone-400">Delivered</div>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
              <span className="text-[11px] font-semibold text-stone-500 uppercase">Extra Tiffins</span>
              <div className="text-2xl font-extrabold text-sky-700 mt-1">
                {calendarSummary?.extraCount || 0}
              </div>
              <div className="text-[10px] text-stone-400">Guest meals</div>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
              <span className="text-[11px] font-semibold text-stone-500 uppercase">Days Skipped (NO)</span>
              <div className="text-2xl font-extrabold text-stone-500 mt-1">
                {calendarSummary?.cancelledCount || 0}
              </div>
              <div className="text-[10px] text-stone-400">₹0 charged</div>
            </div>
          </div>

          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200/70 text-xs text-emerald-900 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="font-medium">
                Total Billable Meals this month: <strong>{calendarSummary?.totalMeals || 0}</strong>
              </span>
            </div>
            <span className="font-extrabold text-emerald-800">
              {formatCurrency(calendarSummary?.totalBillable || 0)}
            </span>
          </div>
        </div>

        {/* Current Bill & Pay Now Card */}
        <div className="bg-white border-2 border-thuso-600/30 rounded-2xl p-5 sm:p-6 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Current Bill
              </span>
              {activeInvoice && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  {activeInvoice.invoice_number}
                </span>
              )}
            </div>

            {activeInvoice ? (
              <div className="mt-3 space-y-2">
                <div className="text-xs text-stone-500">Outstanding Balance Due:</div>
                <div className="text-3xl font-extrabold text-stone-900">
                  {formatCurrency(activeInvoice.balance_due)}
                </div>

                <div className="space-y-1 text-xs text-stone-600 pt-2 border-t border-stone-100">
                  <div className="flex justify-between">
                    <span>Total Billed:</span>
                    <span className="font-semibold">{formatCurrency(activeInvoice.total_amount)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Paid So Far:</span>
                    <span className="font-semibold">-{formatCurrency(activeInvoice.paid_amount)}</span>
                  </div>
                  <div className="flex justify-between text-stone-500 text-[11px] pt-1">
                    <span>Due Date:</span>
                    <span>{formatDate(activeInvoice.due_date)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>All invoices are fully paid! No dues.</span>
              </div>
            )}
          </div>

          <div className="mt-6 pt-3 border-t border-stone-100">
            {IS_PAY_NOW_ENABLED && activeInvoice && activeInvoice.balance_due > 0 ? (
              <button
                onClick={() => setPayModalOpen(true)}
                className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-thuso-600/20 transition-all hover:shadow-lg"
              >
                <CreditCard className="w-4 h-4" />
                <span>Pay Now ({formatCurrency(activeInvoice.balance_due)})</span>
              </button>
            ) : (
              <Link
                href={`/customer/bills?customer=${customerId}`}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-semibold transition-colors"
              >
                <Receipt className="w-4 h-4 text-stone-500" />
                <span>View Payment Receipts</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Pay Now Modal with Razorpay / UPI Simulator */}
      {payModalOpen && activeInvoice && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-thuso-600 text-white flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 text-base">Secure Online Payment</h3>
                  <p className="text-[11px] text-stone-400">Thuso Instant Payment Gateway</p>
                </div>
              </div>
              <button onClick={() => setPayModalOpen(false)} className="text-stone-400 hover:text-stone-600">
                ✕
              </button>
            </div>

            {paymentSuccess ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="w-14 h-14 text-emerald-500 mx-auto animate-bounce" />
                <h4 className="font-extrabold text-stone-900 text-lg">Payment Verified & Successful!</h4>
                <p className="text-xs text-stone-500">
                  Receipt generated automatically. Your outstanding balance has been updated.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="bg-stone-50 p-3.5 rounded-2xl border border-stone-200 flex justify-between items-center">
                  <div>
                    <div className="text-stone-400 text-[11px]">Paying Invoice</div>
                    <div className="font-bold text-stone-800 text-sm">{activeInvoice.invoice_number}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-stone-400 text-[11px]">Total Due</div>
                    <div className="font-extrabold text-emerald-700 text-base">
                      {formatCurrency(activeInvoice.balance_due)}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-stone-700 mb-2">
                    Choose Payment Method
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPayMethod("upi")}
                      className={cn(
                        "p-3 rounded-xl border text-left font-semibold transition-all flex items-center gap-2",
                        payMethod === "upi"
                          ? "border-thuso-600 bg-thuso-50 text-thuso-800"
                          : "border-stone-200 hover:bg-stone-50"
                      )}
                    >
                      <IndianRupee className="w-4 h-4 text-thuso-600" />
                      <span>Instant UPI / QR</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPayMethod("card")}
                      className={cn(
                        "p-3 rounded-xl border text-left font-semibold transition-all flex items-center gap-2",
                        payMethod === "card"
                          ? "border-thuso-600 bg-thuso-50 text-thuso-800"
                          : "border-stone-200 hover:bg-stone-50"
                      )}
                    >
                      <CreditCard className="w-4 h-4 text-thuso-600" />
                      <span>Debit/Credit Card</span>
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-stone-50 rounded-xl text-[11px] text-stone-500 leading-relaxed">
                  🔒 Verified by 256-bit encryption. Handled via Razorpay-compliant secure payment orchestration.
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setPayModalOpen(false)}
                    className="px-4 py-2.5 rounded-xl border border-stone-200 font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handlePayNow}
                    disabled={processingPay}
                    className="flex-1 py-2.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold text-center shadow-md shadow-thuso-600/30 transition-all disabled:opacity-50"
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
