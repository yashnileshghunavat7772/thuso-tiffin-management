"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Calculator,
  Receipt,
  CheckCircle2,
  AlertCircle,
  FileText,
  ArrowRight,
  Sparkles,
  MessageSquare,
  Download,
  Zap,
  CalendarRange,
  Search,
  Utensils,
  Plus,
  Trash2,
  User,
  Phone,
  ChefHat,
  UserPlus,
  X,
} from "lucide-react";
import { BusinessSettings, Customer, Invoice, Subscription } from "@/types";
import { formatCurrency, formatDate, getTodayDateIST, cn } from "@/lib/utils";
import {
  computeBillingPeriod,
  formatBillingCycleBadge,
  formatBillingCycleLabel,
  shiftIsoDate,
} from "@/lib/billingCycle";
import { downloadInvoicePdf } from "@/lib/pdfGenerator";
import WhatsAppShareModal from "@/components/WhatsAppShareModal";
import MonthlyBillingChecklist from "@/components/MonthlyBillingChecklist";
import SearchInput from "@/components/ui/SearchInput";
import AnimatedSelect from "@/components/ui/AnimatedSelect";

type BillingMode = "quick" | "auto" | "catering";

export default function BillingEnginePage() {
  const todayIso = useMemo(() => getTodayDateIST(), []);
  const currentMonthIso = useMemo(() => todayIso.slice(0, 7), [todayIso]);

  const [billingMode, setBillingMode] = useState<BillingMode>("quick");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [customerSearch, setCustomerSearch] = useState<string>("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [customerSub, setCustomerSub] = useState<Subscription | null>(null);
  const [loadingSub, setLoadingSub] = useState<boolean>(false);

  // Common Billing Fields
  const [billingMonth, setBillingMonth] = useState<string>(currentMonthIso);
  const [billingCycleHalf, setBillingCycleHalf] = useState<1 | 2>(() =>
    parseInt(todayIso.slice(8, 10), 10) <= 15 ? 1 : 2
  );
  const [weeklyAnchorDate, setWeeklyAnchorDate] = useState<string>(todayIso);
  const [autoPeriodStart, setAutoPeriodStart] = useState<string>(`${currentMonthIso}-01`);
  const [autoPeriodEnd, setAutoPeriodEnd] = useState<string>(todayIso);
  const [billDateMode, setBillDateMode] = useState<"today" | "custom">("today");
  const [customBillDate, setCustomBillDate] = useState<string>(todayIso);
  const [discount, setDiscount] = useState<number>(0);
  const [orderType, setOrderType] = useState<string>("Daily Tiffin");
  const [deliveryCharges, setDeliveryCharges] = useState<number>(0);
  const [gstPercent, setGstPercent] = useState<number>(0);
  const [advancePaid, setAdvancePaid] = useState<number>(0);
  const [notes, setNotes] = useState<string>("");

  // Quick Bill (Direct Tiffin Count & From-To Date) Fields
  const [fromDate, setFromDate] = useState<string>(`${currentMonthIso}-01`);
  const [toDate, setToDate] = useState<string>(todayIso);
  const [quickTiffinLabel, setQuickTiffinLabel] = useState<string>("Lunch Tiffins");
  const [quickLunchCount, setQuickLunchCount] = useState<number>(0);
  const [quickLunchRate, setQuickLunchRate] = useState<number>(60);
  const [quickDinnerCount, setQuickDinnerCount] = useState<number>(0);
  const [quickDinnerRate, setQuickDinnerRate] = useState<number>(60);
  const [quickExtraCount, setQuickExtraCount] = useState<number>(0);
  const [quickExtraRate, setQuickExtraRate] = useState<number>(70);

  // Catering Business Bill Fields
  const [cateringSearch, setCateringSearch] = useState<string>("");
  const [cateringSelectedCustomerId, setCateringSelectedCustomerId] = useState<string>("");
  const [cateringChoiceMode, setCateringChoiceMode] = useState<
    "add_to_customers" | "bill_only" | null
  >(null);
  const [cateringConfirmOpen, setCateringConfirmOpen] = useState<boolean>(false);
  const [cateringName, setCateringName] = useState<string>("");
  const [cateringPhone, setCateringPhone] = useState<string>("");
  const [cateringDate, setCateringDate] = useState<string>(todayIso);
  const [cateringAddress, setCateringAddress] = useState<string>("");
  const [cateringItems, setCateringItems] = useState<
    Array<{ description: string; quantity: number; unit: string; unit_price: number }>
  >([{ description: "", quantity: 1, unit: "", unit_price: 0 }]);

  // Status & Sharing States
  const [loading, setLoading] = useState<boolean>(false);
  const [successInvoiceId, setSuccessInvoiceId] = useState<string | null>(null);
  const [generatedInvoice, setGeneratedInvoice] = useState<Invoice | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(false);
  const [shareModalMode, setShareModalMode] = useState<"text" | "pdf">("text");
  const [shareModalInvoice, setShareModalInvoice] = useState<Invoice | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 5000);
  };

  useEffect(() => {
    Promise.all([
      fetch("/api/customers", { cache: "no-store" }).then((res) => res.json()),
      fetch("/api/settings", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([custData, setData]) => {
        const list = Array.isArray(custData) ? custData : [];
        setCustomers(list);
        if (list.length > 0) setSelectedCustomerId(list[0].id);
        if (setData) setSettings(setData);
      })
      .catch(console.error);
  }, []);

  // Load selected customer's subscription rates automatically
  useEffect(() => {
    if (!selectedCustomerId) {
      setCustomerSub(null);
      return;
    }
    setLoadingSub(true);
    fetch(`/api/customers/${selectedCustomerId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const sub: Subscription | null = data?.subscription || null;
        setCustomerSub(sub);
        if (sub) {
          setQuickLunchRate(sub.lunch_rate || 60);
          setQuickDinnerRate(sub.dinner_rate || 60);
          setQuickExtraRate(sub.extra_meal_rate || 70);
        } else {
          setQuickLunchRate(60);
          setQuickDinnerRate(60);
          setQuickExtraRate(70);
        }
      })
      .catch(console.error)
      .finally(() => setLoadingSub(false));
  }, [selectedCustomerId]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => c.id === selectedCustomerId) || null,
    [customers, selectedCustomerId]
  );
  const isSelectedCorporate = selectedCustomer?.customer_type === "corporate";
  const selectedBillingCycle = isSelectedCorporate
    ? selectedCustomer?.billing_cycle || "monthly"
    : "monthly";
  const selectedBillingCycleDay = isSelectedCorporate
    ? selectedCustomer?.billing_cycle_day || 1
    : 1;
  const effectiveDueDays =
    isSelectedCorporate && selectedCustomer?.payment_terms_days
      ? selectedCustomer.payment_terms_days
      : Number(settings?.due_days_after_issue ?? 7);

  // Sync Auto & Quick period dates automatically whenever customer or cycle selector changes
  useEffect(() => {
    if (!selectedCustomer) return;
    if (isSelectedCorporate) {
      const computed = computeBillingPeriod({
        billingCycle: selectedBillingCycle,
        billingCycleDay: selectedBillingCycleDay,
        billingMonth:
          selectedBillingCycle === "weekly" ? undefined : billingMonth,
        referenceDate:
          selectedBillingCycle === "weekly" ? weeklyAnchorDate : todayIso,
        half: selectedBillingCycle === "biweekly" ? billingCycleHalf : undefined,
      });
      setAutoPeriodStart(computed.periodStart);
      setAutoPeriodEnd(computed.periodEnd);
      setFromDate(computed.periodStart);
      setToDate(computed.periodEnd);
      if (selectedBillingCycle === "weekly" && computed.billingMonth !== billingMonth) {
        setBillingMonth(computed.billingMonth);
      }
    } else {
      const computed = computeBillingPeriod({
        billingCycle: "monthly",
        billingMonth,
      });
      setAutoPeriodStart(computed.periodStart);
      setAutoPeriodEnd(computed.periodEnd);
    }
  }, [
    selectedCustomer?.id,
    isSelectedCorporate,
    selectedBillingCycle,
    selectedBillingCycleDay,
    billingMonth,
    billingCycleHalf,
    weeklyAnchorDate,
    todayIso,
  ]);

  // When switching to a new corporate customer, snap to that company's active cycle
  useEffect(() => {
    if (!selectedCustomer || selectedCustomer.customer_type !== "corporate") return;
    const active = computeBillingPeriod({
      billingCycle: selectedCustomer.billing_cycle || "monthly",
      billingCycleDay: selectedCustomer.billing_cycle_day || 1,
      referenceDate: todayIso,
    });
    setBillingMonth(active.billingMonth);
    if (active.half) setBillingCycleHalf(active.half);
    setWeeklyAnchorDate(todayIso);
    setAutoPeriodStart(active.periodStart);
    setAutoPeriodEnd(active.periodEnd);
    setFromDate(active.periodStart);
    setToDate(active.periodEnd);
  }, [selectedCustomer?.id, todayIso]);

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.customer_number.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  // Keep selectedCustomerId synced when search intentionally filters to exactly 1 match or clears selection
  useEffect(() => {
    if (!selectedCustomerId && filteredCustomers.length > 0) {
      setSelectedCustomerId(filteredCustomers[0].id);
    } else if (filteredCustomers.length === 1 && filteredCustomers[0].id !== selectedCustomerId) {
      setSelectedCustomerId(filteredCustomers[0].id);
    }
  }, [filteredCustomers, selectedCustomerId]);

  // Catering customer search & exact existing customer detection
  const cateringSearchMatches = useMemo(() => {
    const q = cateringSearch.trim().toLowerCase();
    if (!q) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.customer_number.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [customers, cateringSearch]);

  const linkedCateringCustomer = useMemo(() => {
    if (cateringSelectedCustomerId) {
      return customers.find((c) => c.id === cateringSelectedCustomerId) || null;
    }
    const cleanName = cateringName.trim().toLowerCase();
    const cleanPhone = cateringPhone.replace(/[^0-9]/g, "").slice(-10);
    if (!cleanName || cleanPhone.length < 10) return null;
    return (
      customers.find(
        (c) =>
          c.name.trim().toLowerCase() === cleanName &&
          (c.phone || "").replace(/[^0-9]/g, "").slice(-10) === cleanPhone
      ) || null
    );
  }, [customers, cateringSelectedCustomerId, cateringName, cateringPhone]);

  const submitCateringInvoice = async (
    chosenMode: "existing" | "add_to_customers" | "bill_only",
    validCateringItems: Array<{ description: string; quantity: number; unit: string; unit_price: number }>
  ) => {
    setLoading(true);
    setError(null);
    setSuccessInvoiceId(null);
    setGeneratedInvoice(null);
    try {
      const eventDate = cateringDate || todayIso;
      const payload = {
        mode: "catering" as const,
        ...(chosenMode === "existing" && linkedCateringCustomer
          ? { customerId: linkedCateringCustomer.id }
          : {}),
        cateringCustomerMode: chosenMode,
        cateringCustomerName: cateringName.trim(),
        cateringCustomerPhone: cateringPhone.trim(),
        cateringAddress: cateringAddress.trim() || undefined,
        billingMonth: eventDate.slice(0, 7) || billingMonth,
        invoiceDate: billDateMode === "today" ? todayIso : customBillDate || todayIso,
        periodStart: eventDate,
        periodEnd: eventDate,
        orderType: orderType === "Daily Tiffin" ? "Catering Order" : orderType,
        discount: Number(discount) || 0,
        deliveryCharges: Number(deliveryCharges) || 0,
        gstPercent: Number(gstPercent) || 0,
        advancePaid: Number(advancePaid) || 0,
        customItems: validCateringItems.map((it) => ({
          description: it.description.trim(),
          quantity: Number(it.quantity) || 1,
          unit: it.unit.trim() || undefined,
          unit_price: Number(it.unit_price) || 0,
        })),
        notes: notes.trim() || undefined,
      };

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const inv = await res.json();
        setSuccessInvoiceId(inv.id);
        setGeneratedInvoice(inv);
        if (chosenMode === "add_to_customers") {
          fetch("/api/customers", { cache: "no-store" })
            .then((r) => r.json())
            .then((list) => {
              if (Array.isArray(list)) setCustomers(list);
            })
            .catch(() => {});
          showToast(`Added ${cateringName.trim()} to Customer List & generated ${inv.invoice_number}!`);
        } else {
          showToast(`Catering Bill ${inv.invoice_number} created for ${cateringName.trim()}!`);
        }
      } else {
        const err = await res.json();
        setError(err.error || "Failed to generate catering invoice");
      }
    } catch (err: any) {
      setError(err.message || "Failed to generate catering invoice");
    } finally {
      setLoading(false);
    }
  };

  // Optional extra items for catering / party orders
  const [extraItems, setExtraItems] = useState<
    Array<{ description: string; quantity: number; unit: string; unit_price: number }>
  >([]);

  const addExtraItem = () => {
    setExtraItems([
      ...extraItems,
      { description: "", quantity: 1, unit: "pcs", unit_price: 0 },
    ]);
  };

  const removeExtraItem = (index: number) => {
    setExtraItems(extraItems.filter((_, i) => i !== index));
  };

  const updateExtraItem = (
    index: number,
    field: "description" | "quantity" | "unit" | "unit_price",
    val: any
  ) => {
    const updated = [...extraItems];
    updated[index] = { ...updated[index], [field]: val };
    setExtraItems(updated);
  };

  const handleFromDateChange = (val: string) => {
    setFromDate(val);
    if (val && val.length >= 7) {
      setBillingMonth(val.slice(0, 7));
    }
  };

  // Calculate date span in days for Quick Bill preview
  const periodDaysCount = useMemo(() => {
    if (!fromDate || !toDate) return 0;
    const start = new Date(fromDate);
    const end = new Date(toDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return 0;
    return Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }, [fromDate, toDate]);

  // Live Quick Bill Preview Calculations
  const quickPreview = useMemo(() => {
    const lunchTotal = (Number(quickLunchCount) || 0) * (Number(quickLunchRate) || 0);
    const dinnerTotal = (Number(quickDinnerCount) || 0) * (Number(quickDinnerRate) || 0);
    const extraTotal = (Number(quickExtraCount) || 0) * (Number(quickExtraRate) || 0);
    const customTotal = extraItems.reduce(
      (sum, it) =>
        it.description.trim() && it.quantity > 0 && it.unit_price > 0
          ? sum + it.quantity * it.unit_price
          : sum,
      0
    );
    const subtotal = lunchTotal + dinnerTotal + extraTotal + customTotal;
    const afterDiscount = Math.max(0, subtotal - (Number(discount) || 0) + (Number(deliveryCharges) || 0));
    const gstAmt = (Number(gstPercent) || 0) > 0 ? (afterDiscount * Number(gstPercent)) / 100 : 0;
    const grandTotal = Math.round((afterDiscount + gstAmt) * 100) / 100;
    const paid = Math.min(Number(advancePaid) || 0, grandTotal);
    const balanceDue = Math.max(0, Math.round((grandTotal - paid) * 100) / 100);
    const totalTiffins =
      (Number(quickLunchCount) || 0) +
      (Number(quickDinnerCount) || 0) +
      (Number(quickExtraCount) || 0);

    return {
      lunchTotal,
      dinnerTotal,
      extraTotal,
      customTotal,
      subtotal,
      gstAmt,
      grandTotal,
      balanceDue,
      totalTiffins,
    };
  }, [
    quickLunchCount,
    quickLunchRate,
    quickDinnerCount,
    quickDinnerRate,
    quickExtraCount,
    quickExtraRate,
    extraItems,
    discount,
    deliveryCharges,
    gstPercent,
    advancePaid,
  ]);

  const addCateringItem = () => {
    setCateringItems([
      ...cateringItems,
      { description: "", quantity: 1, unit: "", unit_price: 0 },
    ]);
  };

  const removeCateringItem = (index: number) => {
    if (cateringItems.length <= 1) {
      setCateringItems([{ description: "", quantity: 1, unit: "", unit_price: 0 }]);
      return;
    }
    setCateringItems(cateringItems.filter((_, i) => i !== index));
  };

  const updateCateringItem = (
    index: number,
    field: "description" | "quantity" | "unit" | "unit_price",
    val: any
  ) => {
    const updated = [...cateringItems];
    updated[index] = { ...updated[index], [field]: val };
    setCateringItems(updated);
  };

  const cateringPreview = useMemo(() => {
    const validRows = cateringItems.filter(
      (it) => it.description.trim() && (Number(it.quantity) || 0) > 0 && (Number(it.unit_price) || 0) > 0
    );
    const subtotal = validRows.reduce(
      (sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0),
      0
    );
    const afterDiscount = Math.max(0, subtotal - (Number(discount) || 0) + (Number(deliveryCharges) || 0));
    const gstAmt = (Number(gstPercent) || 0) > 0 ? (afterDiscount * Number(gstPercent)) / 100 : 0;
    const grandTotal = Math.round((afterDiscount + gstAmt) * 100) / 100;
    const paid = Math.min(Number(advancePaid) || 0, grandTotal);
    const balanceDue = Math.max(0, Math.round((grandTotal - paid) * 100) / 100);
    const totalQty = validRows.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0);

    return {
      itemCount: validRows.length,
      totalQty,
      subtotal,
      gstAmt,
      grandTotal,
      balanceDue,
    };
  }, [cateringItems, discount, deliveryCharges, gstPercent, advancePaid]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (billingMode !== "catering" && !selectedCustomerId) return;
    setLoading(true);
    setError(null);
    setSuccessInvoiceId(null);
    setGeneratedInvoice(null);

    try {
      const validCustomItems = extraItems.filter(
        (it) => it.description.trim() && it.quantity > 0 && it.unit_price > 0
      );

      if (billingMode === "catering") {
        if (!cateringName.trim()) {
          setError("Please enter the customer's name for the Catering Bill.");
          setLoading(false);
          return;
        }
        if (!cateringPhone.trim() || cateringPhone.replace(/[^0-9]/g, "").length < 10) {
          setError("Please enter a valid 10-digit mobile number for the customer.");
          setLoading(false);
          return;
        }
        const validCateringItems = cateringItems.filter(
          (it) => it.description.trim() && (Number(it.quantity) || 0) > 0 && (Number(it.unit_price) || 0) > 0
        );
        if (validCateringItems.length === 0) {
          setError("Please add at least 1 catering item with item name, quantity, and price.");
          setLoading(false);
          return;
        }

        if (linkedCateringCustomer) {
          setLoading(false);
          await submitCateringInvoice("existing", validCateringItems);
          return;
        }

        if (!cateringChoiceMode) {
          setLoading(false);
          setCateringConfirmOpen(true);
          return;
        }

        setLoading(false);
        await submitCateringInvoice(cateringChoiceMode, validCateringItems);
        return;
      }

      if (billingMode === "quick") {
        if (!fromDate || !toDate) {
          setError("Please select both From Date and To Date for Quick Tiffin Bill.");
          setLoading(false);
          return;
        }
        if (fromDate > toDate) {
          setError("From Date cannot be after To Date.");
          setLoading(false);
          return;
        }
        if (quickPreview.totalTiffins <= 0 && validCustomItems.length === 0) {
          setError("Please enter the number of tiffins taken (Lunch, Dinner, or Extra) or add a custom item.");
          setLoading(false);
          return;
        }
      }

      if (billingMode === "auto" && autoPeriodStart && autoPeriodEnd && autoPeriodStart > autoPeriodEnd) {
        setError("Billing cycle From Date cannot be after To Date.");
        setLoading(false);
        return;
      }

      const payload =
        billingMode === "quick"
          ? {
              customerId: selectedCustomerId,
              billingMonth: fromDate.slice(0, 7) || billingMonth,
              invoiceDate: billDateMode === "today" ? todayIso : customBillDate || todayIso,
              mode: "quick",
              periodStart: fromDate,
              periodEnd: toDate,
              quickTiffinLabel: quickTiffinLabel.trim() || "Lunch Tiffins",
              quickLunchCount: Number(quickLunchCount) || 0,
              quickLunchRate: Number(quickLunchRate) || 0,
              quickDinnerCount: Number(quickDinnerCount) || 0,
              quickDinnerRate: Number(quickDinnerRate) || 0,
              quickExtraCount: Number(quickExtraCount) || 0,
              quickExtraRate: Number(quickExtraRate) || 0,
              orderType,
              discount: Number(discount) || 0,
              deliveryCharges: Number(deliveryCharges) || 0,
              gstPercent: Number(gstPercent) || 0,
              advancePaid: Number(advancePaid) || 0,
              customItems: validCustomItems,
              notes,
            }
          : {
              customerId: selectedCustomerId,
              billingMonth:
                isSelectedCorporate && selectedBillingCycle === "weekly"
                  ? autoPeriodEnd.slice(0, 7) || billingMonth
                  : billingMonth,
              periodStart: autoPeriodStart,
              periodEnd: autoPeriodEnd,
              billingCycleHalf:
                isSelectedCorporate && selectedBillingCycle === "biweekly"
                  ? billingCycleHalf
                  : undefined,
              invoiceDate: billDateMode === "today" ? todayIso : customBillDate || todayIso,
              mode: "auto",
              orderType,
              discount: Number(discount) || 0,
              deliveryCharges: Number(deliveryCharges) || 0,
              gstPercent: Number(gstPercent) || 0,
              advancePaid: Number(advancePaid) || 0,
              customItems: validCustomItems,
              notes,
            };

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const inv = await res.json();
        setSuccessInvoiceId(inv.id);
        setGeneratedInvoice(inv);
        showToast(
          billingMode === "quick"
            ? `Quick Bill ${inv.invoice_number} created successfully!`
            : `Monthly Bill ${inv.invoice_number} generated successfully!`
        );
      } else {
        const err = await res.json();
        setError(err.error || "Failed to generate invoice");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Billing Engine</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Create a Quick Tiffin Bill, auto-generate Monthly Tiffin Invoices, or create custom Catering Business bills.
        </p>
      </div>

      {/* Mode Switcher Tabs: Three Distinct Sections */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => {
            setBillingMode("quick");
            if (orderType === "Catering Order") setOrderType("Daily Tiffin");
            setError(null);
          }}
          className={cn(
            "text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3",
            billingMode === "quick"
              ? "border-thuso-600 bg-thuso-50/70 shadow-sm"
              : "border-stone-200 bg-white hover:border-stone-300"
          )}
        >
          <div
            className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
              billingMode === "quick"
                ? "bg-thuso-600 text-white"
                : "bg-stone-100 text-stone-600"
            )}
          >
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-sm text-stone-900">Quick Tiffin Bill</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 uppercase tracking-wider">
                Direct
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              Enter number of tiffins taken &amp; From–To dates for an instant bill.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setBillingMode("auto");
            if (orderType === "Catering Order") setOrderType("Daily Tiffin");
            setError(null);
          }}
          className={cn(
            "text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3",
            billingMode === "auto"
              ? "border-thuso-600 bg-thuso-50/70 shadow-sm"
              : "border-stone-200 bg-white hover:border-stone-300"
          )}
        >
          <div
            className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
              billingMode === "auto"
                ? "bg-thuso-600 text-white"
                : "bg-stone-100 text-stone-600"
            )}
          >
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-sm text-stone-900">Auto Monthly Bill</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 uppercase tracking-wider">
                Register
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              Auto-calculate monthly invoice totals from marked delivery records.
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setBillingMode("catering");
            setOrderType("Catering Order");
            setError(null);
          }}
          className={cn(
            "text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3",
            billingMode === "catering"
              ? "border-amber-600 bg-amber-50/70 shadow-sm"
              : "border-stone-200 bg-white hover:border-stone-300"
          )}
        >
          <div
            className={cn(
              "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
              billingMode === "catering"
                ? "bg-amber-600 text-white"
                : "bg-stone-100 text-stone-600"
            )}
          >
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="font-bold text-sm text-stone-900">Catering Bill</span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 uppercase tracking-wider">
                Events
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              Add customer name, mobile no., items taken, quantity &amp; item price.
            </p>
          </div>
        </button>
      </div>

      {toastMessage && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
          <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {successInvoiceId && generatedInvoice && (
        <div className="p-5 sm:p-6 rounded-2xl bg-emerald-50 border-2 border-emerald-300 text-emerald-950 space-y-4 shadow-sm animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200/80 pb-3.5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
              <div>
                <h2 className="font-extrabold text-sm sm:text-base text-emerald-950">
                  Bill Generated Successfully!
                </h2>
                <p className="text-xs text-emerald-800">
                  Invoice <span className="font-bold">{generatedInvoice.invoice_number}</span> for{" "}
                  <span className="font-bold">{generatedInvoice.customer?.name}</span> (
                  {generatedInvoice.period_start} to {generatedInvoice.period_end})
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <div className="text-xs text-emerald-800 font-semibold">Total Bill Amount</div>
              <div className="text-lg font-black text-emerald-950">
                {formatCurrency(generatedInvoice.total_amount)}
              </div>
            </div>
          </div>

          {/* Dual WhatsApp Sharing Options */}
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 mb-2">
              Share Bill with Customer:
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShareModalInvoice(null);
                  setShareModalMode("text");
                  setShareModalOpen(true);
                }}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all hover:shadow"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Share Bill Text on WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShareModalInvoice(null);
                  setShareModalMode("pdf");
                  setShareModalOpen(true);
                }}
                className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#181c24] hover:bg-black text-[#e5a93c] border border-stone-800 font-bold text-xs shadow-sm transition-all hover:shadow"
              >
                <FileText className="w-4 h-4 text-[#e5a93c]" />
                <span>Share Bill PDF on WhatsApp</span>
              </button>
            </div>
          </div>

          {/* Quick Actions (Download PDF & Full View) */}
          <div className="pt-2 flex flex-wrap items-center gap-2.5 border-t border-emerald-200/80">
            <button
              type="button"
              onClick={() => {
                downloadInvoicePdf(generatedInvoice, settings);
                showToast(`Downloaded Thuso_Invoice_${generatedInvoice.invoice_number}.pdf`);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-900 font-semibold text-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-700" />
              <span>Download PDF</span>
            </button>

            <Link
              href={`/admin/invoices/${successInvoiceId}`}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-bold transition-all shadow-2xs"
            >
              <span>View &amp; Print Bill</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/admin/invoices"
              className="text-xs font-semibold text-emerald-800 hover:underline ml-auto"
            >
              View all invoices →
            </Link>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div id="billing-form-card" className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs">
        <form onSubmit={handleGenerate} className="space-y-5">
          {/* Customer Selector (Quick & Auto Modes) */}
          {billingMode !== "catering" ? (
            <div className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Find Customer
                  </label>
                  <SearchInput
                    value={customerSearch}
                    onChange={setCustomerSearch}
                    placeholder="Filter by name, phone, or THU-ID..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Select Customer * ({filteredCustomers.length})
                  </label>
                  <AnimatedSelect
                    value={selectedCustomerId}
                    onChange={(val) => setSelectedCustomerId(val)}
                    ariaLabel="Select customer for billing"
                    className="w-full"
                    menuClassName="max-w-full"
                    placeholder="No matching customer"
                    tone={isSelectedCorporate ? "indigo" : "default"}
                    options={filteredCustomers.map((c) => ({
                      value: c.id,
                      label: `${c.name} (${c.customer_number})`,
                      badge: c.customer_type === "corporate" ? "Corp" : c.phone,
                    }))}
                  />
                </div>
              </div>

              {selectedCustomerId && (
                <div className="px-3.5 py-2.5 rounded-xl bg-stone-50 border border-stone-200/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-600">
                  {loadingSub ? (
                    <span>Loading customer meal plan...</span>
                  ) : isSelectedCorporate ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded-md">
                          Corporate
                        </span>
                        <span className="font-semibold text-stone-800">
                          Cycle:{" "}
                          <strong className="text-amber-800">
                            {formatBillingCycleBadge(
                              selectedBillingCycle,
                              selectedBillingCycleDay,
                              selectedCustomer?.payment_terms_days
                            )}
                          </strong>
                        </span>
                        <Link
                          href={`/admin/customers/${selectedCustomerId}`}
                          className="text-thuso-700 font-semibold hover:underline"
                        >
                          Edit Cycle →
                        </Link>
                      </div>
                      <Link
                        href={`/admin/customers/${selectedCustomerId}?tab=menu`}
                        className="text-indigo-700 font-semibold hover:underline"
                      >
                        Rates managed in Company Menu →
                      </Link>
                    </>
                  ) : customerSub ? (
                    <>
                      <span>
                        Plan: <strong className="text-stone-900">{customerSub.plan_name}</strong> ({customerSub.billing_type === "fixed_monthly" ? "Fixed Monthly" : "Per Tiffin"})
                      </span>
                      <span className="font-mono text-stone-800">
                        Lunch: ₹{customerSub.lunch_rate} • Dinner: ₹{customerSub.dinner_rate} • Extra: ₹{customerSub.extra_meal_rate}
                      </span>
                    </>
                  ) : (
                    <span>Default Rates: Lunch ₹60 • Dinner ₹60 • Extra ₹70</span>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* SECTION C: CATERING BUSINESS BILL */
            <div className="space-y-5">
              {/* Catering Customer Search & Details */}
              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-stone-900">
                    <ChefHat className="w-4 h-4 text-amber-700" />
                    <span>Catering Customer Details</span>
                  </div>
                  {linkedCateringCustomer && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        From Customer List: {linkedCateringCustomer.customer_number}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCateringSelectedCustomerId("");
                          setCateringSearch("");
                          setCateringChoiceMode(null);
                        }}
                        className="ml-1 text-emerald-900 hover:text-rose-700"
                        title="Unlink existing customer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Search From Customer List */}
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold text-stone-700">
                    Search Customer from Customer List
                  </label>
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={cateringSearch}
                      onChange={(e) => setCateringSearch(e.target.value)}
                      placeholder="Search existing customer by name, mobile, or THU-ID..."
                      className="w-full pl-8 pr-8 py-2 rounded-xl border border-amber-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-amber-600"
                    />
                    {cateringSearch && (
                      <button
                        type="button"
                        onClick={() => setCateringSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {cateringSearch.trim() && (
                    <div className="bg-white rounded-xl border border-amber-200 shadow-sm overflow-hidden divide-y divide-stone-100">
                      {cateringSearchMatches.length > 0 ? (
                        cateringSearchMatches.map((cust) => (
                          <button
                            key={cust.id}
                            type="button"
                            onClick={() => {
                              setCateringSelectedCustomerId(cust.id);
                              setCateringName(cust.name);
                              setCateringPhone(cust.phone);
                              setCateringAddress(cust.address || "");
                              setCateringSearch("");
                              setCateringChoiceMode(null);
                            }}
                            className="w-full px-3 py-2 text-left flex items-center justify-between hover:bg-amber-50 transition-colors text-xs"
                          >
                            <div>
                              <span className="font-bold text-stone-900">{cust.name}</span>
                              <span className="text-stone-500 ml-2 font-mono text-[11px]">
                                ({cust.customer_number})
                              </span>
                            </div>
                            <span className="text-stone-600 font-mono text-[11px]">
                              {cust.phone}
                            </span>
                          </button>
                        ))
                      ) : (
                        <div className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-amber-50/60 text-xs">
                          <span className="text-stone-700 font-medium">
                            &ldquo;{cateringSearch.trim()}&rdquo; is not in your Customer List.
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const q = cateringSearch.trim();
                                if (/^\d{6,}$/.test(q.replace(/\s+/g, ""))) {
                                  setCateringPhone(q);
                                } else {
                                  setCateringName(q);
                                }
                                setCateringSelectedCustomerId("");
                                setCateringChoiceMode("add_to_customers");
                                setCateringSearch("");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px]"
                            >
                              + Add to Customer List
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const q = cateringSearch.trim();
                                if (/^\d{6,}$/.test(q.replace(/\s+/g, ""))) {
                                  setCateringPhone(q);
                                } else {
                                  setCateringName(q);
                                }
                                setCateringSelectedCustomerId("");
                                setCateringChoiceMode("bill_only");
                                setCateringSearch("");
                              }}
                              className="px-2.5 py-1 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 font-semibold text-[11px]"
                            >
                              Bill Only (Don&apos;t Add)
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Customer Name *
                    </label>
                    <div className="relative">
                      <User className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={cateringName}
                        onChange={(e) => {
                          setCateringName(e.target.value);
                          setCateringSelectedCustomerId("");
                        }}
                        placeholder="Enter customer full name"
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-amber-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Mobile Number *
                    </label>
                    <div className="relative">
                      <Phone className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        required
                        value={cateringPhone}
                        onChange={(e) => {
                          setCateringPhone(e.target.value);
                          setCateringSelectedCustomerId("");
                        }}
                        placeholder="e.g. 9876543210"
                        className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-amber-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Event / Order Date
                    </label>
                    <input
                      type="date"
                      value={cateringDate}
                      onChange={(e) => setCateringDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-amber-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                      Venue / Address (Optional)
                    </label>
                    <input
                      type="text"
                      value={cateringAddress}
                      onChange={(e) => setCateringAddress(e.target.value)}
                      placeholder="e.g. Lohegaon / Event Hall"
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-amber-600"
                    />
                  </div>
                </div>

                {/* Explicit Prompt for Non-Roster Customer */}
                {!linkedCateringCustomer && (cateringName.trim() || cateringPhone.trim()) && (
                  <div className="p-3 rounded-xl bg-white border border-amber-300 space-y-2">
                    <div className="text-xs font-bold text-stone-800">
                      This customer is not in your Customer Section. Would you like to add them?
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCateringChoiceMode("add_to_customers")}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                          cateringChoiceMode === "add_to_customers"
                            ? "bg-amber-600 text-white border-amber-600 shadow-xs"
                            : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-amber-50"
                        )}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>Add to Customer List &amp; Make Bill</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setCateringChoiceMode("bill_only")}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all",
                          cateringChoiceMode === "bill_only"
                            ? "bg-stone-900 text-amber-300 border-stone-900 shadow-xs"
                            : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100"
                        )}
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>Make Bill Only (Don&apos;t Add to Customers)</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Catering Items Taken */}
              <div className="p-4 rounded-2xl bg-stone-50/80 border border-stone-200/90 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-stone-900">
                    <Utensils className="w-4 h-4 text-amber-600" />
                    <span>Items Taken (Item, Quantity &amp; Price)</span>
                  </div>
                  <button
                    type="button"
                    onClick={addCateringItem}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-2xs transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {cateringItems.map((item, idx) => {
                    const rowAmount = (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
                    return (
                      <div
                        key={idx}
                        className="grid grid-cols-12 gap-2.5 items-end bg-white p-3 rounded-xl border border-stone-200/80"
                      >
                        <div className="col-span-12 sm:col-span-5">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                            Item Name *
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Veg Biryani, Paneer Masala, Sweet"
                            value={item.description}
                            onChange={(e) => updateCateringItem(idx, "description", e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-800 focus:outline-none focus:border-amber-600"
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                            Qty *
                          </label>
                          <input
                            type="number"
                            min="1"
                            step="any"
                            value={item.quantity}
                            onChange={(e) =>
                              updateCateringItem(idx, "quantity", Math.max(0, parseFloat(e.target.value) || 0))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-center focus:outline-none focus:border-amber-600"
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-2">
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                            Price (₹) *
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.unit_price}
                            onChange={(e) =>
                              updateCateringItem(idx, "unit_price", Math.max(0, parseFloat(e.target.value) || 0))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-mono text-right focus:outline-none focus:border-amber-600"
                          />
                        </div>

                        <div className="col-span-4 sm:col-span-3 flex items-center justify-end gap-2 pb-1">
                          <div className="text-right">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                              Amount
                            </div>
                            <div className="text-xs sm:text-sm font-extrabold font-mono text-stone-900">
                              {formatCurrency(rowAmount)}
                            </div>
                          </div>
                          {cateringItems.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeCateringItem(idx)}
                              className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition-colors"
                              title="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* SECTION A: QUICK TIFFIN BILL (DIRECT ENTRY) */}
          {billingMode === "quick" && (
            <div className="space-y-5 pt-2 border-t border-stone-100">
              {/* From Date & To Date */}
              <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200/80 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-bold text-stone-900">
                    <CalendarRange className="w-4 h-4 text-amber-700" />
                    <span>Tiffin Period (From Date → To Date)</span>
                  </div>
                  {periodDaysCount > 0 && (
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900">
                      {periodDaysCount} {periodDaysCount === 1 ? "day" : "days"}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      From Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={fromDate}
                      onChange={(e) => handleFromDateChange(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      To Date *
                    </label>
                    <input
                      type="date"
                      required
                      value={toDate}
                      onChange={(e) => setToDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                      Billing Month
                    </label>
                    <input
                      type="month"
                      required
                      value={billingMonth}
                      onChange={(e) => setBillingMonth(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                </div>
              </div>

              {/* Number of Tiffins Taken */}
              <div className="p-4 rounded-2xl bg-stone-50/80 border border-stone-200/90 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-stone-900">
                    <Utensils className="w-4 h-4 text-thuso-600" />
                    <span>Enter Number of Tiffins Taken</span>
                  </div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-thuso-100 text-thuso-800">
                    Total Tiffins: {quickPreview.totalTiffins}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {/* Lunch / Regular Tiffins */}
                  <div className="grid grid-cols-12 gap-2.5 items-center bg-white p-3 rounded-xl border border-stone-200/80">
                    <div className="col-span-12 sm:col-span-5">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                        Tiffin Label (Lunch / Regular)
                      </label>
                      <input
                        type="text"
                        value={quickTiffinLabel}
                        onChange={(e) => setQuickTiffinLabel(e.target.value)}
                        placeholder="Lunch Tiffins"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-semibold text-stone-800 focus:outline-none focus:border-thuso-600"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                        No. Taken
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={quickLunchCount}
                        onChange={(e) => setQuickLunchCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-center focus:outline-none focus:border-thuso-600"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                        Rate (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={quickLunchRate}
                        onChange={(e) => setQuickLunchRate(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-mono text-right focus:outline-none focus:border-thuso-600"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-3 text-right">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                        Amount
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold font-mono text-stone-900">
                        {formatCurrency(quickPreview.lunchTotal)}
                      </div>
                    </div>
                  </div>

                  {/* Dinner Tiffins */}
                  <div className="grid grid-cols-12 gap-2.5 items-center bg-white p-3 rounded-xl border border-stone-200/80">
                    <div className="col-span-12 sm:col-span-5">
                      <div className="text-xs font-bold text-stone-800">Dinner Tiffins</div>
                      <div className="text-[11px] text-stone-400">Evening meal tiffins taken</div>
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1 sm:hidden">
                        No. Taken
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={quickDinnerCount}
                        onChange={(e) => setQuickDinnerCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-center focus:outline-none focus:border-thuso-600"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1 sm:hidden">
                        Rate (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={quickDinnerRate}
                        onChange={(e) => setQuickDinnerRate(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-mono text-right focus:outline-none focus:border-thuso-600"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-3 text-right">
                      <div className="text-xs sm:text-sm font-extrabold font-mono text-stone-900">
                        {formatCurrency(quickPreview.dinnerTotal)}
                      </div>
                    </div>
                  </div>

                  {/* Extra Tiffins */}
                  <div className="grid grid-cols-12 gap-2.5 items-center bg-white p-3 rounded-xl border border-stone-200/80">
                    <div className="col-span-12 sm:col-span-5">
                      <div className="text-xs font-bold text-stone-800">Extra / Guest Tiffins</div>
                      <div className="text-[11px] text-stone-400">Additional or guest tiffins</div>
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1 sm:hidden">
                        No. Taken
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={quickExtraCount}
                        onChange={(e) => setQuickExtraCount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-bold text-center focus:outline-none focus:border-thuso-600"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1 sm:hidden">
                        Rate (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={quickExtraRate}
                        onChange={(e) => setQuickExtraRate(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs font-mono text-right focus:outline-none focus:border-thuso-600"
                      />
                    </div>
                    <div className="col-span-4 sm:col-span-3 text-right">
                      <div className="text-xs sm:text-sm font-extrabold font-mono text-stone-900">
                        {formatCurrency(quickPreview.extraTotal)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION B: AUTO CYCLE / MONTHLY BILL (FROM DELIVERY RECORDS) */}
          {billingMode === "auto" && (
            <div className="pt-2 border-t border-stone-100 space-y-3">
              {isSelectedCorporate && (
                <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <CalendarRange className="w-4 h-4 text-indigo-700 shrink-0" />
                    <span className="text-indigo-950 font-semibold">
                      Using company billing cycle:{" "}
                      <strong>
                        {formatBillingCycleLabel(selectedBillingCycle, selectedBillingCycleDay)}
                      </strong>
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-indigo-900 bg-white px-2.5 py-1 rounded-lg border border-indigo-200">
                    {formatDate(autoPeriodStart)} → {formatDate(autoPeriodEnd)}
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {isSelectedCorporate && selectedBillingCycle === "weekly" ? (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Week Containing Date *
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setWeeklyAnchorDate(shiftIsoDate(weeklyAnchorDate, -7))}
                        className="px-2.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-bold text-stone-700"
                        title="Previous Week"
                      >
                        ←
                      </button>
                      <input
                        type="date"
                        required
                        value={weeklyAnchorDate}
                        onChange={(e) => setWeeklyAnchorDate(e.target.value || todayIso)}
                        className="flex-1 px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600 cursor-pointer"
                      />
                      <button
                        type="button"
                        onClick={() => setWeeklyAnchorDate(shiftIsoDate(weeklyAnchorDate, 7))}
                        className="px-2.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-bold text-stone-700"
                        title="Next Week"
                      >
                        →
                      </button>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Billing Month *
                    </label>
                    <input
                      type="month"
                      required
                      value={billingMonth}
                      onChange={(e) => setBillingMonth(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600 cursor-pointer"
                    />
                  </div>
                )}

                {isSelectedCorporate && selectedBillingCycle === "biweekly" && (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Fortnight Half
                    </label>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-stone-100 border border-stone-200">
                      <button
                        type="button"
                        onClick={() => setBillingCycleHalf(1)}
                        className={cn(
                          "px-2 py-1.5 rounded-lg text-xs font-bold transition-all",
                          billingCycleHalf === 1
                            ? "bg-white text-indigo-800 shadow-2xs"
                            : "text-stone-600 hover:text-stone-900"
                        )}
                      >
                        1st – 15th
                      </button>
                      <button
                        type="button"
                        onClick={() => setBillingCycleHalf(2)}
                        className={cn(
                          "px-2 py-1.5 rounded-lg text-xs font-bold transition-all",
                          billingCycleHalf === 2
                            ? "bg-white text-indigo-800 shadow-2xs"
                            : "text-stone-600 hover:text-stone-900"
                        )}
                      >
                        16th – End
                      </button>
                    </div>
                  </div>
                )}

                <div className="sm:col-span-2 lg:col-span-1 grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      From Date
                    </label>
                    <input
                      type="date"
                      value={autoPeriodStart}
                      onChange={(e) => setAutoPeriodStart(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs bg-white focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      To Date
                    </label>
                    <input
                      type="date"
                      value={autoPeriodEnd}
                      onChange={(e) => setAutoPeriodEnd(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl border border-stone-200 text-xs bg-white focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                </div>
              </div>

              <div className="w-full p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 text-[11px] text-stone-600">
                Pulls all deliveries marked <strong>Ordered</strong>, <strong>Delivered</strong>, or <strong>Extra</strong> between{" "}
                <strong>{formatDate(autoPeriodStart)}</strong> and <strong>{formatDate(autoPeriodEnd)}</strong>.
              </div>
            </div>
          )}

          {/* Bill Generation Date (Today Default or Custom Date) */}
          <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-stone-800">
                  Bill Generation Date (Invoice Date)
                </div>
                <div className="text-[11px] text-stone-500">
                  Defaults to today&apos;s date, or choose a custom date to print on the invoice.
                </div>
              </div>
              <div className="inline-flex rounded-xl border border-amber-200 bg-white p-1 gap-1 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    setBillDateMode("today");
                    setCustomBillDate(todayIso);
                  }}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-all",
                    billDateMode === "today"
                      ? "bg-stone-900 text-amber-300 shadow-2xs"
                      : "text-stone-600 hover:bg-stone-50"
                  )}
                >
                  Today ({formatDate(todayIso)})
                </button>
                <button
                  type="button"
                  onClick={() => setBillDateMode("custom")}
                  className={cn(
                    "px-3 py-1 rounded-lg text-xs font-semibold transition-all",
                    billDateMode === "custom"
                      ? "bg-stone-900 text-amber-300 shadow-2xs"
                      : "text-stone-600 hover:bg-stone-50"
                  )}
                >
                  Custom Date
                </button>
              </div>
            </div>

            {billDateMode === "custom" && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                <label className="text-xs font-semibold text-stone-700 shrink-0">
                  Select Bill Date:
                </label>
                <input
                  type="date"
                  value={customBillDate}
                  onChange={(e) => {
                    setCustomBillDate(e.target.value || todayIso);
                    setBillDateMode("custom");
                  }}
                  className="px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-xs sm:text-sm font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
                <span className="text-[11px] text-stone-500">
                  Due Date will automatically be set {effectiveDueDays} days after this bill date
                  {isSelectedCorporate && selectedCustomer?.payment_terms_days
                    ? " (company payment terms)"
                    : ""}.
                </span>
              </div>
            )}
          </div>

          {/* Shared Order Type & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Order Type
              </label>
              <select
                value={orderType}
                onChange={(e) => setOrderType(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm bg-white focus:outline-none focus:border-thuso-600 cursor-pointer"
              >
                <option value="Daily Tiffin">Daily Tiffin</option>
                <option value="Catering Order">Catering Order</option>
                <option value="Tiffin + Catering">Tiffin + Catering</option>
                <option value="Monthly Subscription">Monthly Subscription</option>
                <option value="Party Order">Party Order</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Special Note / Memo on Invoice
              </label>
              <input
                type="text"
                placeholder={
                  billingMode === "catering"
                    ? "e.g. Birthday party / housewarming catering"
                    : billingMode === "quick"
                    ? "e.g. Tiffin bill for Nov 1 - Nov 15"
                    : "e.g. November tiffin & party order"
                }
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Discount (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={discount}
                onChange={(e) => setDiscount(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Delivery Charges (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={deliveryCharges}
                onChange={(e) => setDeliveryCharges(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                GST (%)
              </label>
              <input
                type="number"
                min="0"
                max="28"
                step="any"
                value={gstPercent}
                onChange={(e) => setGstPercent(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Advance Paid (₹)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={advancePaid}
                onChange={(e) => setAdvancePaid(parseFloat(e.target.value) || 0)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>
          </div>

          {/* Optional Extra Line Items (only shown in Quick / Auto tiffin modes) */}
          {billingMode !== "catering" && (
            <div className="pt-2 border-t border-stone-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-stone-800">
                  Custom / Catering Line Items (Optional)
                </span>
                <button
                  type="button"
                  onClick={addExtraItem}
                  className="text-xs font-semibold text-thuso-600 hover:text-thuso-700 hover:underline"
                >
                  + Add Item (e.g. Catering, Sweets)
                </button>
              </div>

              {extraItems.length > 0 && (
                <div className="space-y-2 mb-3">
                  {extraItems.map((item, idx) => (
                    <div key={idx} className="flex flex-wrap items-center gap-2 bg-stone-50 p-2.5 rounded-xl border border-stone-200/70">
                      <input
                        type="text"
                        placeholder="Item name (e.g. Catering Buffet, Sweet Dish)"
                        value={item.description}
                        onChange={(e) => updateExtraItem(idx, "description", e.target.value)}
                        className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-stone-200 text-xs bg-white"
                      />
                      <input
                        type="number"
                        placeholder="Qty"
                        min="1"
                        value={item.quantity}
                        onChange={(e) => updateExtraItem(idx, "quantity", parseFloat(e.target.value) || 0)}
                        className="w-16 px-2 py-1.5 rounded-lg border border-stone-200 text-xs bg-white text-center"
                      />
                      <input
                        type="text"
                        placeholder="Unit (days/pcs/guests)"
                        value={item.unit}
                        onChange={(e) => updateExtraItem(idx, "unit", e.target.value)}
                        className="w-20 px-2 py-1.5 rounded-lg border border-stone-200 text-xs bg-white text-center"
                      />
                      <input
                        type="number"
                        placeholder="Rate (₹)"
                        min="0"
                        value={item.unit_price}
                        onChange={(e) => updateExtraItem(idx, "unit_price", parseFloat(e.target.value) || 0)}
                        className="w-20 px-2 py-1.5 rounded-lg border border-stone-200 text-xs bg-white text-right"
                      />
                      <button
                        type="button"
                        onClick={() => removeExtraItem(idx)}
                        className="text-rose-500 hover:text-rose-700 text-xs font-bold px-2 py-1"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Live Summary Preview for Quick & Catering Bills, or Billing Principle for Auto Monthly Bill */}
          {billingMode !== "auto" ? (
            (() => {
              const preview = billingMode === "catering" ? cateringPreview : quickPreview;
              return (
                <div className="p-4 rounded-2xl bg-[#181c24] text-white space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider font-bold text-[#e5a93c] border-b border-stone-700/80 pb-2">
                    <span>{billingMode === "catering" ? "Catering Bill Preview" : "Quick Bill Preview"}</span>
                    <span>
                      {billingMode === "catering"
                        ? `${cateringPreview.itemCount} Item${cateringPreview.itemCount === 1 ? "" : "s"} (Qty: ${cateringPreview.totalQty})`
                        : `${quickPreview.totalTiffins} Tiffins`}
                    </span>
                  </div>
                  <div className="flex justify-between text-stone-300">
                    <span>{billingMode === "catering" ? "Items Subtotal" : "Subtotal (Tiffins + Extra Items)"}</span>
                    <span className="font-mono font-semibold">{formatCurrency(preview.subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-rose-300">
                      <span>Discount</span>
                      <span className="font-mono">-{formatCurrency(discount)}</span>
                    </div>
                  )}
                  {deliveryCharges > 0 && (
                    <div className="flex justify-between text-stone-300">
                      <span>Delivery Charges</span>
                      <span className="font-mono">+{formatCurrency(deliveryCharges)}</span>
                    </div>
                  )}
                  {preview.gstAmt > 0 && (
                    <div className="flex justify-between text-stone-300">
                      <span>GST ({gstPercent}%)</span>
                      <span className="font-mono">+{formatCurrency(preview.gstAmt)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center pt-2 border-t border-stone-700/80 text-sm font-extrabold">
                    <span className="text-white">Grand Total</span>
                    <span className="font-mono text-[#e5a93c] text-base">{formatCurrency(preview.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] text-stone-400">
                    <span>Balance Due (after ₹{advancePaid || 0} advance)</span>
                    <span className="font-mono font-bold text-white">{formatCurrency(preview.balanceDue)}</span>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="p-4 rounded-xl bg-stone-50 border border-stone-200/80 text-xs text-stone-600 space-y-1">
              <div className="font-semibold text-stone-800">Billing Principle:</div>
              <p>
                Charges are strictly computed from actual delivery entries (marked <em>Delivered</em> or <em>Extra</em>) during the selected period. Cancelled or unfulfilled days are never billed.
              </p>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={loading || (billingMode !== "catering" && !selectedCustomerId)}
              className={cn(
                "inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-white text-xs sm:text-sm font-bold shadow-md transition-all disabled:opacity-50",
                billingMode === "catering"
                  ? "bg-amber-600 hover:bg-amber-700 shadow-amber-600/30"
                  : "bg-thuso-600 hover:bg-thuso-700 shadow-thuso-600/30"
              )}
            >
              {billingMode === "catering" ? (
                <>
                  <ChefHat className="w-4 h-4" />
                  <span>{loading ? "Creating Catering Bill..." : "Generate Catering Bill"}</span>
                </>
              ) : billingMode === "quick" ? (
                <>
                  <Zap className="w-4 h-4" />
                  <span>{loading ? "Creating Quick Bill..." : "Generate Quick Bill"}</span>
                </>
              ) : (
                <>
                  <Calculator className="w-4 h-4" />
                  <span>
                    {loading
                      ? "Calculating & Generating..."
                      : isSelectedCorporate && selectedBillingCycle === "weekly"
                      ? "Generate Weekly Bill"
                      : isSelectedCorporate && selectedBillingCycle === "biweekly"
                      ? "Generate Fortnightly Bill"
                      : isSelectedCorporate && selectedBillingCycle === "custom_day"
                      ? "Generate Cycle Bill"
                      : "Generate Monthly Bill"}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Subscriber Monthly Billing Checklist (shown on Auto & Quick Bill tabs) */}
      {(billingMode === "auto" || billingMode === "quick") && (
        <MonthlyBillingChecklist
          customers={customers}
          billingMonth={billingMonth}
          selectedCustomerId={selectedCustomerId}
          refreshKey={generatedInvoice?.id || ""}
          onSelectCustomerToBill={(customerId) => {
            setBillingMode("auto");
            if (orderType === "Catering Order") setOrderType("Daily Tiffin");
            setSelectedCustomerId(customerId);
            setCustomerSearch("");
            setError(null);
            if (typeof window !== "undefined") {
              document
                .getElementById("billing-form-card")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }}
          onQuickBillCustomer={(customerId) => {
            setBillingMode("quick");
            if (orderType === "Catering Order") setOrderType("Daily Tiffin");
            setSelectedCustomerId(customerId);
            setCustomerSearch("");
            setError(null);
            if (typeof window !== "undefined") {
              document
                .getElementById("billing-form-card")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }}
          onShareInvoice={(inv) => {
            const cust = customers.find((c) => c.id === inv.customer_id);
            setShareModalInvoice(inv.customer ? inv : { ...inv, customer: cust });
            setShareModalMode("text");
            setShareModalOpen(true);
          }}
          onNotify={showToast}
        />
      )}

      <WhatsAppShareModal
        isOpen={shareModalOpen}
        onClose={() => {
          setShareModalOpen(false);
          setShareModalInvoice(null);
        }}
        invoice={shareModalInvoice || generatedInvoice}
        initialMode={shareModalMode}
        settings={settings}
        onNotify={showToast}
      />

      {/* Ask to Add New Catering Customer or Bill Only Modal */}
      {cateringConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Customer Not in Customer List
                </h3>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  <strong>{cateringName.trim()}</strong> ({cateringPhone.trim()}) is not in your
                  Customer Section. Do you want to add them to your Customer List, or make this
                  bill without adding them?
                </p>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={async () => {
                  const validItems = cateringItems.filter(
                    (it) =>
                      it.description.trim() &&
                      (Number(it.quantity) || 0) > 0 &&
                      (Number(it.unit_price) || 0) > 0
                  );
                  setCateringChoiceMode("add_to_customers");
                  setCateringConfirmOpen(false);
                  await submitCateringInvoice("add_to_customers", validItems);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-xs"
              >
                <UserPlus className="w-4 h-4" />
                <span>Yes, Add to Customer Section &amp; Make Bill</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const validItems = cateringItems.filter(
                    (it) =>
                      it.description.trim() &&
                      (Number(it.quantity) || 0) > 0 &&
                      (Number(it.unit_price) || 0) > 0
                  );
                  setCateringChoiceMode("bill_only");
                  setCateringConfirmOpen(false);
                  await submitCateringInvoice("bill_only", validItems);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-black text-amber-300 text-xs sm:text-sm font-bold"
              >
                <Receipt className="w-4 h-4" />
                <span>No, Make Bill Without Adding to Customers</span>
              </button>

              <button
                type="button"
                onClick={() => setCateringConfirmOpen(false)}
                className="w-full px-4 py-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
