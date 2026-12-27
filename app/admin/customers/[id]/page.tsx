"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Receipt,
  CreditCard,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  Clock,
  AlertCircle,
  Edit,
  ExternalLink,
  Trash2,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  ShieldAlert,
  ShieldCheck,
  Save,
  Utensils,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  ChefHat,
  Edit3,
  Users,
  Loader2,
  Building2,
} from "lucide-react";
import { Customer, CustomerType, BillingCycleType, Subscription, Invoice } from "@/types";
import { formatDate, formatCurrency, getTodayDateIST, getInvoiceStatusDetails, cn } from "@/lib/utils";
import {
  BILLING_CYCLE_OPTIONS,
  PAYMENT_TERMS_OPTIONS,
  formatBillingCycleBadge,
  formatOrdinal,
} from "@/lib/billingCycle";
import EditInvoiceModal from "@/components/EditInvoiceModal";
import CorporateMenuSection from "@/components/CorporateMenuSection";
import { formatCorporateMealsCovered } from "@/lib/menuMeta";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { CardsListSkeleton } from "@/components/ui/Skeleton";

export default function CustomerProfilePage() {
  const { toast } = useFeedback();
  const params = useParams();
  const router = useRouter();
  const customerId = params.id as string;

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [activeTab, setActiveTab] = useState<"overview" | "menu" | "tiffins" | "billing" | "security">("overview");

  // Admin Change Password state
  const [newPassword, setNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Delete Customer state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Edit Subscription Plan & Rates state
  const [editingPlan, setEditingPlan] = useState(false);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState({
    customer_type: "individual" as CustomerType,
    contact_person: "",
    default_breakfast_qty: 0,
    default_lunch_qty: 1,
    default_refreshment_qty: 0,
    default_dinner_qty: 1,
    billing_cycle: "monthly" as BillingCycleType,
    billing_cycle_day: 1,
    payment_terms_days: "",
    plan_name: "Standard Meal Plan",
    meals: "both" as "lunch" | "dinner" | "both",
    schedule: "daily" as "daily" | "weekdays" | "custom",
    billing_type: "per_tiffin" as "fixed_monthly" | "per_tiffin" | "hybrid",
    monthly_rate: 0,
    lunch_rate: 60,
    dinner_rate: 60,
    extra_meal_rate: 70,
    status: "active" as "active" | "paused" | "inactive" | "completed",
  });

  // Monthly Tiffin Summary state
  const [selectedMonth, setSelectedMonth] = useState<string>(() => getTodayDateIST().slice(0, 7));
  const [calendarData, setCalendarData] = useState<any>(null);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  const [breakdownFilter, setBreakdownFilter] = useState<
    "all_taken" | "lunch" | "dinner" | "extra" | "skipped" | null
  >(null);

  // Lifetime Till-Date Tiffins, Catering Orders & Invoices state
  const [historySummary, setHistorySummary] = useState<any>(null);
  const [showAllTiffinDates, setShowAllTiffinDates] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [deletingInvoice, setDeletingInvoice] = useState<Invoice | null>(null);
  const [isDeletingInvoice, setIsDeletingInvoice] = useState(false);

  const toggleBreakdownFilter = (
    filter: "all_taken" | "lunch" | "dinner" | "extra" | "skipped"
  ) => {
    setBreakdownFilter((prev) => (prev === filter ? null : filter));
  };

  const syncPlanForm = (sub: Subscription | null, cust: Customer | null = customer) => {
    setPlanForm({
      customer_type: cust?.customer_type || "individual",
      contact_person: cust?.contact_person || "",
      default_breakfast_qty: Number(cust?.default_breakfast_qty ?? 0),
      default_lunch_qty: Number(cust?.default_lunch_qty ?? 1),
      default_refreshment_qty: Number(cust?.default_refreshment_qty ?? 0),
      default_dinner_qty: Number(cust?.default_dinner_qty ?? 1),
      billing_cycle: (cust?.billing_cycle || "monthly") as BillingCycleType,
      billing_cycle_day: Number(cust?.billing_cycle_day ?? 1),
      payment_terms_days: cust?.payment_terms_days ? String(cust.payment_terms_days) : "",
      plan_name: sub?.plan_name || "Standard Meal Plan",
      meals: sub?.meals || "both",
      schedule: sub?.schedule || "daily",
      billing_type: sub?.billing_type || "per_tiffin",
      monthly_rate: Number(sub?.monthly_rate ?? 0),
      lunch_rate: Number(sub?.lunch_rate ?? 60),
      dinner_rate: Number(sub?.dinner_rate ?? 60),
      extra_meal_rate: Number(sub?.extra_meal_rate ?? 70),
      status: sub?.status || "active",
    });
  };

  const fetchProfile = async (monthKey = selectedMonth) => {
    setLoading(true);
    try {
      const [y, m] = monthKey.split("-");
      const res = await fetch(`/api/customers/${customerId}?calendar=true&year=${y}&month=${parseInt(m, 10)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setCustomer(data.customer);
        setSubscription(data.subscription);
        setCalendarData(data.calendar);
        setHistorySummary(data.historySummary || null);
        syncPlanForm(data.subscription, data.customer);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleMonthChange = async (nextMonth: string) => {
    if (!nextMonth || !/^\d{4}-\d{2}$/.test(nextMonth)) return;
    setSelectedMonth(nextMonth);
    setLoadingCalendar(true);
    try {
      const [y, m] = nextMonth.split("-");
      const res = await fetch(`/api/customers/${customerId}?calendar=true&history=false&year=${y}&month=${parseInt(m, 10)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setCalendarData(data.calendar);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingCalendar(false);
    }
  };

  const shiftMonth = (delta: number) => {
    const [yStr, mStr] = selectedMonth.split("-");
    const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1 + delta, 1);
    const nextKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    handleMonthChange(nextKey);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPlan(true);
    try {
      const isCorpPlan = planForm.customer_type === "corporate";
      const {
        customer_type,
        contact_person,
        default_breakfast_qty,
        default_lunch_qty,
        default_refreshment_qty,
        default_dinner_qty,
        billing_cycle,
        billing_cycle_day,
        payment_terms_days,
        ...subscriptionFields
      } = planForm;

      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_type,
          contact_person: isCorpPlan ? contact_person.trim() : "",
          default_breakfast_qty: isCorpPlan
            ? Math.max(0, Math.round(default_breakfast_qty || 0))
            : 0,
          default_lunch_qty: isCorpPlan
            ? Math.max(0, Math.round(default_lunch_qty || 0))
            : 1,
          default_refreshment_qty: isCorpPlan
            ? Math.max(0, Math.round(default_refreshment_qty || 0))
            : 0,
          default_dinner_qty: isCorpPlan
            ? Math.max(0, Math.round(default_dinner_qty || 0))
            : 1,
          billing_cycle: isCorpPlan ? billing_cycle : undefined,
          billing_cycle_day:
            isCorpPlan && billing_cycle === "custom_day"
              ? Math.min(28, Math.max(1, Math.round(billing_cycle_day || 1)))
              : undefined,
          payment_terms_days:
            isCorpPlan && payment_terms_days
              ? parseInt(payment_terms_days, 10)
              : null,
          subscription: subscriptionFields,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const nextCustomer = data.customer || customer;
        const nextSub = data.subscription || subscription;
        if (data.customer) setCustomer(data.customer);
        if (data.subscription) setSubscription(data.subscription);
        syncPlanForm(nextSub, nextCustomer);
        setEditingPlan(false);
        toast(
          isCorpPlan
            ? "Company meal plan updated successfully!"
            : "Subscription plan & rates updated successfully!",
          "success"
        );
      } else {
        const err = await res.json();
        toast(err.error || "Failed to update subscription rates", "error");
      }
    } catch (err: any) {
      toast(err.message || "Error updating subscription rates", "error");
    } finally {
      setSavingPlan(false);
    }
  };

  useEffect(() => {
    if (customerId) fetchProfile();
    if (typeof window !== "undefined") {
      const qTab = new URLSearchParams(window.location.search).get("tab");
      if (
        qTab === "overview" ||
        qTab === "menu" ||
        qTab === "tiffins" ||
        qTab === "billing" ||
        qTab === "security"
      ) {
        setActiveTab(qTab);
      }
    }
  }, [customerId]);

  useEffect(() => {
    if (!deleteModalOpen && !deletingInvoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDeleteModalOpen(false);
        setDeletingInvoice(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleteModalOpen, deletingInvoice]);

  const toggleCustomerStatus = async () => {
    if (!customer) return;
    setUpdating(true);
    const newStatus = customer.status === "active" ? "paused" : "active";

    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        const updated = await res.json();
        setCustomer(updated);
        toast(`Customer subscription marked as ${newStatus.toUpperCase()}`, "success");
      } else {
        toast("Failed to update customer status", "error");
      }
    } catch (err) {
      console.error(err);
      toast("Error updating customer status", "error");
    } finally {
      setUpdating(false);
    }
  };

  const handleAdminChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!newPassword || newPassword.trim().length < 4) {
      setPasswordError("New password must be at least 4 characters long");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: newPassword.trim() }),
      });

      if (res.ok) {
        const updated = await res.json();
        setCustomer(updated);
        setPasswordSuccess(`Password updated! Customer can now log in using their phone and the new password.`);
        setNewPassword("");
        setTimeout(() => setPasswordSuccess(null), 4000);
      } else {
        const err = await res.json();
        setPasswordError(err.error || "Failed to update password");
      }
    } catch (err: any) {
      setPasswordError(err.message || "An error occurred");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteCustomer = async () => {
    setDeleting(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        toast("Customer deleted successfully", "success");
        router.refresh();
        router.push("/admin/customers");
      } else {
        const err = await res.json();
        toast(err.error || "Failed to delete customer", "error");
        setDeleting(false);
        setDeleteModalOpen(false);
      }
    } catch (err: any) {
      toast(err.message || "An error occurred while deleting customer", "error");
      setDeleting(false);
      setDeleteModalOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 rounded-lg bg-stone-200 animate-pulse" />
        <CardsListSkeleton count={3} />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-stone-500">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h2 className="text-base font-bold text-stone-900">Customer not found</h2>
        <Link
          href="/admin/customers"
          className="mt-4 inline-block text-xs font-semibold text-thuso-600 hover:underline"
        >
          ← Return to roster
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb */}
      <div>
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-thuso-600 transition-colors mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Customer Roster</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-stone-900">{customer.name}</h1>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-thuso-100 text-thuso-800">
                {customer.customer_number}
              </span>
              {customer.customer_type === "corporate" && (
                <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase">
                  <Building2 className="w-3 h-3" />
                  Corporate
                </span>
              )}
              <span
                className={cn(
                  "text-xs font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border",
                  customer.status === "active"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                )}
              >
                {customer.status}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Member since {formatDate(customer.join_date)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {customer.customer_type === "corporate" && (
              <button
                type="button"
                onClick={() => setActiveTab("menu")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border shadow-2xs",
                  activeTab === "menu"
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200"
                )}
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>Company Menu</span>
              </button>
            )}
            <button
              onClick={toggleCustomerStatus}
              disabled={updating}
              className={cn(
                "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors border shadow-2xs",
                customer.status === "active"
                  ? "border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800"
              )}
            >
              {customer.status === "active" ? (
                <>
                  <PauseCircle className="w-4 h-4" />
                  <span>Pause Delivery</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>Resume Delivery</span>
                </>
              )}
            </button>

            <Link
              href={`/customer/dashboard?customer=${customer.id}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors"
            >
              <span>View As Customer</span>
              <ExternalLink className="w-3.5 h-3.5 text-stone-400" />
            </Link>

            <button
              onClick={() => setDeleteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-colors shadow-2xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete Customer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Executive Customer Summary Strip (Interactive Tab Shortcuts) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab("tiffins");
            setBreakdownFilter((prev) => prev || "all_taken");
          }}
          className="text-left p-4 rounded-2xl hero-charcoal text-white border border-stone-700/70 shadow-md hover:-translate-y-0.5 hover:shadow-lg transition-all cursor-pointer"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
            This Month Tiffins
          </div>
          <div className="text-2xl font-black mt-1 tabular-nums">
            {calendarData?.summary?.totalMeals ?? 0}
          </div>
          <div className="text-[11px] text-stone-300 mt-0.5">
            Tap to view date-wise breakdown →
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("tiffins")}
          className="text-left p-4 rounded-2xl bg-white border border-stone-200/80 border-t-2 border-t-amber-400 card-elevated hover:-translate-y-0.5 hover:border-amber-300 transition-all cursor-pointer"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Till-Date Tiffins
          </div>
          <div className="text-2xl font-black text-stone-900 mt-1 tabular-nums">
            {historySummary?.tiffinTotals?.totalTiffins ?? 0}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5 tabular-nums">
            Value {formatCurrency(historySummary?.tiffinTotals?.totalValue ?? 0)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("billing")}
          className="text-left p-4 rounded-2xl bg-white border border-stone-200/80 border-t-2 border-t-emerald-500 card-elevated hover:-translate-y-0.5 hover:border-emerald-300 transition-all cursor-pointer"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Catering Orders
          </div>
          <div className="text-2xl font-black text-stone-900 mt-1 tabular-nums">
            {historySummary?.cateringTotals?.ordersCount ?? 0}
          </div>
          <div className="text-[11px] text-amber-700 font-semibold mt-0.5 tabular-nums">
            Billed {formatCurrency(historySummary?.cateringTotals?.totalBilled ?? 0)}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("billing")}
          className="text-left p-4 rounded-2xl bg-white border border-stone-200/80 border-t-2 border-t-rose-500 card-elevated hover:-translate-y-0.5 hover:border-rose-300 transition-all cursor-pointer"
        >
          <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Total Balance Due
          </div>
          <div className="text-2xl font-black text-rose-600 mt-1 tabular-nums">
            {formatCurrency(
              Number(historySummary?.tiffinTotals?.balanceDue ?? 0) +
                Number(historySummary?.cateringTotals?.balanceDue ?? 0)
            )}
          </div>
          <div className="text-[11px] text-stone-500 mt-0.5">
            View &amp; edit invoices →
          </div>
        </button>
      </div>

      {/* Tab Navigation Bar */}
      <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-stone-100/90 border border-stone-200 overflow-x-auto">
        {(
          [
            { id: "overview", label: "Overview & Plan" },
            ...(customer.customer_type === "corporate"
              ? ([{ id: "menu", label: "Company Menu", highlight: true }] as const)
              : []),
            { id: "tiffins", label: "Monthly & Till-Date Tiffins" },
            { id: "billing", label: "Invoices & Catering" },
            { id: "security", label: "Account & Security" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5",
              activeTab === tab.id
                ? "bg-[#181C24] text-white shadow-xs"
                : "text-stone-600 hover:text-stone-900 hover:bg-white/70"
            )}
          >
            {"highlight" in tab && tab.highlight && activeTab !== tab.id && (
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
            )}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB: Corporate Company Menu */}
      {activeTab === "menu" && customer.customer_type === "corporate" && (
        <CorporateMenuSection
          customerId={customer.id}
          companyName={customer.company || customer.name}
          defaultCounts={{
            breakfast: Number(customer.default_breakfast_qty ?? 0),
            lunch: Number(customer.default_lunch_qty ?? 0),
            refreshment: Number(customer.default_refreshment_qty ?? 0),
            dinner: Number(customer.default_dinner_qty ?? 0),
          }}
        />
      )}

      {/* TAB: Monthly & Till-Date Tiffins */}
      {activeTab === "tiffins" && (
        <>
          {/* Monthly Tiffins Taken Summary Card */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-thuso-50 text-thuso-700 border border-thuso-200/70 flex items-center justify-center shrink-0">
              <Utensils className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-stone-900">
                Monthly Tiffins Taken
              </h2>
              <p className="text-[11px] text-stone-500">
                {new Intl.DateTimeFormat("en-IN", {
                  month: "long",
                  year: "numeric",
                }).format(
                  new Date(
                    Number(selectedMonth.split("-")[0]),
                    Number(selectedMonth.split("-")[1]) - 1,
                    1
                  )
                )}{" "}
                delivery count &amp; meal breakdown
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              disabled={loadingCalendar}
              className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 transition-colors disabled:opacity-50"
              title="Previous Month"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              disabled={loadingCalendar}
              className="px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white text-xs font-semibold text-stone-800 focus:outline-none focus:border-thuso-600"
            />
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              disabled={loadingCalendar}
              className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 transition-colors disabled:opacity-50"
              title="Next Month"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className={cn("grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3", loadingCalendar && "opacity-60")}>
          <button
            type="button"
            onClick={() => toggleBreakdownFilter("all_taken")}
            className={cn(
              "text-left p-3.5 rounded-xl bg-gradient-to-br from-[#181C24] to-stone-800 border border-stone-700 text-white shadow-xs transition-all cursor-pointer hover:shadow-md hover:scale-[1.01]",
              breakdownFilter === "all_taken" && "ring-2 ring-offset-2 ring-amber-500"
            )}
            title="Click to see exact dates and tiffin counts"
          >
            <div className="flex items-center justify-between gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              <span>Total Tiffins Taken</span>
              <span className="text-[9px] bg-white/15 text-white px-1.5 py-0.5 rounded">
                {breakdownFilter === "all_taken" ? "Hide" : "Dates"}
              </span>
            </div>
            <div className="text-2xl font-black mt-1 tracking-tight tabular-nums">
              {calendarData?.summary?.totalMeals ?? 0}
            </div>
            <div className="text-[10px] text-stone-300 mt-0.5">
              Tap to view date-wise count →
            </div>
          </button>

          <button
            type="button"
            onClick={() => toggleBreakdownFilter("lunch")}
            className={cn(
              "text-left p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/70 transition-all cursor-pointer hover:bg-amber-50 hover:border-amber-400",
              breakdownFilter === "lunch" && "ring-2 ring-amber-500 border-amber-500"
            )}
            title="Click to see Lunch dates"
          >
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-800">
              <Sun className="w-3 h-3 text-amber-600" />
              <span>Lunch Taken</span>
            </div>
            <div className="text-xl font-black text-stone-900 mt-1">
              {calendarData?.summary?.lunchDelivered ?? 0}
            </div>
            <div className="text-[10px] text-amber-800/80 mt-0.5">Tap to view dates →</div>
          </button>

          <button
            type="button"
            onClick={() => toggleBreakdownFilter("dinner")}
            className={cn(
              "text-left p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200/70 transition-all cursor-pointer hover:bg-indigo-50 hover:border-indigo-400",
              breakdownFilter === "dinner" && "ring-2 ring-indigo-500 border-indigo-500"
            )}
            title="Click to see Dinner dates"
          >
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-indigo-800">
              <Moon className="w-3 h-3 text-indigo-600" />
              <span>Dinner Taken</span>
            </div>
            <div className="text-xl font-black text-stone-900 mt-1">
              {calendarData?.summary?.dinnerDelivered ?? 0}
            </div>
            <div className="text-[10px] text-indigo-800/80 mt-0.5">Tap to view dates →</div>
          </button>

          <button
            type="button"
            onClick={() => toggleBreakdownFilter("extra")}
            className={cn(
              "text-left p-3.5 rounded-xl bg-purple-50/60 border border-purple-200/70 transition-all cursor-pointer hover:bg-purple-50 hover:border-purple-400",
              breakdownFilter === "extra" && "ring-2 ring-purple-500 border-purple-500"
            )}
            title="Click to see Extra tiffin dates"
          >
            <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-purple-800">
              <Sparkles className="w-3 h-3 text-purple-600" />
              <span>Extra Tiffins</span>
            </div>
            <div className="text-xl font-black text-stone-900 mt-1">
              {calendarData?.summary?.extraCount ?? 0}
            </div>
            <div className="text-[10px] text-purple-800/80 mt-0.5">Tap to view dates →</div>
          </button>

          <button
            type="button"
            onClick={() => toggleBreakdownFilter("skipped")}
            className={cn(
              "text-left p-3.5 rounded-xl bg-stone-50 border border-stone-200 transition-all cursor-pointer hover:bg-stone-100 hover:border-stone-400",
              breakdownFilter === "skipped" && "ring-2 ring-stone-500 border-stone-500"
            )}
            title="Click to see Skipped / No Meal dates"
          >
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Skipped / No Meal
            </div>
            <div className="text-xl font-black text-stone-700 mt-1">
              {calendarData?.summary?.cancelledCount ?? 0}
            </div>
            <div className="text-[10px] text-stone-500 mt-0.5">Tap to view dates →</div>
          </button>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200/80">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
              Billable Total
            </div>
            <div className="text-lg font-black text-emerald-900 mt-1">
              {formatCurrency(calendarData?.summary?.totalBillable ?? 0)}
            </div>
            <div className="text-[10px] text-emerald-700 mt-0.5">Based on meals taken</div>
          </div>
        </div>

        {/* Date-wise Tiffins Taken Breakdown (triggered when clicking Total Tiffins Taken or any meal tile) */}
        {(() => {
          const isTaken = (s?: string) =>
            s === "delivered" || s === "ordered" || s === "extra";
          const isSkipped = (s?: string) =>
            s === "cancelled" || s === "no_meal" || s === "not_taken";

          const isCorp = customer?.customer_type === "corporate";
          const defLunch = Math.max(1, Number(customer?.default_lunch_qty) || 1);
          const defDinner = Math.max(1, Number(customer?.default_dinner_qty) || 1);

          const parsedDays = (calendarData?.days || []).map((d: any) => {
            const lunchTakenQty = isTaken(d.lunch?.status)
              ? Math.max(1, Number(d.lunch?.quantity) || (isCorp ? defLunch : 1))
              : 0;
            const dinnerTakenQty = isTaken(d.dinner?.status)
              ? Math.max(1, Number(d.dinner?.quantity) || (isCorp ? defDinner : 1))
              : 0;
            const lunchExtra = isCorp
              ? d.lunch?.status === "extra"
                ? lunchTakenQty > defLunch
                  ? lunchTakenQty - defLunch
                  : lunchTakenQty
                : 0
              : d.lunch?.status === "extra"
              ? lunchTakenQty > 1
                ? lunchTakenQty - 1
                : 1
              : Math.max(0, lunchTakenQty - 1);
            const dinnerExtra = isCorp
              ? d.dinner?.status === "extra"
                ? dinnerTakenQty > defDinner
                  ? dinnerTakenQty - defDinner
                  : dinnerTakenQty
                : 0
              : d.dinner?.status === "extra"
              ? dinnerTakenQty > 1
                ? dinnerTakenQty - 1
                : 1
              : Math.max(0, dinnerTakenQty - 1);

            return {
              ...d,
              lunchTakenQty,
              dinnerTakenQty,
              totalTakenQty: lunchTakenQty + dinnerTakenQty,
              totalExtraQty: lunchExtra + dinnerExtra,
              hasSkipped: isSkipped(d.lunch?.status) || isSkipped(d.dinner?.status),
            };
          });

          const totalRecordedDays = parsedDays.filter(
            (d: any) => d.totalTakenQty > 0 || d.hasSkipped
          ).length;

          const activeFilter = breakdownFilter;
          const visibleDays = activeFilter
            ? parsedDays.filter((d: any) => {
                if (activeFilter === "all_taken") return d.totalTakenQty > 0;
                if (activeFilter === "lunch") return d.lunchTakenQty > 0;
                if (activeFilter === "dinner") return d.dinnerTakenQty > 0;
                if (activeFilter === "extra") return d.totalExtraQty > 0;
                if (activeFilter === "skipped") return d.hasSkipped;
                return false;
              })
            : [];

          if (totalRecordedDays === 0) {
            return (
              <p className="text-[11px] text-stone-400 pt-1">
                No delivery entries recorded yet for this month.
              </p>
            );
          }

          return (
            <div className="pt-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => toggleBreakdownFilter("all_taken")}
                  className="text-xs font-semibold text-thuso-700 hover:text-thuso-800 hover:underline inline-flex items-center gap-1.5"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>
                    {activeFilter
                      ? "Hide date-wise tiffin log"
                      : `Click Total Tiffins Taken above to view date-wise breakdown (${totalRecordedDays} day${totalRecordedDays === 1 ? "" : "s"})`}
                  </span>
                </button>

                {activeFilter && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    {(
                      [
                        { id: "all_taken", label: "All Taken" },
                        { id: "lunch", label: "Lunch" },
                        { id: "dinner", label: "Dinner" },
                        { id: "extra", label: "Extra" },
                        { id: "skipped", label: "Skipped" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setBreakdownFilter(tab.id)}
                        className={cn(
                          "px-2.5 py-1 rounded-full font-semibold border transition-colors",
                          activeFilter === tab.id
                            ? "bg-thuso-600 text-white border-thuso-600"
                            : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
                        )}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {activeFilter && (
                <div className="rounded-xl border border-stone-200 overflow-hidden bg-stone-50/40">
                  {visibleDays.length === 0 ? (
                    <div className="p-4 text-center text-xs text-stone-500">
                      No dates found for this filter in the selected month.
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-80 overflow-y-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead className="bg-stone-100/90 sticky top-0 text-[10px] font-bold uppercase tracking-wider text-stone-500 border-b border-stone-200">
                          <tr>
                            <th className="py-2.5 px-3.5">Date</th>
                            <th className="py-2.5 px-3.5">Lunch</th>
                            <th className="py-2.5 px-3.5">Dinner</th>
                            <th className="py-2.5 px-3.5">Extra Included</th>
                            <th className="py-2.5 px-3.5 text-right">Total Tiffins Taken</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 bg-white">
                          {visibleDays.map((d: any) => {
                            const dayLabel = new Intl.DateTimeFormat("en-IN", {
                              weekday: "short",
                            }).format(new Date(`${d.date}T00:00:00+05:30`));

                            return (
                              <tr key={d.date} className="hover:bg-stone-50/70">
                                <td className="py-2.5 px-3.5 font-bold text-stone-800 whitespace-nowrap">
                                  {formatDate(d.date)}{" "}
                                  <span className="text-[10px] font-medium text-stone-400">
                                    ({dayLabel})
                                  </span>
                                </td>
                                <td className="py-2.5 px-3.5">
                                  {d.lunchTakenQty > 0 ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[11px]">
                                      {d.lunchTakenQty} {d.lunchTakenQty === 1 ? "Tiffin" : "Tiffins"}
                                    </span>
                                  ) : isSkipped(d.lunch?.status) ? (
                                    <span className="text-[11px] font-medium text-stone-400">
                                      No Meal
                                    </span>
                                  ) : (
                                    <span className="text-stone-300">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3.5">
                                  {d.dinnerTakenQty > 0 ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold text-[11px]">
                                      {d.dinnerTakenQty} {d.dinnerTakenQty === 1 ? "Tiffin" : "Tiffins"}
                                    </span>
                                  ) : isSkipped(d.dinner?.status) ? (
                                    <span className="text-[11px] font-medium text-stone-400">
                                      No Meal
                                    </span>
                                  ) : (
                                    <span className="text-stone-300">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3.5">
                                  {d.totalExtraQty > 0 ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-purple-50 text-purple-800 border border-purple-200 font-bold text-[11px]">
                                      +{d.totalExtraQty} Extra
                                    </span>
                                  ) : (
                                    <span className="text-stone-300">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3.5 text-right font-black text-emerald-700 whitespace-nowrap">
                                  {d.totalTakenQty}{" "}
                                  {d.totalTakenQty === 1 ? "Tiffin" : "Tiffins"}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                        <tfoot className="bg-emerald-50/70 border-t border-emerald-200 font-bold text-xs text-emerald-900">
                          <tr>
                            <td className="py-2.5 px-3.5" colSpan={4}>
                              Showing {visibleDays.length} date{visibleDays.length === 1 ? "" : "s"}
                            </td>
                            <td className="py-2.5 px-3.5 text-right font-black">
                              {visibleDays.reduce(
                                (sum: number, d: any) =>
                                  sum +
                                  (activeFilter === "lunch"
                                    ? d.lunchTakenQty
                                    : activeFilter === "dinner"
                                    ? d.dinnerTakenQty
                                    : activeFilter === "extra"
                                    ? d.totalExtraQty
                                    : activeFilter === "skipped"
                                    ? (isSkipped(d.lunch?.status) ? 1 : 0) +
                                      (isSkipped(d.dinner?.status) ? 1 : 0)
                                    : d.totalTakenQty),
                                0
                              )}{" "}
                              {activeFilter === "skipped" ? "Skipped" : "Tiffins"}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* Lifetime Till-Date Sections: 1. Tiffin Orders & 2. Catering Orders (Separate Sections) */}
      {historySummary && (
        <div className="space-y-6">
          {/* SECTION 1: Tiffin Orders Taken Till Date */}
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                  <Utensils className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-stone-900">
                    Tiffin History Taken Till Date
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    Complete tiffin consumption up to {formatDate(historySummary.asOfDate)} across all months
                  </p>
                </div>
              </div>

              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 self-start sm:self-auto">
                Till {formatDate(historySummary.asOfDate)}
              </span>
            </div>

            {/* Till-Date KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-xl bg-stone-900 text-white">
                <div className="text-[10px] font-bold uppercase tracking-wider text-stone-300">
                  Total Tiffins (Till Date)
                </div>
                <div className="text-2xl font-black text-amber-400 mt-1">
                  {historySummary.tiffinSummary?.totalTiffins ?? 0}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                  Lunch Taken
                </div>
                <div className="text-xl font-black text-stone-900 mt-1">
                  {historySummary.tiffinSummary?.lunchTiffins ?? 0}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-800">
                  Dinner Taken
                </div>
                <div className="text-xl font-black text-stone-900 mt-1">
                  {historySummary.tiffinSummary?.dinnerTiffins ?? 0}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-purple-50/70 border border-purple-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-purple-800">
                  Extra Tiffins
                </div>
                <div className="text-xl font-black text-stone-900 mt-1">
                  {historySummary.tiffinSummary?.extraTiffins ?? 0}
                </div>
              </div>
              <div className="col-span-2 sm:col-span-1 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                  Tiffin Value
                </div>
                <div className="text-lg font-black text-emerald-900 mt-1">
                  {formatCurrency(historySummary.tiffinSummary?.totalBillableAmount ?? 0)}
                </div>
              </div>
            </div>

            {/* Month-by-Month Tiffin Totals Table */}
            {(historySummary.tiffinSummary?.monthlyBreakdown || []).length === 0 ? (
              <p className="text-xs text-stone-500">
                No tiffin deliveries recorded yet for this customer till date.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="overflow-x-auto border border-stone-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                        <th className="py-2.5 px-3">Month</th>
                        <th className="py-2.5 px-3 text-right">Lunch</th>
                        <th className="py-2.5 px-3 text-right">Dinner</th>
                        <th className="py-2.5 px-3 text-right">Extra</th>
                        <th className="py-2.5 px-3 text-right">Total Tiffins</th>
                        <th className="py-2.5 px-3 text-right">Est. Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {(historySummary.tiffinSummary?.monthlyBreakdown || []).map((m: any) => (
                        <tr
                          key={m.monthKey}
                          onClick={() => handleMonthChange(m.monthKey)}
                          className="hover:bg-amber-50/50 cursor-pointer transition-colors"
                          title="Click to load this month in the calendar above"
                        >
                          <td className="py-2.5 px-3 font-bold text-stone-900">{m.monthLabel}</td>
                          <td className="py-2.5 px-3 text-right text-stone-700">{m.lunchQty}</td>
                          <td className="py-2.5 px-3 text-right text-stone-700">{m.dinnerQty}</td>
                          <td className="py-2.5 px-3 text-right text-purple-700 font-semibold">
                            {m.extraQty}
                          </td>
                          <td className="py-2.5 px-3 text-right font-extrabold text-stone-900">
                            {m.totalQty}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                            {formatCurrency(m.billableAmount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Toggle Date-Wise All Tiffin Entries */}
                {(historySummary.tiffinSummary?.recentEntries || []).length > 0 && (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowAllTiffinDates((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-thuso-700 hover:text-thuso-800"
                    >
                      {showAllTiffinDates ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                      <span>
                        {showAllTiffinDates
                          ? "Hide all date-wise tiffin entries"
                          : `View all date-wise tiffin entries till date (${historySummary.tiffinSummary.recentEntries.length})`}
                      </span>
                    </button>

                    {showAllTiffinDates && (
                      <div className="mt-2 max-h-72 overflow-y-auto border border-stone-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead className="sticky top-0 bg-stone-50 border-b border-stone-200 text-[10px] font-bold uppercase text-stone-500">
                            <tr>
                              <th className="py-2 px-3">Date</th>
                              <th className="py-2 px-3">Meal</th>
                              <th className="py-2 px-3">Status</th>
                              <th className="py-2 px-3 text-right">Qty</th>
                              <th className="py-2 px-3 text-right">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {historySummary.tiffinSummary.recentEntries.map((entry: any) => (
                              <tr key={entry.id} className="hover:bg-stone-50/70">
                                <td className="py-2 px-3 font-medium text-stone-800">
                                  {formatDate(entry.date)}
                                </td>
                                <td className="py-2 px-3 capitalize text-stone-600">
                                  {entry.mealType}
                                </td>
                                <td className="py-2 px-3 capitalize">
                                  <span
                                    className={cn(
                                      "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase",
                                      entry.quantity > 0
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-stone-100 text-stone-500"
                                    )}
                                  >
                                    {entry.status.replace("_", " ")}
                                  </span>
                                </td>
                                <td className="py-2 px-3 text-right font-bold text-stone-900">
                                  {entry.quantity}
                                </td>
                                <td className="py-2 px-3 text-right font-semibold text-stone-800">
                                  {formatCurrency(entry.amount)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}

      {/* TAB: Invoices & Catering */}
      {activeTab === "billing" && historySummary && (
        <div className="space-y-6">
          <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-sm font-bold text-stone-900">
                  Generated Tiffin Invoices ({(historySummary.tiffinInvoices || []).length})
                </h2>
                <p className="text-[11px] text-stone-500">
                  Edit rates/status or download/share customer tiffin bills.
                </p>
              </div>
              <Link
                href="/admin/billing"
                className="text-xs font-bold text-thuso-700 hover:underline"
              >
                + Generate New Bill
              </Link>
            </div>
            {(historySummary.tiffinInvoices || []).length === 0 ? (
              <div className="py-8 text-center text-xs text-stone-400">
                No tiffin invoices generated for this customer yet.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="overflow-x-auto border border-stone-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-stone-50 border-b border-stone-200 text-[10px] font-bold uppercase text-stone-500">
                        <th className="py-2 px-3">Invoice #</th>
                        <th className="py-2 px-3">Month</th>
                        <th className="py-2 px-3 text-right">Total</th>
                        <th className="py-2 px-3 text-right">Paid</th>
                        <th className="py-2 px-3 text-right">Balance</th>
                        <th className="py-2 px-3">Status</th>
                        <th className="py-2 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {historySummary.tiffinInvoices.map((inv: Invoice) => {
                        const st = getInvoiceStatusDetails(inv.status);
                        return (
                          <tr key={inv.id} className="hover:bg-stone-50/70">
                            <td className="py-2.5 px-3 font-mono font-bold text-stone-900">
                              {inv.invoice_number}
                            </td>
                            <td className="py-2.5 px-3 text-stone-600">{inv.billing_month}</td>
                            <td className="py-2.5 px-3 text-right font-bold text-stone-900">
                              {formatCurrency(inv.total_amount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                              {formatCurrency(inv.paid_amount)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                              {formatCurrency(inv.balance_due)}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                                  st.color
                                )}
                              >
                                {st.label}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingInvoice(inv)}
                                  title="Edit Invoice"
                                  className="p-1 rounded-md text-stone-600 hover:text-amber-700 hover:bg-amber-50"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingInvoice(inv)}
                                  title="Delete Invoice"
                                  className="p-1 rounded-md text-rose-500 hover:text-rose-700 hover:bg-rose-50"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                <Link
                                  href={`/admin/invoices/${inv.id}`}
                                  className="text-thuso-700 font-semibold hover:underline ml-1"
                                >
                                  View
                                </Link>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* SECTION 2: Catering Orders Taken Till Date */}
          <div className="bg-white border border-amber-200/80 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center shrink-0">
                  <ChefHat className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-stone-900">
                    Catering Orders Taken Till Date
                  </h2>
                  <p className="text-[11px] text-stone-500">
                    All catering bookings &amp; bills for {customer.name} up to{" "}
                    {formatDate(historySummary.asOfDate)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                  {historySummary.cateringTotals?.totalOrders ?? 0} Orders
                </span>
                <Link
                  href="/admin/catering"
                  className="text-xs font-bold text-amber-700 hover:text-amber-800 hover:underline"
                >
                  Open Catering Section →
                </Link>
              </div>
            </div>

            {/* Catering Totals Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                <div className="text-[10px] font-bold uppercase text-stone-500">
                  Catering Orders
                </div>
                <div className="text-xl font-black text-stone-900 mt-1">
                  {historySummary.cateringTotals?.totalOrders ?? 0}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                <div className="text-[10px] font-bold uppercase text-amber-800">
                  Total Catering Amount
                </div>
                <div className="text-lg font-black text-stone-900 mt-1">
                  {formatCurrency(historySummary.cateringTotals?.totalAmount ?? 0)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200">
                <div className="text-[10px] font-bold uppercase text-emerald-800">
                  Paid / Advance
                </div>
                <div className="text-lg font-black text-emerald-700 mt-1">
                  {formatCurrency(historySummary.cateringTotals?.paidAmount ?? 0)}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200">
                <div className="text-[10px] font-bold uppercase text-rose-800">
                  Pending Balance
                </div>
                <div className="text-lg font-black text-rose-700 mt-1">
                  {formatCurrency(historySummary.cateringTotals?.balanceDue ?? 0)}
                </div>
              </div>
            </div>

            {(historySummary.cateringOrders || []).length === 0 ? (
              <div className="p-6 rounded-xl border border-dashed border-stone-300 bg-stone-50/60 text-center text-xs text-stone-500">
                No catering orders recorded for {customer.name} yet.
              </div>
            ) : (
              <div className="space-y-3">
                {historySummary.cateringOrders.map((cat: any) => {
                  const st = getInvoiceStatusDetails(cat.status);
                  return (
                    <div
                      key={cat.id}
                      className="rounded-xl border border-stone-200 bg-stone-50/50 p-4 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-stone-900 text-amber-300">
                            {cat.invoiceNumber}
                          </span>
                          <span className="text-xs font-bold text-stone-800">
                            Event: {formatDate(cat.eventDate)}
                            {cat.eventTime ? ` • ${cat.eventTime}` : ""}
                          </span>
                          {cat.guestCount > 0 && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-stone-600">
                              <Users className="w-3 h-3" /> {cat.guestCount} Guests
                            </span>
                          )}
                          {cat.venue && (
                            <span className="inline-flex items-center gap-1 text-[11px] text-stone-600">
                              <MapPin className="w-3 h-3" /> {cat.venue}
                            </span>
                          )}
                        </div>

                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border self-start sm:self-auto",
                            st.color
                          )}
                        >
                          {st.label}
                        </span>
                      </div>

                      {cat.items && cat.items.length > 0 && (
                        <div className="bg-white rounded-lg border border-stone-200/80 divide-y divide-stone-100 text-xs">
                          {cat.items.map((it: any) => (
                            <div
                              key={it.id}
                              className="px-3 py-1.5 flex items-center justify-between gap-2"
                            >
                              <span className="font-medium text-stone-800">
                                {it.description}{" "}
                                <span className="text-stone-400">
                                  ({it.quantity} × {formatCurrency(it.unit_price)})
                                </span>
                              </span>
                              <span className="font-bold text-stone-900">
                                {formatCurrency(it.amount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                        <div className="flex items-center gap-3 text-stone-600">
                          <span>
                            Total:{" "}
                            <strong className="text-stone-900">
                              {formatCurrency(cat.totalAmount)}
                            </strong>
                          </span>
                          <span>
                            Paid:{" "}
                            <strong className="text-emerald-700">
                              {formatCurrency(cat.paidAmount)}
                            </strong>
                          </span>
                          <span>
                            Due:{" "}
                            <strong className="text-rose-600">
                              {formatCurrency(cat.balanceDue)}
                            </strong>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingInvoice(cat.invoice)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-amber-50 text-stone-700 font-semibold"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit Price / Status</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingInvoice(cat.invoice)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 font-semibold"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                          <Link
                            href={`/admin/invoices/${cat.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-900 text-amber-300 font-bold"
                          >
                            <span>View Bill</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: Overview & Plan */}
      {activeTab === "overview" && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Contact & Delivery Details */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
            Contact & Address Information
          </h2>

          <div className="space-y-3 text-xs text-stone-700">
            <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Phone</span>
              <a href={`tel:${customer.phone}`} className="font-semibold text-thuso-700">
                {customer.phone}
              </a>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Email</span>
              <span className="font-semibold">{customer.email || "Not provided"}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Customer Type</span>
              <span
                className={cn(
                  "font-bold px-2 py-0.5 rounded-full text-[11px] border",
                  customer.customer_type === "corporate"
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : "bg-stone-50 text-stone-700 border-stone-200"
                )}
              >
                {customer.customer_type === "corporate" ? "Corporate Company" : "Individual"}
              </span>
            </div>

            {customer.customer_type === "corporate" && customer.contact_person && (
              <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">HR / Contact Person</span>
                <span className="font-semibold text-stone-900">{customer.contact_person}</span>
              </div>
            )}

            <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Company</span>
              <span className="font-semibold">{customer.company || "Individual / Home"}</span>
            </div>

            <div className="py-1.5 border-b border-stone-100">
              <div className="text-stone-400 font-medium mb-1">Delivery Address</div>
              <div className="font-medium text-stone-800 leading-relaxed bg-stone-50 p-2.5 rounded-xl border border-stone-100">
                {customer.address}
              </div>
            </div>

            {customer.delivery_notes && (
              <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-xl text-amber-900">
                <div className="font-bold text-[11px] uppercase tracking-wider mb-0.5">
                  Dietary / Delivery Notes:
                </div>
                <div>{customer.delivery_notes}</div>
              </div>
            )}
          </div>
        </div>

        {/* Subscription Plan Card */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
                Active Meal Subscription
              </h2>
              <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                {subscription?.status.toUpperCase() || "ACTIVE"}
              </span>
            </div>

            {!editingPlan && (
              <button
                type="button"
                onClick={() => {
                  syncPlanForm(subscription, customer);
                  setEditingPlan(true);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-thuso-700 hover:text-thuso-800 bg-thuso-50 hover:bg-thuso-100 px-2.5 py-1 rounded-lg border border-thuso-200 transition-colors"
              >
                <Edit className="w-3 h-3" />
                <span>
                  {customer.customer_type === "corporate" ? "Edit Plan" : "Edit Plan & Rates"}
                </span>
              </button>
            )}
          </div>

          {editingPlan ? (
            <form onSubmit={handleSavePlan} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Customer Type</label>
                  <select
                    value={planForm.customer_type}
                    onChange={(e: any) =>
                      setPlanForm({ ...planForm, customer_type: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-medium focus:outline-none focus:border-thuso-600"
                  >
                    <option value="individual">Individual Customer</option>
                    <option value="corporate">Corporate Company (Employees)</option>
                  </select>
                </div>
                {planForm.customer_type === "corporate" && (
                  <div>
                    <label className="block font-semibold text-stone-600 mb-1">
                      HR / Contact Person
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Priya Kulkarni"
                      value={planForm.contact_person}
                      onChange={(e) =>
                        setPlanForm({ ...planForm, contact_person: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 font-medium focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                )}
              </div>

              {planForm.customer_type === "corporate" && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-indigo-50/70 border border-indigo-200">
                  <div>
                    <label className="block font-semibold text-indigo-900 mb-1">
                      Default Breakfast
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={planForm.default_breakfast_qty}
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          default_breakfast_qty: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white font-bold text-stone-900 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-indigo-900 mb-1">
                      Default Lunch
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={planForm.default_lunch_qty}
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          default_lunch_qty: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white font-bold text-stone-900 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-indigo-900 mb-1">
                      Default Refreshment
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={planForm.default_refreshment_qty}
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          default_refreshment_qty: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white font-bold text-stone-900 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-indigo-900 mb-1">
                      Default Dinner
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={planForm.default_dinner_qty}
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          default_dinner_qty: Math.max(0, parseInt(e.target.value, 10) || 0),
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white font-bold text-stone-900 focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>
              )}

              {planForm.customer_type === "corporate" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Billing Cycle
                    </label>
                    <select
                      value={planForm.billing_cycle}
                      onChange={(e) =>
                        setPlanForm({
                          ...planForm,
                          billing_cycle: e.target.value as BillingCycleType,
                          billing_cycle_day:
                            e.target.value === "custom_day" && planForm.billing_cycle_day <= 1
                              ? 26
                              : planForm.billing_cycle_day,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
                    >
                      {BILLING_CYCLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {planForm.billing_cycle === "custom_day" && (
                    <div>
                      <label className="block font-semibold text-stone-700 mb-1">
                        Start Day (1–28)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={28}
                        value={planForm.billing_cycle_day}
                        onChange={(e) =>
                          setPlanForm({
                            ...planForm,
                            billing_cycle_day: Math.min(
                              28,
                              Math.max(1, parseInt(e.target.value, 10) || 1)
                            ),
                          })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white font-bold text-stone-900 focus:outline-none focus:border-amber-600"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block font-semibold text-stone-700 mb-1">
                      Payment Terms
                    </label>
                    <select
                      value={planForm.payment_terms_days}
                      onChange={(e) =>
                        setPlanForm({ ...planForm, payment_terms_days: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-amber-200 bg-white font-semibold text-stone-900 focus:outline-none focus:border-amber-600"
                    >
                      {PAYMENT_TERMS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {planForm.billing_cycle === "custom_day" && (
                    <div className="sm:col-span-3 text-[11px] text-amber-900">
                      {planForm.billing_cycle_day <= 1
                        ? "Calendar month (1st to end of month)."
                        : `Bills from ${formatOrdinal(planForm.billing_cycle_day)} of previous month to ${formatOrdinal(planForm.billing_cycle_day - 1)} of billing month.`}
                    </div>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Plan Name</label>
                  <input
                    type="text"
                    value={planForm.plan_name}
                    onChange={(e) => setPlanForm({ ...planForm, plan_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 font-medium focus:outline-none focus:border-thuso-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Status</label>
                  <select
                    value={planForm.status}
                    onChange={(e: any) => setPlanForm({ ...planForm, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-medium focus:outline-none focus:border-thuso-600"
                  >
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className={cn("grid grid-cols-1 gap-3", planForm.customer_type === "corporate" ? "sm:grid-cols-2" : "sm:grid-cols-3")}>
                {planForm.customer_type !== "corporate" && (
                  <div>
                    <label className="block font-semibold text-stone-600 mb-1">Meals Covered</label>
                    <select
                      value={planForm.meals}
                      onChange={(e: any) => setPlanForm({ ...planForm, meals: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-medium focus:outline-none focus:border-thuso-600"
                    >
                      <option value="both">Both (Lunch &amp; Dinner)</option>
                      <option value="lunch">Lunch Only</option>
                      <option value="dinner">Dinner Only</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Schedule</label>
                  <select
                    value={planForm.schedule}
                    onChange={(e: any) => setPlanForm({ ...planForm, schedule: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-medium focus:outline-none focus:border-thuso-600"
                  >
                    <option value="daily">Daily (7 days)</option>
                    <option value="weekdays">Weekdays (Mon-Fri)</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Billing Type</label>
                  <select
                    value={planForm.billing_type}
                    onChange={(e: any) => setPlanForm({ ...planForm, billing_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white font-medium focus:outline-none focus:border-thuso-600"
                  >
                    <option value="per_tiffin">Per Tiffin</option>
                    <option value="fixed_monthly">Fixed Monthly</option>
                    <option value="hybrid">Hybrid</option>
                  </select>
                </div>
              </div>

              {planForm.customer_type === "corporate" ? (
                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div className="font-bold text-indigo-950">
                      Custom Rates Managed in Company Menu
                    </div>
                    <p className="text-[11px] text-indigo-800/80">
                      Fixed per-meal rates are disabled for corporate companies. Import items from Universal Menu (Breakfast, Lunch, Refreshment &amp; Dinner) and set custom company rates there.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPlan(false);
                      setActiveTab("menu");
                    }}
                    className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold whitespace-nowrap"
                  >
                    Open Company Menu →
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block font-semibold text-stone-600 mb-1">Lunch (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={planForm.lunch_rate}
                      onChange={(e) => setPlanForm({ ...planForm, lunch_rate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-2 rounded-xl border border-stone-200 font-bold text-stone-900 focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-600 mb-1">Dinner (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={planForm.dinner_rate}
                      onChange={(e) => setPlanForm({ ...planForm, dinner_rate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-2 rounded-xl border border-stone-200 font-bold text-stone-900 focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-stone-600 mb-1">Extra Meal (₹)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={planForm.extra_meal_rate}
                      onChange={(e) => setPlanForm({ ...planForm, extra_meal_rate: parseFloat(e.target.value) || 0 })}
                      className="w-full px-2.5 py-2 rounded-xl border border-stone-200 font-bold text-stone-900 focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                </div>
              )}

              {planForm.billing_type === "fixed_monthly" && planForm.customer_type !== "corporate" && (
                <div>
                  <label className="block font-semibold text-stone-600 mb-1">Monthly Fixed Rate (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={planForm.monthly_rate}
                    onChange={(e) => setPlanForm({ ...planForm, monthly_rate: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 font-bold text-stone-900 focus:outline-none focus:border-thuso-600"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingPlan(false)}
                  className="px-3 py-1.5 rounded-xl border border-stone-200 text-stone-600 font-semibold hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingPlan}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold shadow-xs disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>
                    {savingPlan
                      ? "Saving..."
                      : planForm.customer_type === "corporate"
                      ? "Save Plan"
                      : "Save Rates"}
                  </span>
                </button>
              </div>
            </form>
          ) : subscription ? (
            <div className="space-y-3 text-xs text-stone-700">
              <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Plan Name</span>
                <span className="font-bold text-stone-900">{subscription.plan_name}</span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-stone-100 gap-2">
                <span className="text-stone-400 font-medium">Meals Covered</span>
                {customer.customer_type === "corporate" ? (
                  <span className="font-semibold text-thuso-700 text-right">
                    {formatCorporateMealsCovered({
                      breakfast: customer.default_breakfast_qty,
                      lunch: customer.default_lunch_qty,
                      refreshment: customer.default_refreshment_qty,
                      dinner: customer.default_dinner_qty,
                    })}
                  </span>
                ) : (
                  <span className="font-semibold uppercase text-thuso-700">{subscription.meals}</span>
                )}
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Schedule</span>
                <span className="font-semibold capitalize">{subscription.schedule}</span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Billing Type</span>
                <span className="font-semibold capitalize">{subscription.billing_type.replace("_", " ")}</span>
              </div>

              {customer.customer_type === "corporate" && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1.5 border-b border-stone-100">
                    <span className="text-stone-400 font-medium">Billing Cycle</span>
                    <span className="font-bold text-amber-800 text-right">
                      {formatBillingCycleBadge(
                        customer.billing_cycle,
                        customer.billing_cycle_day,
                        customer.payment_terms_days
                      )}
                    </span>
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1.5 border-b border-stone-100">
                    <span className="text-stone-400 font-medium">Daily Employee Counts</span>
                    <span className="font-bold text-indigo-700 text-right">
                      {customer.default_breakfast_qty ?? 0} Breakfast •{" "}
                      {customer.default_lunch_qty ?? 0} Lunch •{" "}
                      {customer.default_refreshment_qty ?? 0} Refreshment •{" "}
                      {customer.default_dinner_qty ?? 0} Dinner
                    </span>
                  </div>
                </>
              )}

              {customer.customer_type === "corporate" ? (
                <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mt-2">
                  <div>
                    <div className="text-xs font-bold text-indigo-950">
                      Item Rates Set in Company Menu
                    </div>
                    <p className="text-[11px] text-indigo-800/80 mt-0.5">
                      Breakfast, Lunch, Refreshment &amp; Dinner rates and daily defaults are managed per item for this company.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("menu")}
                    className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold whitespace-nowrap"
                  >
                    Manage Company Menu →
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                    <div className="text-[10px] text-stone-500 uppercase font-medium">Lunch Rate</div>
                    <div className="text-sm font-bold text-stone-900 mt-0.5">
                      {formatCurrency(subscription.lunch_rate)}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                    <div className="text-[10px] text-stone-500 uppercase font-medium">Dinner Rate</div>
                    <div className="text-sm font-bold text-stone-900 mt-0.5">
                      {formatCurrency(subscription.dinner_rate)}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                    <div className="text-[10px] text-stone-500 uppercase font-medium">Extra Meal</div>
                    <div className="text-sm font-bold text-stone-900 mt-0.5">
                      {formatCurrency(subscription.extra_meal_rate)}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-stone-500">No active subscription found.</p>
          )}

          <div className="pt-3 flex items-center justify-between border-t border-stone-100">
            <Link
              href="/admin/daily-register"
              className="text-xs font-semibold text-thuso-600 hover:underline flex items-center gap-1"
            >
              <span>Record delivery for this customer →</span>
            </Link>
          </div>
        </div>
      </div>
      )}

      {/* TAB: Account & Security */}
      {activeTab === "security" && (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Change Customer Password */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                <KeyRound className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-stone-900">Customer Login &amp; Password</h2>
                <p className="text-[11px] text-stone-500">Change customer password for portal access</p>
              </div>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 font-mono">
              ID: {customer.phone}
            </span>
          </div>

          {passwordSuccess && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          {passwordError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{passwordError}</span>
            </div>
          )}

          <form onSubmit={handleAdminChangePassword} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-bold text-stone-700 mb-1">
                Customer Login ID (Registered Phone)
              </label>
              <input
                type="text"
                disabled
                value={customer.phone}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-100/80 font-mono font-medium text-stone-600 cursor-not-allowed"
              />
              <span className="text-[10px] text-stone-400 mt-1 block">
                The customer uses this phone number as their login User ID.
              </span>
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">
                Set New Password for Customer *
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={4}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password (min. 4 characters)"
                  className="w-full pl-3 pr-10 py-2 rounded-xl border border-stone-200 font-medium focus:outline-none focus:border-amber-500 bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-600"
                >
                  {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingPassword ? "Updating..." : "Update Customer Password"}</span>
            </button>
          </form>
        </div>

        {/* Danger Zone: Delete Customer Account */}
        <div className="bg-white border border-rose-200 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2 border-b border-rose-100 pb-3">
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-rose-900">Delete Customer Account</h2>
              <p className="text-[11px] text-stone-500">Permanently delete this customer record</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-100 text-xs text-rose-900 leading-relaxed space-y-2">
            <p className="font-bold">Permanent Deletion Warning:</p>
            <p className="text-[11px] text-rose-800">
              Deleting <strong>{customer.name}</strong> ({customer.customer_number}) will permanently remove their customer profile, meal subscriptions, and daily register entries. This action cannot be reversed.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => setDeleteModalOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition-all flex items-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>Delete Customer</span>
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModalOpen && (
        <div
          onClick={() => setDeleteModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <Trash2 className="w-6 h-6" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-stone-900">
                Delete Customer &ldquo;{customer.name}&rdquo;?
              </h3>
              <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                Are you sure you want to permanently delete <strong>{customer.name}</strong> ({customer.customer_number})? All meal subscriptions and delivery records will be erased.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-[11px] font-semibold">
              ⚠️ Warning: This action cannot be undone.
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteCustomer}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{deleting ? "Deleting..." : "Yes, Delete Customer"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <EditInvoiceModal
        isOpen={!!editingInvoice}
        onClose={() => setEditingInvoice(null)}
        invoice={editingInvoice}
        onSaved={() => {
          fetchProfile(selectedMonth);
        }}
        onNotify={(msg) => {
          toast(msg, "success");
        }}
      />

      {deletingInvoice && (
        <div
          onClick={() => setDeletingInvoice(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-sm w-full p-5 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">Delete Invoice?</h3>
                <p className="text-xs text-stone-600 mt-1">
                  This removes{" "}
                  <strong className="font-mono">{deletingInvoice.invoice_number}</strong> from{" "}
                  <strong>{customer.name}</strong>&apos;s billing history, dashboard, and all monthly
                  reports.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingInvoice(null)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingInvoice}
                onClick={async () => {
                  setIsDeletingInvoice(true);
                  try {
                    const res = await fetch(`/api/invoices/${deletingInvoice.id}`, {
                      method: "DELETE",
                    });
                    if (res.ok) {
                      setDeletingInvoice(null);
                      toast(`Invoice ${deletingInvoice.invoice_number} deleted.`, "success");
                      fetchProfile(selectedMonth);
                    } else {
                      toast("Failed to delete invoice.", "error");
                    }
                  } finally {
                    setIsDeletingInvoice(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {isDeletingInvoice && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
