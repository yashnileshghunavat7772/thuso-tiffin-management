"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  ChefHat,
  Plus,
  Search,
  CalendarDays,
  Clock,
  MapPin,
  Users,
  Phone,
  IndianRupee,
  Download,
  MessageSquare,
  ExternalLink,
  Trash2,
  Edit3,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  CreditCard,
  RefreshCw,
  UtensilsCrossed,
  Sparkles,
  UserPlus,
  Receipt,
} from "lucide-react";
import { BusinessSettings, Customer, Invoice } from "@/types";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import { downloadInvoicePdf } from "@/lib/pdfGenerator";
import WhatsAppShareModal from "@/components/WhatsAppShareModal";

type CateringOrderStage =
  | "inquiry"
  | "confirmed"
  | "preparing"
  | "delivered"
  | "completed"
  | "cancelled";

interface CateringOrderItem {
  id: string;
  description: string;
  quantity: number;
  unit?: string;
  unit_price: number;
  amount: number;
}

interface CateringOrderRecord {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  venue: string;
  eventDate: string;
  eventTime?: string;
  guestCount: number;
  stage: CateringOrderStage;
  items: CateringOrderItem[];
  subtotal: number;
  discountAmount: number;
  deliveryCharges: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentStatus: "paid" | "partial" | "unpaid";
  notes: string;
  createdAt: string;
  invoice: Invoice;
}

interface NewItemRow {
  id: string;
  description: string;
  quantity: string;
  unit: string;
  unit_price: string;
}

const STAGE_META: Record<
  CateringOrderStage,
  { label: string; badgeClass: string; dotClass: string }
> = {
  inquiry: {
    label: "Inquiry",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
    dotClass: "bg-slate-400",
  },
  confirmed: {
    label: "Confirmed",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
    dotClass: "bg-sky-500",
  },
  preparing: {
    label: "Preparing",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-500",
  },
  delivered: {
    label: "Delivered",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dotClass: "bg-indigo-500",
  },
  completed: {
    label: "Completed",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dotClass: "bg-emerald-500",
  },
  cancelled: {
    label: "Cancelled",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    dotClass: "bg-rose-500",
  },
};

const STAGE_FILTERS: Array<{ key: "all" | CateringOrderStage; label: string }> = [
  { key: "all", label: "All Orders" },
  { key: "inquiry", label: "Inquiry" },
  { key: "confirmed", label: "Confirmed" },
  { key: "preparing", label: "Preparing" },
  { key: "delivered", label: "Delivered" },
  { key: "completed", label: "Completed" },
  { key: "cancelled", label: "Cancelled" },
];

function getTodayDateString() {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().split("T")[0];
}

function createEmptyItemRow(): NewItemRow {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    description: "",
    quantity: "1",
    unit: "plates",
    unit_price: "",
  };
}

