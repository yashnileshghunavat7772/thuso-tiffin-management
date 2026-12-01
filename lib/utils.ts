import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { DeliveryStatus, InvoiceStatus, PaymentStatus } from "@/types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(amount);
}

export function formatDate(dateString: string | Date): string {
  if (!dateString) return "";
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return dateString.toString();
  
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function formatDateTime(dateString: string | Date): string {
  if (!dateString) return "";
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  if (isNaN(date.getTime())) return dateString.toString();

  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function getTodayDateIST(): string {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  return formatter.format(now); // returns "YYYY-MM-DD"
}

export function formatShortDateIST(dateStr: string): string {
  if (!dateStr) return "";
  const date = new Date(`${dateStr}T00:00:00+05:30`);
  if (isNaN(date.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function formatTodayLabelIST(weekdayStyle: "short" | "long" = "short"): string {
  const todayStr = getTodayDateIST();
  const date = new Date(`${todayStr}T00:00:00+05:30`);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: weekdayStyle,
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

export function getDeliveryStatusDetails(status: DeliveryStatus) {
  switch (status) {
    case "delivered":
      return {
        label: "Delivered",
        shortLabel: "Delivered",
        color: "bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20",
        badge: "bg-emerald-500",
        pill: "text-emerald-700 bg-emerald-100",
        dot: "#10B981",
        description: "Meal successfully cooked & delivered",
        billable: true,
      };
    case "ordered":
      return {
        label: "Order Placed (Yes)",
        shortLabel: "Yes",
        color: "bg-emerald-50 text-emerald-700 border-emerald-300 ring-emerald-500/20 font-bold",
        badge: "bg-emerald-600",
        pill: "text-emerald-800 bg-emerald-100",
        dot: "#059669",
        description: "Customer voted YES in daily poll",
        billable: true,
      };
    case "no_meal":
      return {
        label: "No Tiffin (Opted Out)",
        shortLabel: "No",
        color: "bg-stone-100 text-stone-500 border-stone-200",
        badge: "bg-stone-400",
        pill: "text-stone-500 bg-stone-100",
        dot: "#94A3B8",
        description: "Customer voted NO / not taking meal today",
        billable: false,
      };
    case "pending":
      return {
        label: "Pending Vote",
        shortLabel: "Pending",
        color: "bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20",
        badge: "bg-amber-500",
        pill: "text-amber-700 bg-amber-100",
        dot: "#F59E0B",
        description: "Awaiting WhatsApp vote or confirmation",
        billable: false,
      };
    case "cancelled":
      return {
        label: "Cancelled",
        shortLabel: "Cancelled",
        color: "bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20",
        badge: "bg-rose-500",
        pill: "text-rose-700 bg-rose-100",
        dot: "#EF4444",
        description: "Cancelled in advance by customer",
        billable: false,
      };
    case "extra":
      return {
        label: "Extra Tiffin",
        shortLabel: "Extra",
        color: "bg-sky-50 text-sky-700 border-sky-200 ring-sky-500/20",
        badge: "bg-sky-500",
        pill: "text-sky-700 bg-sky-100",
        dot: "#0284C7",
        description: "Additional meal ordered",
        billable: true,
      };
    case "not_taken":
      return {
        label: "Not Taken",
        shortLabel: "Not Taken",
        color: "bg-slate-100 text-slate-700 border-slate-300 ring-slate-500/20",
        badge: "bg-slate-500",
        pill: "text-slate-700 bg-slate-200",
        dot: "#64748B",
        description: "Customer unavailable or refused meal",
        billable: false,
      };
    case "scheduled":
    default:
      return {
        label: "Scheduled",
        shortLabel: "Scheduled",
        color: "bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/20",
        badge: "bg-blue-500",
        pill: "text-blue-700 bg-blue-100",
        dot: "#3B82F6",
        description: "Default regular customer",
        billable: false,
      };
  }
}

export function getInvoiceStatusDetails(status: InvoiceStatus) {
  switch (status) {
    case "paid":
      return { label: "Paid", color: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "partially_paid":
      return { label: "Partially Paid", color: "bg-blue-50 text-blue-700 border-blue-200" };
    case "overdue":
      return { label: "Overdue", color: "bg-rose-50 text-rose-700 border-rose-200" };
    case "cancelled":
      return { label: "Cancelled", color: "bg-slate-100 text-slate-600 border-slate-200" };
    case "draft":
      return { label: "Draft", color: "bg-zinc-100 text-zinc-700 border-zinc-200" };
    case "issued":
    default:
      return { label: "Issued", color: "bg-amber-50 text-amber-700 border-amber-200" };
  }
}

export function getPaymentMethodLabel(method: string): string {
  switch (method) {
    case "upi":
      return "UPI (GPay / PhonePe / Paytm)";
    case "cash":
      return "Cash";
    case "bank_transfer":
      return "Net Banking / NEFT";
    case "razorpay":
      return "Razorpay Online";
    case "card":
      return "Credit/Debit Card";
    default:
      return "Other";
  }
}