export default function CateringOrdersPage() {
  const [orders, setOrders] = useState<CateringOrderRecord[]>([]);
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [stageFilter, setStageFilter] = useState<"all" | CateringOrderStage>("all");

  // Toast feedback
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const showToast = (type: "success" | "error", message: string) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  // New Order Modal State
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [selectedExistingCustomerId, setSelectedExistingCustomerId] = useState("");
  const [customerChoiceMode, setCustomerChoiceMode] = useState<
    "add_to_customers" | "bill_only" | null
  >(null);
  const [confirmChoiceOpen, setConfirmChoiceOpen] = useState(false);

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [eventDate, setEventDate] = useState(getTodayDateString);
  const [billDateMode, setBillDateMode] = useState<"today" | "custom">("today");
  const [customBillDate, setCustomBillDate] = useState(getTodayDateString);
  const [eventTime, setEventTime] = useState("1:00 PM");
  const [venue, setVenue] = useState("");
  const [guestCount, setGuestCount] = useState("25");
  const [stage, setStage] = useState<CateringOrderStage>("confirmed");
  const [items, setItems] = useState<NewItemRow[]>([createEmptyItemRow()]);
  const [discount, setDiscount] = useState("0");
  const [deliveryCharges, setDeliveryCharges] = useState("0");
  const [gstPercent, setGstPercent] = useState("0");
  const [advancePaid, setAdvancePaid] = useState("0");
  const [notes, setNotes] = useState("");

  // Edit Order Modal State
  const [editingOrder, setEditingOrder] = useState<CateringOrderRecord | null>(null);
  const [editStage, setEditStage] = useState<CateringOrderStage>("confirmed");
  const [editEventDate, setEditEventDate] = useState("");
  const [editEventTime, setEditEventTime] = useState("");
  const [editVenue, setEditVenue] = useState("");
  const [editGuestCount, setEditGuestCount] = useState("0");
  const [editNotes, setEditNotes] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Payment Modal State
  const [paymentOrder, setPaymentOrder] = useState<CateringOrderRecord | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"upi" | "cash" | "bank_transfer">("upi");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [recordingPayment, setRecordingPayment] = useState(false);

  // Delete Confirmation State
  const [deletingOrder, setDeletingOrder] = useState<CateringOrderRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Stage quick update loading map
  const [updatingStageId, setUpdatingStageId] = useState<string | null>(null);

  // WhatsApp Share Modal State
  const [shareInvoice, setShareInvoice] = useState<Invoice | null>(null);
  const [shareMode, setShareMode] = useState<"text" | "pdf">("text");

  const fetchData = async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);

    try {
      const [ordersRes, settingsRes, custRes] = await Promise.all([
        fetch("/api/catering", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }).catch(() => null),
        fetch("/api/customers", { cache: "no-store" }).catch(() => null),
      ]);

      if (!ordersRes.ok) {
        const err = await ordersRes.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load catering orders");
      }

      const ordersData: CateringOrderRecord[] = await ordersRes.json();
      setOrders(Array.isArray(ordersData) ? ordersData : []);

      if (settingsRes && settingsRes.ok) {
        const settingsData = await settingsRes.json();
        setSettings(settingsData);
      }

      if (custRes && custRes.ok) {
        const custList = await custRes.json();
        if (Array.isArray(custList)) setCustomers(custList);
      }
    } catch (err: any) {
      showToast("error", err.message || "Could not load catering orders");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (!isNewModalOpen && !editingOrder && !paymentOrder && !deletingOrder && !confirmChoiceOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsNewModalOpen(false);
        setEditingOrder(null);
        setPaymentOrder(null);
        setDeletingOrder(null);
        setConfirmChoiceOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isNewModalOpen, editingOrder, paymentOrder, deletingOrder, confirmChoiceOpen]);

  // Computed KPI Metrics
  const kpis = useMemo(() => {
    const activeOrders = orders.filter(
      (o) =>
        o.stage === "inquiry" ||
        o.stage === "confirmed" ||
        o.stage === "preparing" ||
        o.stage === "delivered"
    );
    const nonCancelled = orders.filter((o) => o.stage !== "cancelled");
    const completedOrders = orders.filter((o) => o.stage === "completed");
    const totalRevenue = nonCancelled.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
    const totalCollected = nonCancelled.reduce((s, o) => s + Number(o.paidAmount || 0), 0);
    const totalPending = nonCancelled.reduce((s, o) => s + Number(o.balanceDue || 0), 0);
    const totalGuests = nonCancelled.reduce((s, o) => s + Number(o.guestCount || 0), 0);

    return {
      totalCount: orders.length,
      activeCount: activeOrders.length,
      completedCount: completedOrders.length,
      totalRevenue,
      totalCollected,
      totalPending,
      totalGuests,
    };
  }, [orders]);

  // Filtered Orders
  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((o) => {
      if (stageFilter !== "all" && o.stage !== stageFilter) return false;
      if (!q) return true;
      const inItems = o.items.some((it) => it.description.toLowerCase().includes(q));
      return (
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.invoiceNumber.toLowerCase().includes(q) ||
        o.venue.toLowerCase().includes(q) ||
        inItems
      );
    });
  }, [orders, stageFilter, searchQuery]);

  // Live New Order Calculations
  const newOrderTotals = useMemo(() => {
    const subtotal = items.reduce((sum, row) => {
      const qty = Number(row.quantity) || 0;
      const price = Number(row.unit_price) || 0;
      return sum + qty * price;
    }, 0);
    const disc = Math.max(0, Number(discount) || 0);
    const deliv = Math.max(0, Number(deliveryCharges) || 0);
    const gstPct = Math.max(0, Number(gstPercent) || 0);
    const afterDiscount = Math.max(0, subtotal - disc);
    const gstAmt = Math.round((afterDiscount * gstPct) / 100);
    const grandTotal = Math.round(afterDiscount + deliv + gstAmt);
    const advance = Math.max(0, Math.min(grandTotal, Number(advancePaid) || 0));
    const balanceDue = Math.max(0, grandTotal - advance);

    return {
      subtotal,
      disc,
      deliv,
      gstAmt,
      grandTotal,
      advance,
      balanceDue,
    };
  }, [items, discount, deliveryCharges, gstPercent, advancePaid]);

  const cateringSearchMatches = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return [];
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.customer_number.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [customers, customerSearch]);

  const linkedCustomer = useMemo(() => {
    if (selectedExistingCustomerId) {
      return customers.find((c) => c.id === selectedExistingCustomerId) || null;
    }
    const cleanName = customerName.trim().toLowerCase();
    const cleanPhone = customerPhone.replace(/[^0-9]/g, "").slice(-10);
    if (!cleanName || cleanPhone.length < 10) return null;
    return (
      customers.find(
        (c) =>
          c.name.trim().toLowerCase() === cleanName &&
          (c.phone || "").replace(/[^0-9]/g, "").slice(-10) === cleanPhone
      ) || null
    );
  }, [customers, selectedExistingCustomerId, customerName, customerPhone]);

  const resetNewOrderForm = () => {
    setCustomerSearch("");
    setSelectedExistingCustomerId("");
    setCustomerChoiceMode(null);
    setCustomerName("");
    setCustomerPhone("");
    setEventDate(getTodayDateString());
    setBillDateMode("today");
    setCustomBillDate(getTodayDateString());
    setEventTime("1:00 PM");
    setVenue("");
    setGuestCount("25");
    setStage("confirmed");
    setItems([createEmptyItemRow()]);
    setDiscount("0");
    setDeliveryCharges("0");
    setGstPercent("0");
    setAdvancePaid("0");
    setNotes("");
  };

  const handleAddItemRow = () => {
    setItems((prev) => [...prev, createEmptyItemRow()]);
  };

  const handleUpdateItemRow = (id: string, field: keyof NewItemRow, value: string) => {
    setItems((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const handleRemoveItemRow = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== id) : prev));
  };

  const submitCateringOrder = async (
    chosenMode: "existing" | "add_to_customers" | "bill_only",
    validItems: Array<{ description: string; quantity: number; unit?: string; unit_price: number }>
  ) => {
    setCreatingOrder(true);
    try {
      const res = await fetch("/api/catering", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(chosenMode === "existing" && linkedCustomer
            ? { customerId: linkedCustomer.id }
            : {}),
          cateringCustomerMode: chosenMode,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          venue: venue.trim(),
          eventDate: eventDate || getTodayDateString(),
          invoiceDate:
            billDateMode === "today"
              ? getTodayDateString()
              : customBillDate || getTodayDateString(),
          eventTime: eventTime.trim(),
          guestCount: Number(guestCount) || 0,
          stage,
          items: validItems,
          discount: Number(discount) || 0,
          deliveryCharges: Number(deliveryCharges) || 0,
          gstPercent: Number(gstPercent) || 0,
          advancePaid: Number(advancePaid) || 0,
          notes: notes.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save catering order");
      }

      setOrders((prev) => [data, ...prev]);
      if (chosenMode === "add_to_customers") {
        fetch("/api/customers", { cache: "no-store" })
          .then((r) => r.json())
          .then((list) => {
            if (Array.isArray(list)) setCustomers(list);
          })
          .catch(() => {});
      }
      setIsNewModalOpen(false);
      resetNewOrderForm();
      showToast("success", `Catering order ${data.invoiceNumber} saved!`);
    } catch (err: any) {
      showToast("error", err.message || "Error creating catering order");
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      showToast("error", "Please enter the customer name.");
      return;
    }
    if (!customerPhone.trim()) {
      showToast("error", "Please enter the customer mobile number.");
      return;
    }
    const validItems = items
      .filter((it) => it.description.trim() && Number(it.quantity) > 0 && Number(it.unit_price) >= 0)
      .map((it) => ({
        description: it.description.trim(),
        quantity: Number(it.quantity) || 1,
        unit: it.unit.trim() || undefined,
        unit_price: Number(it.unit_price) || 0,
      }));

    if (validItems.length === 0) {
      showToast("error", "Please add at least one valid menu item with a name and rate.");
      return;
    }

    if (linkedCustomer) {
      await submitCateringOrder("existing", validItems);
      return;
    }

    if (!customerChoiceMode) {
      setConfirmChoiceOpen(true);
      return;
    }

    await submitCateringOrder(customerChoiceMode, validItems);
  };

  const handleQuickStageChange = async (orderId: string, nextStage: CateringOrderStage) => {
    setUpdatingStageId(orderId);
    try {
      const res = await fetch(`/api/catering/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: nextStage }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || "Failed to update stage");

      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      showToast("success", `Order stage updated to ${STAGE_META[nextStage].label}`);
    } catch (err: any) {
      showToast("error", err.message || "Could not update order stage");
    } finally {
      setUpdatingStageId(null);
    }
  };

  const openEditModal = (order: CateringOrderRecord) => {
    setEditingOrder(order);
    setEditStage(order.stage);
    setEditEventDate(order.eventDate);
    setEditEventTime(order.eventTime || "");
    setEditVenue(order.venue || "");
    setEditGuestCount(String(order.guestCount || 0));
    setEditNotes(order.notes || "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/catering/${editingOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage: editStage,
          eventDate: editEventDate,
          eventTime: editEventTime.trim(),
          venue: editVenue.trim(),
          guestCount: Number(editGuestCount) || 0,
          notes: editNotes.trim(),
        }),
      });
      const updated = await res.json();
      if (!res.ok) throw new Error(updated.error || "Failed to update catering order");

      setOrders((prev) => prev.map((o) => (o.id === editingOrder.id ? updated : o)));
      setEditingOrder(null);
      showToast("success", "Catering event details updated.");
    } catch (err: any) {
      showToast("error", err.message || "Could not update order");
    } finally {
      setSavingEdit(false);
    }
  };

  const openPaymentModal = (order: CateringOrderRecord) => {
    setPaymentOrder(order);
    setPaymentAmount(String(order.balanceDue || 0));
    setPaymentMethod("upi");
    setPaymentNotes(`Catering payment for ${order.invoiceNumber}`);
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentOrder) return;
    const amt = Number(paymentAmount);
    if (!amt || amt <= 0) {
      showToast("error", "Enter a valid payment amount greater than zero.");
      return;
    }

    setRecordingPayment(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: paymentOrder.customerId,
          invoiceId: paymentOrder.id,
          amount: amt,
          paymentMethod,
          notes: paymentNotes.trim() || `Catering order ${paymentOrder.invoiceNumber}`,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to record payment");

      setPaymentOrder(null);
      showToast("success", `Payment of ${formatCurrency(amt)} recorded!`);
      await fetchData(true);
    } catch (err: any) {
      showToast("error", err.message || "Error recording payment");
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingOrder) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/catering/${deletingOrder.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete catering order");

      setOrders((prev) => prev.filter((o) => o.id !== deletingOrder.id));
      setDeletingOrder(null);
      showToast("success", "Catering order deleted.");
    } catch (err: any) {
      showToast("error", err.message || "Could not delete catering order");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={cn(
            "fixed bottom-20 md:bottom-6 right-4 md:right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium animate-in fade-in slide-in-from-bottom-3",
            toast.type === "success"
              ? "bg-emerald-950 text-emerald-50 border-emerald-700"
              : "bg-rose-950 text-rose-50 border-rose-700"
          )}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-700">
              <ChefHat className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
              Catering Orders
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-1">
            Record catering bookings, track event dates, guest counts, advance payments, and share bills.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => fetchData(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-amber-600/20 active:scale-[0.98] transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Record Catering Order</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Total Bookings
            </span>
            <UtensilsCrossed className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1.5">{kpis.totalCount}</div>
          <div className="text-[11px] text-stone-500 mt-1">
            {kpis.totalGuests.toLocaleString("en-IN")} total guests catered
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Active / Upcoming
            </span>
            <CalendarDays className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-extrabold text-sky-700 mt-1.5">{kpis.activeCount}</div>
          <div className="text-[11px] text-stone-500 mt-1">
            {kpis.completedCount} completed events
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Catering Revenue
            </span>
            <IndianRupee className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-extrabold text-stone-900 mt-1.5">
            {formatCurrency(kpis.totalRevenue)}
          </div>
          <div className="text-[11px] text-emerald-700 font-medium mt-1">
            Collected: {formatCurrency(kpis.totalCollected)}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Pending Balance
            </span>
            <CreditCard className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1.5">
            {formatCurrency(kpis.totalPending)}
          </div>
          <div className="text-[11px] text-stone-500 mt-1">
            Remaining after advances
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-stone-200 p-3.5 sm:p-4 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search customer, mobile, CAT invoice #, venue, or dish..."
              className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-stone-200 bg-stone-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
            />
          </div>
          <div className="text-xs font-medium text-stone-500 shrink-0">
            Showing <span className="font-bold text-stone-800">{filteredOrders.length}</span> of{" "}
            {orders.length} orders
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STAGE_FILTERS.map((f) => {
            const count =
              f.key === "all"
                ? orders.length
                : orders.filter((o) => o.stage === f.key).length;
            const active = stageFilter === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => setStageFilter(f.key)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border transition-all",
                  active
                    ? "bg-stone-900 text-white border-stone-900 shadow-xs"
                    : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
                )}
              >
                {f.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-stone-200 p-12 flex flex-col items-center justify-center text-stone-500">
          <Loader2 className="w-7 h-7 animate-spin text-amber-600 mb-3" />
          <p className="text-sm font-medium">Loading catering orders...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-stone-300 p-10 sm:p-14 text-center">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center mx-auto mb-3">
            <ChefHat className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-stone-900">
            {orders.length === 0 ? "No catering orders recorded yet" : "No matching catering orders"}
          </h3>
          <p className="text-xs sm:text-sm text-stone-500 max-w-md mx-auto mt-1">
            {orders.length === 0
              ? "Start recording your catering inquiries, event menus, advance payments, and bills in one organized place."
              : "Try clearing the search query or selecting a different stage filter."}
          </p>
          {orders.length === 0 && (
            <button
              type="button"
              onClick={() => setIsNewModalOpen(true)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Record Your First Catering Order</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const stageMeta = STAGE_META[order.stage] || STAGE_META.confirmed;
            return (
              <div
                key={order.id}
                className="bg-white rounded-2xl border border-stone-200 shadow-2xs overflow-hidden hover:border-amber-300 transition-colors"
              >
                {/* Top Row */}
                <div className="p-4 sm:p-5 border-b border-stone-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-stone-900 text-amber-300">
                        {order.invoiceNumber}
                      </span>

                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border",
                          stageMeta.badgeClass
                        )}
                      >
                        <span className={cn("w-1.5 h-1.5 rounded-full", stageMeta.dotClass)} />
                        {stageMeta.label}
                      </span>

                      <span
                        className={cn(
                          "text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full border",
                          order.paymentStatus === "paid"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : order.paymentStatus === "partial"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                        )}
                      >
                        {order.paymentStatus === "paid"
                          ? "Paid in Full"
                          : order.paymentStatus === "partial"
                            ? "Partial / Advance"
                            : "Payment Pending"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                      <span className="font-bold text-stone-900 text-base">
                        {order.customerName}
                      </span>
                      {order.customerPhone && (
                        <a
                          href={`tel:${order.customerPhone}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 hover:text-amber-700"
                        >
                          <Phone className="w-3.5 h-3.5 text-stone-400" />
                          {order.customerPhone}
                        </a>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-600">
                      <span className="inline-flex items-center gap-1 font-medium text-stone-800">
                        <CalendarDays className="w-3.5 h-3.5 text-amber-600" />
                        Event: {formatDate(order.eventDate)}
                      </span>
                      {order.eventTime && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-stone-400" />
                          {order.eventTime}
                        </span>
                      )}
                      {order.guestCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-stone-400" />
                          {order.guestCount} Guests
                        </span>
                      )}
                      {order.venue && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-stone-400" />
                          {order.venue}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Financial Summary Right Box */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 bg-stone-50 rounded-xl px-4 py-2.5 border border-stone-200/80 shrink-0">
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-stone-500">
                        Total Bill
                      </div>
                      <div className="text-base font-extrabold text-stone-900">
                        {formatCurrency(order.totalAmount)}
                      </div>
                    </div>
                    <div className="h-7 w-px bg-stone-200 hidden sm:block" />
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-stone-500">
                        Advance / Paid
                      </div>
                      <div className="text-sm font-bold text-emerald-700">
                        {formatCurrency(order.paidAmount)}
                      </div>
                    </div>
                    <div className="h-7 w-px bg-stone-200 hidden sm:block" />
                    <div>
                      <div className="text-[10px] font-semibold uppercase text-stone-500">
                        Balance Due
                      </div>
                      <div
                        className={cn(
                          "text-sm font-extrabold",
                          order.balanceDue > 0 ? "text-rose-700" : "text-emerald-700"
                        )}
                      >
                        {formatCurrency(order.balanceDue)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Items & Notes Body */}
                <div className="p-4 sm:px-5 sm:py-3.5 bg-stone-50/40 space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="text-left text-stone-500 border-b border-stone-200/80">
                          <th className="pb-1.5 font-semibold">Menu Item / Dish</th>
                          <th className="pb-1.5 font-semibold text-right">Qty</th>
                          <th className="pb-1.5 font-semibold text-right">Rate</th>
                          <th className="pb-1.5 font-semibold text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {order.items.map((item) => (
                          <tr key={item.id} className="text-stone-700">
                            <td className="py-1.5 font-medium text-stone-800">{item.description}</td>
                            <td className="py-1.5 text-right">{item.quantity}</td>
                            <td className="py-1.5 text-right">{formatCurrency(item.unit_price)}</td>
                            <td className="py-1.5 text-right font-semibold text-stone-900">
                              {formatCurrency(item.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {(order.discountAmount > 0 ||
                    order.deliveryCharges > 0 ||
                    order.gstAmount > 0 ||
                    order.notes) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-200/70 text-[11px] text-stone-600">
                      <div className="flex flex-wrap items-center gap-3">
                        {order.discountAmount > 0 && (
                          <span>Discount: -{formatCurrency(order.discountAmount)}</span>
                        )}
                        {order.deliveryCharges > 0 && (
                          <span>Delivery/Setup: +{formatCurrency(order.deliveryCharges)}</span>
                        )}
                        {order.gstAmount > 0 && <span>GST: +{formatCurrency(order.gstAmount)}</span>}
                      </div>
                      {order.notes && (
                        <div className="text-stone-600 italic">
                          Note: <span className="not-italic text-stone-700">{order.notes}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="px-4 py-3 sm:px-5 bg-white border-t border-stone-100 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <label className="text-[11px] font-semibold text-stone-500">Stage:</label>
                    <select
                      value={order.stage}
                      disabled={updatingStageId === order.id}
                      onChange={(e) =>
                        handleQuickStageChange(order.id, e.target.value as CateringOrderStage)
                      }
                      className="text-xs font-semibold rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                    >
                      <option value="inquiry">Inquiry</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="preparing">Preparing</option>
                      <option value="delivered">Delivered</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                    {updatingStageId === order.id && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.balanceDue > 0 && (
                      <button
                        type="button"
                        onClick={() => openPaymentModal(order)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Record Payment</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openEditModal(order)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Event</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        downloadInvoicePdf(order.invoice, settings);
                        showToast("success", `Downloaded ${order.invoiceNumber} PDF`);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShareMode("text");
                        setShareInvoice(order.invoice);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#25D366]/15 hover:bg-[#25D366]/25 text-emerald-800 border border-emerald-300 text-xs font-semibold transition-colors"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </button>

                    <Link
                      href={`/admin/invoices/${order.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold transition-colors"
                    >
                      <span>View Bill</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => setDeletingOrder(order)}
                      title="Delete Order"
                      className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* New Catering Order Modal */}
      {isNewModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-stone-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-amber-600 text-white">
                  <ChefHat className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-stone-900">Record New Catering Order</h2>
                  <p className="text-[11px] text-stone-500">
                    Creates a tracked catering order & invoice automatically
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsNewModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="overflow-y-auto p-5 space-y-5">
              {/* Search Customer From List */}
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-stone-800">
                    Search Customer from Customer List
                  </label>
                  {linkedCustomer && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                      Linked: {linkedCustomer.customer_number}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExistingCustomerId("");
                          setCustomerChoiceMode(null);
                        }}
                        className="ml-1 hover:text-rose-700"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search existing customer by name, phone, or THU-ID..."
                    className="w-full pl-8 pr-7 py-1.5 text-xs sm:text-sm rounded-lg border border-amber-200 bg-white focus:outline-none focus:border-amber-500"
                  />
                  {customerSearch && (
                    <button
                      type="button"
                      onClick={() => setCustomerSearch("")}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {customerSearch.trim() && (
                  <div className="bg-white rounded-lg border border-amber-200 divide-y divide-stone-100 text-xs overflow-hidden">
                    {cateringSearchMatches.length > 0 ? (
                      cateringSearchMatches.map((cust) => (
                        <button
                          key={cust.id}
                          type="button"
                          onClick={() => {
                            setSelectedExistingCustomerId(cust.id);
                            setCustomerName(cust.name);
                            setCustomerPhone(cust.phone);
                            setVenue(cust.address || "");
                            setCustomerSearch("");
                            setCustomerChoiceMode(null);
                          }}
                          className="w-full px-3 py-1.5 text-left flex items-center justify-between hover:bg-amber-50"
                        >
                          <span className="font-bold text-stone-900">
                            {cust.name}{" "}
                            <span className="font-mono text-[10px] text-stone-500">
                              ({cust.customer_number})
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-stone-600">{cust.phone}</span>
                        </button>
                      ))
                    ) : (
                      <div className="p-2.5 flex flex-wrap items-center justify-between gap-2 bg-amber-50/50">
                        <span className="text-stone-700">
                          &ldquo;{customerSearch.trim()}&rdquo; not in customer list.
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const q = customerSearch.trim();
                              if (/^\d{6,}$/.test(q.replace(/\s+/g, ""))) setCustomerPhone(q);
                              else setCustomerName(q);
                              setSelectedExistingCustomerId("");
                              setCustomerChoiceMode("add_to_customers");
                              setCustomerSearch("");
                            }}
                            className="px-2 py-1 rounded bg-amber-600 text-white font-bold text-[11px]"
                          >
                            + Add to Customer List
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const q = customerSearch.trim();
                              if (/^\d{6,}$/.test(q.replace(/\s+/g, ""))) setCustomerPhone(q);
                              else setCustomerName(q);
                              setSelectedExistingCustomerId("");
                              setCustomerChoiceMode("bill_only");
                              setCustomerSearch("");
                            }}
                            className="px-2 py-1 rounded border border-stone-300 bg-white text-stone-700 font-semibold text-[11px]"
                          >
                            Bill Only
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {!linkedCustomer && (customerName.trim() || customerPhone.trim()) && (
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-stone-700">
                      Not in Customer List:
                    </span>
                    <button
                      type="button"
                      onClick={() => setCustomerChoiceMode("add_to_customers")}
                      className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border",
                        customerChoiceMode === "add_to_customers"
                          ? "bg-amber-600 text-white border-amber-600"
                          : "bg-white text-stone-700 border-stone-200"
                      )}
                    >
                      <UserPlus className="w-3 h-3" />
                      <span>Add to Customer List</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setCustomerChoiceMode("bill_only")}
                      className={cn(
                        "inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border",
                        customerChoiceMode === "bill_only"
                          ? "bg-stone-900 text-amber-300 border-stone-900"
                          : "bg-white text-stone-700 border-stone-200"
                      )}
                    >
                      <Receipt className="w-3 h-3" />
                      <span>Make Bill Only (Don&apos;t Add)</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Customer & Event Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      setSelectedExistingCustomerId("");
                    }}
                    placeholder="e.g., Kulkarni Family / ABC Tech"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      setSelectedExistingCustomerId("");
                    }}
                    placeholder="e.g., 9876543210"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Event Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Event Time
                  </label>
                  <input
                    type="text"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    placeholder="e.g., 1:00 PM / Dinner 8:00 PM"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Venue / Delivery Address
                  </label>
                  <input
                    type="text"
                    value={venue}
                    onChange={(e) => setVenue(e.target.value)}
                    placeholder="e.g., Kothrud Hall, Pune"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Guests
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={guestCount}
                      onChange={(e) => setGuestCount(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Order Stage
                    </label>
                    <select
                      value={stage}
                      onChange={(e) => setStage(e.target.value as CateringOrderStage)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-500"
                    >
                      <option value="inquiry">Inquiry</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="preparing">Preparing</option>
                      <option value="delivered">Delivered</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Bill Generation Date (Today Default or Custom Date) */}
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-stone-800">
                      Bill Generation Date (Invoice Date)
                    </div>
                    <div className="text-[11px] text-stone-500">
                      Keep today&apos;s date (default) or choose a custom bill date.
                    </div>
                  </div>
                  <div className="inline-flex rounded-lg border border-amber-200 bg-white p-0.5 gap-1 self-start sm:self-auto">
                    <button
                      type="button"
                      onClick={() => {
                        setBillDateMode("today");
                        setCustomBillDate(getTodayDateString());
                      }}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-semibold transition-all",
                        billDateMode === "today"
                          ? "bg-stone-900 text-amber-300"
                          : "text-stone-600 hover:bg-stone-50"
                      )}
                    >
                      Today ({formatDate(getTodayDateString())})
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillDateMode("custom")}
                      className={cn(
                        "px-2.5 py-1 rounded-md text-xs font-semibold transition-all",
                        billDateMode === "custom"
                          ? "bg-stone-900 text-amber-300"
                          : "text-stone-600 hover:bg-stone-50"
                      )}
                    >
                      Custom Date
                    </button>
                  </div>
                </div>
                {billDateMode === "custom" && (
                  <div className="flex items-center gap-2 pt-0.5">
                    <label className="text-xs font-semibold text-stone-700">Bill Date:</label>
                    <input
                      type="date"
                      value={customBillDate}
                      onChange={(e) => setCustomBillDate(e.target.value || getTodayDateString())}
                      className="px-2.5 py-1 text-xs sm:text-sm font-semibold rounded-lg border border-amber-300 bg-white"
                    />
                  </div>
                )}
              </div>

              {/* Menu Items Section */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-stone-700">
                    Catering Menu Items *
                  </label>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 hover:text-amber-800 px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {items.map((row, idx) => {
                    const lineTotal = (Number(row.quantity) || 0) * (Number(row.unit_price) || 0);
                    return (
                      <div
                        key={row.id}
                        className="grid grid-cols-12 gap-2 items-center bg-stone-50 p-2.5 rounded-xl border border-stone-200"
                      >
                        <div className="col-span-12 sm:col-span-5">
                          <input
                            type="text"
                            required
                            value={row.description}
                            onChange={(e) =>
                              handleUpdateItemRow(row.id, "description", e.target.value)
                            }
                            placeholder={`Dish / Package #${idx + 1} (e.g., Special Veg Thali)`}
                            className="w-full px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-stone-300 bg-white"
                          />
                        </div>
                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="number"
                            min="1"
                            step="any"
                            required
                            value={row.quantity}
                            onChange={(e) =>
                              handleUpdateItemRow(row.id, "quantity", e.target.value)
                            }
                            placeholder="Qty"
                            className="w-full px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-stone-300 bg-white"
                          />
                        </div>
                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="text"
                            value={row.unit}
                            onChange={(e) => handleUpdateItemRow(row.id, "unit", e.target.value)}
                            placeholder="Unit"
                            className="w-full px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-stone-300 bg-white"
                          />
                        </div>
                        <div className="col-span-4 sm:col-span-2">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            required
                            value={row.unit_price}
                            onChange={(e) =>
                              handleUpdateItemRow(row.id, "unit_price", e.target.value)
                            }
                            placeholder="Rate ₹"
                            className="w-full px-2.5 py-1.5 text-xs sm:text-sm rounded-lg border border-stone-300 bg-white"
                          />
                        </div>
                        <div className="col-span-12 sm:col-span-1 flex items-center justify-between sm:justify-end gap-2">
                          <span className="sm:hidden text-xs font-bold text-stone-700">
                            Line Total: {formatCurrency(lineTotal)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(row.id)}
                            disabled={items.length === 1}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Charges & Advance */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Discount (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Delivery / Setup (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={deliveryCharges}
                    onChange={(e) => setDeliveryCharges(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    GST (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={gstPercent}
                    onChange={(e) => setGstPercent(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-emerald-700 mb-1">
                    Advance Received (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={advancePaid}
                    onChange={(e) => setAdvancePaid(e.target.value)}
                    className="w-full px-3 py-1.5 text-sm rounded-xl border border-emerald-300 bg-emerald-50/40 font-semibold text-emerald-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Order Notes / Kitchen Instructions
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Jain food requirement, spice level, serving counters, delivery instructions..."
                  className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                />
              </div>

              {/* Live Order Total Preview */}
              <div className="bg-stone-900 text-stone-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5 text-xs text-stone-300">
                  <div>
                    Subtotal: <span className="font-semibold text-white">{formatCurrency(newOrderTotals.subtotal)}</span>
                    {newOrderTotals.disc > 0 && ` • Disc: -${formatCurrency(newOrderTotals.disc)}`}
                    {newOrderTotals.deliv > 0 && ` • Delivery: +${formatCurrency(newOrderTotals.deliv)}`}
                    {newOrderTotals.gstAmt > 0 && ` • GST: +${formatCurrency(newOrderTotals.gstAmt)}`}
                  </div>
                  <div>
                    Advance Paid:{" "}
                    <span className="font-semibold text-emerald-400">
                      {formatCurrency(newOrderTotals.advance)}
                    </span>{" "}
                    • Balance Due:{" "}
                    <span className="font-bold text-amber-300">
                      {formatCurrency(newOrderTotals.balanceDue)}
                    </span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-stone-400">
                    Grand Total
                  </div>
                  <div className="text-2xl font-extrabold text-amber-400">
                    {formatCurrency(newOrderTotals.grandTotal)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsNewModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingOrder}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold shadow-md disabled:opacity-60"
                >
                  {creatingOrder ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving Order...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Save Catering Order</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Event Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div>
                <h2 className="text-base font-bold text-stone-900">
                  Edit Catering Order ({editingOrder.invoiceNumber})
                </h2>
                <p className="text-xs text-stone-500">{editingOrder.customerName}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Event Date
                  </label>
                  <input
                    type="date"
                    required
                    value={editEventDate}
                    onChange={(e) => setEditEventDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Event Time
                  </label>
                  <input
                    type="text"
                    value={editEventTime}
                    onChange={(e) => setEditEventTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Guest Count
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editGuestCount}
                    onChange={(e) => setEditGuestCount(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Stage</label>
                  <select
                    value={editStage}
                    onChange={(e) => setEditStage(e.target.value as CateringOrderStage)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 bg-white"
                  >
                    <option value="inquiry">Inquiry</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="preparing">Preparing</option>
                    <option value="delivered">Delivered</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Venue / Address
                </label>
                <input
                  type="text"
                  value={editVenue}
                  onChange={(e) => setEditVenue(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingOrder(null)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-emerald-50">
              <div>
                <h2 className="text-base font-bold text-stone-900">Record Catering Payment</h2>
                <p className="text-xs text-stone-600">
                  {paymentOrder.customerName} • {paymentOrder.invoiceNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentOrder(null)}
                className="p-1.5 rounded-lg text-stone-500 hover:text-stone-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-5 space-y-4">
              <div className="bg-stone-50 border border-stone-200 rounded-xl p-3 flex items-center justify-between text-xs">
                <span className="text-stone-600 font-medium">Current Balance Due:</span>
                <span className="text-base font-extrabold text-rose-700">
                  {formatCurrency(paymentOrder.balanceDue)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Amount Received (₹) *
                </label>
                <input
                  type="number"
                  min="1"
                  max={paymentOrder.balanceDue}
                  step="any"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-bold rounded-xl border border-stone-300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as "upi" | "cash" | "bank_transfer")
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300 bg-white"
                >
                  <option value="upi">UPI</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Notes</label>
                <input
                  type="text"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-stone-300"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentOrder(null)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordingPayment}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-60"
                >
                  {recordingPayment && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Confirm Payment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">Delete Catering Order?</h3>
                <p className="text-xs text-stone-600 mt-1">
                  This will remove <span className="font-bold">{deletingOrder.invoiceNumber}</span>{" "}
                  for <span className="font-bold">{deletingOrder.customerName}</span> and its
                  associated bill.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingOrder(null)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ask to Add New Catering Customer or Bill Only Modal */}
      {confirmChoiceOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-stone-950/65 backdrop-blur-xs">
          <div className="bg-white rounded-2xl border border-stone-200 shadow-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700 shrink-0">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Add Customer to Customer List?
                </h3>
                <p className="text-xs text-stone-600 mt-1 leading-relaxed">
                  <strong>{customerName.trim()}</strong> ({customerPhone.trim()}) is not in your
                  Customer Section. Do you want to add them to your Customer List, or make this
                  bill without adding them?
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={async () => {
                  const validItems = items
                    .filter(
                      (it) =>
                        it.description.trim() &&
                        Number(it.quantity) > 0 &&
                        Number(it.unit_price) >= 0
                    )
                    .map((it) => ({
                      description: it.description.trim(),
                      quantity: Number(it.quantity) || 1,
                      unit: it.unit.trim() || undefined,
                      unit_price: Number(it.unit_price) || 0,
                    }));
                  setCustomerChoiceMode("add_to_customers");
                  setConfirmChoiceOpen(false);
                  await submitCateringOrder("add_to_customers", validItems);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold"
              >
                <UserPlus className="w-4 h-4" />
                <span>Yes, Add to Customer Section &amp; Save Order</span>
              </button>

              <button
                type="button"
                onClick={async () => {
                  const validItems = items
                    .filter(
                      (it) =>
                        it.description.trim() &&
                        Number(it.quantity) > 0 &&
                        Number(it.unit_price) >= 0
                    )
                    .map((it) => ({
                      description: it.description.trim(),
                      quantity: Number(it.quantity) || 1,
                      unit: it.unit.trim() || undefined,
                      unit_price: Number(it.unit_price) || 0,
                    }));
                  setCustomerChoiceMode("bill_only");
                  setConfirmChoiceOpen(false);
                  await submitCateringOrder("bill_only", validItems);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-black text-amber-300 text-xs sm:text-sm font-bold"
              >
                <Receipt className="w-4 h-4" />
                <span>No, Make Bill Without Adding to Customers</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmChoiceOpen(false)}
                className="w-full px-4 py-2 rounded-xl border border-stone-200 text-stone-600 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Share Modal */}
      <WhatsAppShareModal
        isOpen={!!shareInvoice}
        onClose={() => setShareInvoice(null)}
        invoice={shareInvoice}
        initialMode={shareMode}
        settings={settings}
        onNotify={(msg) => showToast("success", msg)}
      />
    </div>
  );
}
