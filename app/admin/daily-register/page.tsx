"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  Sun,
  Moon,
  Search,
  CheckCircle2,
  XCircle,
  PlusCircle,
  RefreshCw,
  Check,
  ChevronLeft,
  ChevronRight,
  Save,
  Info,
  Utensils,
  MessageSquare,
  Truck,
  RotateCcw,
  Minus,
  Plus,
  ExternalLink,
  Building2,
} from "lucide-react";
import { MealType, DeliveryStatus, DailyRegisterRow } from "@/types";
import {
  getDeliveryStatusDetails,
  getTodayDateIST,
  formatShortDateIST,
  formatDate,
  formatCurrency,
  cn,
} from "@/lib/utils";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { TableRowsSkeleton } from "@/components/ui/Skeleton";

interface DraftMark {
  status: DeliveryStatus;
  quantity: number;
  notes?: string;
}

export default function DailyRegisterPage() {
  const { toast, confirm } = useFeedback();
  const todayDate = getTodayDateIST();
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [selectedMeal, setSelectedMeal] = useState<MealType>("lunch");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "individual" | "corporate">("all");
  const [activeTabMode, setActiveTabMode] = useState<"poll" | "delivery">("poll");

  const [registerData, setRegisterData] = useState<{
    rows: DailyRegisterRow[];
    counts: any;
  } | null>(null);

  // Staged local changes keyed strictly by customer.id (prevents duplicates & enables "Save My Marks")
  const [draftMarks, setDraftMarks] = useState<Record<string, DraftMark>>({});

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search);
      const qDate = sp.get("date");
      const qMeal = sp.get("meal");
      if (qDate) setSelectedDate(qDate);
      if (qMeal === "lunch" || qMeal === "dinner") setSelectedMeal(qMeal);
    }
  }, []);

  const showToast = (msg: string, variant: "success" | "error" | "info" = "success") => {
    toast(msg, variant);
  };

  // Fetch register data from Supabase without stale caching
  const fetchRegister = async (date: string, meal: MealType) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/daily-register?date=${date}&meal=${meal}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        // Deduplicate rows defensively by customer.id
        const seen = new Set<string>();
        const uniqueRows: DailyRegisterRow[] = [];
        for (const r of data.rows || []) {
          if (r?.customer?.id && !seen.has(r.customer.id)) {
            seen.add(r.customer.id);
            uniqueRows.push(r);
          }
        }
        setRegisterData({ ...data, rows: uniqueRows });
        setDraftMarks({});
      }
    } catch (err) {
      console.error("Failed to load daily register:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegister(selectedDate, selectedMeal);
  }, [selectedDate, selectedMeal]);

  // Compute effective rows merging saved DB rows + unsaved local draftMarks
  const mergedRows = useMemo(() => {
    return (registerData?.rows || []).map((row) => {
      const draft = draftMarks[row.customer.id];
      if (!draft) {
        return { ...row, isDirty: false };
      }
      return {
        ...row,
        effectiveStatus: draft.status,
        quantity: draft.quantity,
        isDirty:
          draft.status !== row.effectiveStatus ||
          draft.quantity !== row.quantity,
      };
    });
  }, [registerData, draftMarks]);

  const dirtyList = useMemo(
    () => mergedRows.filter((r) => r.isDirty),
    [mergedRows]
  );
  const dirtyCount = dirtyList.length;

  // Helper to get corporate default employee meal count for selected meal
  const getDefaultQty = (row: DailyRegisterRow) => {
    if (row.customer.customer_type !== "corporate") return 1;
    const raw =
      selectedMeal === "lunch"
        ? row.customer.default_lunch_qty
        : row.customer.default_dinner_qty;
    const parsed = Math.round(Number(raw) || 0);
    return parsed > 0 ? parsed : 1;
  };

  // Stage a local preference mark
  // - Individual: YES = 1 tiffin; >1 automatically moves into Extra
  // - Corporate: YES = default employee headcount; adjusting employee count keeps it at corporate meal rate unless explicitly marked Extra
  const handleStageMark = (
    customerId: string,
    newStatus: DeliveryStatus,
    quantity?: number,
    notes?: string
  ) => {
    const existingRow = (registerData?.rows || []).find(
      (r) => r.customer.id === customerId
    );
    const currentMerged = mergedRows.find((r) => r.customer.id === customerId);
    const isCorp = existingRow?.customer.customer_type === "corporate";
    const corpDefaultQty = existingRow ? getDefaultQty(existingRow) : 1;

    const isInactive =
      newStatus === "no_meal" ||
      newStatus === "not_taken" ||
      newStatus === "cancelled" ||
      newStatus === "pending";

    const nextQty = isInactive
      ? 0
      : quantity !== undefined
      ? Math.max(1, Math.round(quantity))
      : Math.max(1, currentMerged?.quantity || corpDefaultQty);

    const finalStatus: DeliveryStatus = isInactive
      ? newStatus
      : isCorp
      ? newStatus === "extra" && nextQty > corpDefaultQty
        ? "extra"
        : newStatus === "extra"
        ? "ordered"
        : newStatus
      : nextQty > 1
      ? "extra"
      : newStatus === "extra"
      ? "ordered"
      : newStatus;

    setDraftMarks((prev) => {
      const next = { ...prev };
      // If reverting back to exact saved DB state, remove from dirty map
      if (
        existingRow &&
        existingRow.effectiveStatus === finalStatus &&
        existingRow.quantity === nextQty &&
        notes === undefined
      ) {
        delete next[customerId];
      } else {
        const autoNote = isCorp
          ? finalStatus === "ordered"
            ? `Corporate order (YES - ${nextQty} employee tiffins)`
            : finalStatus === "delivered"
            ? `Corporate delivered (${nextQty} employee tiffins)`
            : finalStatus === "no_meal"
            ? "Corporate opted out (NO)"
            : finalStatus === "extra"
            ? `Corporate: ${corpDefaultQty} Regular + ${Math.max(1, nextQty - corpDefaultQty)} Extra (${nextQty} tiffins)`
            : finalStatus === "cancelled"
            ? "Cancelled"
            : finalStatus === "pending"
            ? "Reset to pending"
            : currentMerged?.deliveryRecord?.notes
          : finalStatus === "ordered"
          ? "Order placed (YES - 1 tiffin)"
          : finalStatus === "no_meal"
          ? "Opted out (NO)"
          : finalStatus === "extra"
          ? `1 Regular + ${Math.max(1, nextQty - 1)} Extra (${nextQty} tiffins)`
          : finalStatus === "cancelled"
          ? "Cancelled"
          : finalStatus === "pending"
          ? "Reset to pending"
          : currentMerged?.deliveryRecord?.notes;

        next[customerId] = {
          status: finalStatus,
          quantity: nextQty,
          notes: notes !== undefined ? notes : autoNote,
        };
      }
      return next;
    });
  };

  // Save all staged marks in ONE deduplicated batch request
  const handleSaveMarks = async () => {
    if (dirtyCount === 0) {
      showToast("All marks are already saved!");
      return;
    }

    setSaving(true);
    try {
      const marksPayload = dirtyList.map((r) => ({
        customerId: r.customer.id,
        status: r.effectiveStatus,
        quantity: r.quantity,
        notes: draftMarks[r.customer.id]?.notes,
      }));

      const res = await fetch("/api/daily-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_marks",
          dateStr: selectedDate,
          mealType: selectedMeal,
          marks: marksPayload,
          updatedBy: "admin@thusotiffin.com",
        }),
      });

      if (res.ok) {
        const result = await res.json();
        showToast(
          `Saved ${result.savedCount} mark(s)! Updated in Delivery Logs & Billing.`
        );
        await fetchRegister(selectedDate, selectedMeal);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Failed to save marks. Please try again.");
      }
    } catch (err: any) {
      console.error("Failed to save marks:", err);
      showToast("Error saving marks. Please check connection.");
    } finally {
      setSaving(false);
    }
  };

  const handleDiscardMarks = () => {
    setDraftMarks({});
    showToast("Unsaved edits discarded.");
  };

  // Mark all YES (Ordered / Extra) customers as Delivered
  const handleMarkAllDelivered = async () => {
    const orderedIds = Array.from(
      new Set(
        mergedRows
          .filter((r) => r.effectiveStatus === "ordered" || r.effectiveStatus === "extra")
          .map((r) => r.customer.id)
      )
    );

    if (orderedIds.length === 0) {
      showToast("No active YES or Extra meals pending delivery.", "info");
      return;
    }

    setSaving(true);
    try {
      // Include any other unsaved marks + flip all ordered/extra rows to delivered in ONE batch
      const marksMap = new Map<
        string,
        { customerId: string; status: DeliveryStatus; quantity: number; notes?: string }
      >();

      for (const r of dirtyList) {
        marksMap.set(r.customer.id, {
          customerId: r.customer.id,
          status: r.effectiveStatus,
          quantity: r.quantity,
          notes: draftMarks[r.customer.id]?.notes,
        });
      }

      for (const r of mergedRows) {
        if (r.effectiveStatus === "ordered" || r.effectiveStatus === "extra") {
          marksMap.set(r.customer.id, {
            customerId: r.customer.id,
            status: "delivered",
            quantity: Math.max(1, r.quantity || 1),
            notes: "Marked delivered in handover",
          });
        }
      }

      const res = await fetch("/api/daily-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_marks",
          dateStr: selectedDate,
          mealType: selectedMeal,
          marks: Array.from(marksMap.values()),
          updatedBy: "admin@thusotiffin.com",
        }),
      });

      if (res.ok) {
        showToast(
          `Marked ${orderedIds.length} active order(s) as DELIVERED! You can still edit any row anytime.`
        );
        await fetchRegister(selectedDate, selectedMeal);
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Failed to mark deliveries.", "error");
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to mark deliveries.", "error");
    } finally {
      setSaving(false);
    }
  };

  const tryChangeDate = async (nextDate: string) => {
    if (!nextDate) return;
    if (dirtyCount > 0) {
      const ok = await confirm({
        title: "Discard unsaved marks?",
        message: `You have ${dirtyCount} unsaved mark(s). Discard them and switch to ${nextDate}?`,
        confirmText: "Discard & Switch",
        variant: "danger",
      });
      if (!ok) return;
    }
    setSelectedDate(nextDate);
  };

  const tryChangeMeal = async (nextMeal: MealType) => {
    if (nextMeal === selectedMeal) return;
    if (dirtyCount > 0) {
      const ok = await confirm({
        title: "Discard unsaved marks?",
        message: `You have ${dirtyCount} unsaved mark(s). Discard them and switch to ${nextMeal.toUpperCase()}?`,
        confirmText: "Discard & Switch",
        variant: "danger",
      });
      if (!ok) return;
    }
    setSelectedMeal(nextMeal);
  };

  // Date step helper
  const handleDateShift = (days: number) => {
    const cur = new Date(`${selectedDate}T00:00:00Z`);
    cur.setUTCDate(cur.getUTCDate() + days);
    tryChangeDate(cur.toISOString().slice(0, 10));
  };

  // Filtered rows
  const filteredRows = mergedRows.filter((row) => {
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      row.customer.name.toLowerCase().includes(q) ||
      row.customer.phone.toLowerCase().includes(q) ||
      row.customer.customer_number.toLowerCase().includes(q) ||
      (row.customer.company || "").toLowerCase().includes(q) ||
      (row.customer.contact_person || "").toLowerCase().includes(q);
    if (!matchesSearch) return false;

    const custType = row.customer.customer_type || "individual";
    if (typeFilter !== "all" && custType !== typeFilter) return false;

    if (statusFilter === "all") return true;
    if (statusFilter === "yes") {
      return (
        row.effectiveStatus === "ordered" ||
        row.effectiveStatus === "delivered" ||
        row.effectiveStatus === "extra"
      );
    }
    if (statusFilter === "no") {
      return (
        row.effectiveStatus === "no_meal" ||
        row.effectiveStatus === "not_taken" ||
        row.effectiveStatus === "cancelled"
      );
    }
    return row.effectiveStatus === statusFilter;
  });

  // Calculate live kitchen counts from mergedRows (includes staged edits immediately)
  const orderedCount = mergedRows.filter(
    (r) => r.effectiveStatus === "ordered" || r.effectiveStatus === "extra"
  ).length;
  const deliveredCount = mergedRows.filter((r) => r.effectiveStatus === "delivered").length;
  const corporateOrdersTiffins = mergedRows.reduce((sum, r) => {
    if (
      r.customer.customer_type === "corporate" &&
      (r.effectiveStatus === "ordered" ||
        r.effectiveStatus === "delivered" ||
        r.effectiveStatus === "extra")
    ) {
      return sum + (r.quantity || getDefaultQty(r));
    }
    return sum;
  }, 0);
  const extraCount = mergedRows.reduce((sum, r) => {
    if (r.customer.customer_type === "corporate") {
      if (r.effectiveStatus === "extra") {
        const def = getDefaultQty(r);
        return sum + Math.max(0, (r.quantity || def) - def);
      }
      return sum;
    }
    if (r.effectiveStatus === "extra") {
      return sum + (r.quantity > 1 ? r.quantity - 1 : 1);
    }
    if (r.effectiveStatus === "ordered" || r.effectiveStatus === "delivered") {
      return sum + Math.max(0, (r.quantity || 1) - 1);
    }
    return sum;
  }, 0);
  const yesOrdersTiffins = mergedRows.reduce((sum, r) => {
    if (
      r.effectiveStatus === "ordered" ||
      r.effectiveStatus === "delivered" ||
      r.effectiveStatus === "extra"
    ) {
      return sum + (r.quantity || getDefaultQty(r));
    }
    return sum;
  }, 0);
  const noVotesCount = mergedRows.filter(
    (r) =>
      r.effectiveStatus === "no_meal" ||
      r.effectiveStatus === "not_taken" ||
      r.effectiveStatus === "cancelled"
  ).length;

  return (
    <div className="space-y-6 pb-36 md:pb-24">
      {/* Header: Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">
              Daily Tiffin Entry (WhatsApp Poll Digitizer)
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              DAILY ORDERS
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Mark daily YES / NO votes or deliveries, edit any entry anytime without duplicates, and click{" "}
            <strong className="text-stone-800">Save My Marks</strong> to sync across Delivery Logs &amp; Billing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href={`/admin/deliveries?date=${selectedDate}&meal=${selectedMeal}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 transition-colors shadow-2xs"
          >
            <span>Delivery Logs</span>
            <ExternalLink className="w-3 h-3 text-stone-400" />
          </Link>

          <button
            onClick={() => fetchRegister(selectedDate, selectedMeal)}
            disabled={loading || saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700 transition-colors shadow-2xs"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSaveMarks}
            disabled={saving || dirtyCount === 0}
            className={cn(
              "inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm",
              dirtyCount > 0
                ? "bg-amber-500 hover:bg-amber-600 text-stone-950 ring-2 ring-amber-300"
                : "bg-stone-100 text-stone-400 border border-stone-200 cursor-default"
            )}
          >
            <Save className="w-3.5 h-3.5" />
            <span>
              {saving
                ? "Saving..."
                : dirtyCount > 0
                ? `Save My Marks (${dirtyCount})`
                : "All Marks Saved"}
            </span>
          </button>
        </div>
      </div>

      {/* PROMINENT KITCHEN PREPARATION TOTALS BANNER */}
      <div className="bg-gradient-to-r from-thuso-800 to-thuso-900 text-white rounded-3xl p-5 sm:p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
              <Utensils className="w-3.5 h-3.5" />
              <span>Kitchen Order Count — {formatDate(selectedDate)}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {yesOrdersTiffins} {selectedMeal.toUpperCase()} Tiffins Active
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-300">
              <span className="px-2 py-0.5 rounded-md bg-white/10 font-semibold text-white">
                {orderedCount} Ordered (YES)
              </span>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 font-semibold text-emerald-200">
                {deliveredCount} Delivered
              </span>
              {corporateOrdersTiffins > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-indigo-500/30 font-semibold text-indigo-100">
                  {corporateOrdersTiffins} Corporate Employee Tiffins
                </span>
              )}
              {extraCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-sky-500/20 font-semibold text-sky-200">
                  {extraCount} Extra
                </span>
              )}
              <span className="px-2 py-0.5 rounded-md bg-white/5 text-stone-300">
                {noVotesCount} NO / Cancelled
              </span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            {dirtyCount > 0 && (
              <button
                type="button"
                onClick={handleSaveMarks}
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs sm:text-sm shadow-md transition-all"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? "Saving..." : `Save My Marks (${dirtyCount})`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleMarkAllDelivered}
              disabled={saving || orderedCount === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-stone-950 font-bold text-xs sm:text-sm shadow-md transition-all"
            >
              <Truck className="w-4 h-4" />
              <span>Mark YES Orders Delivered ({orderedCount})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Date & Meal Selector Controls */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Date Navigator */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleDateShift(-1)}
            className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
            title="Previous Day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50">
            <CalendarIcon className="w-4 h-4 text-thuso-600" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => tryChangeDate(e.target.value)}
              className="bg-transparent text-xs sm:text-sm font-bold text-stone-800 outline-none cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={() => handleDateShift(1)}
            className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
            title="Next Day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => tryChangeDate(todayDate)}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border",
              selectedDate === todayDate
                ? "bg-thuso-600 text-white border-thuso-600"
                : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
            )}
          >
            Today ({formatShortDateIST(todayDate)})
          </button>
        </div>

        {/* Meal Selector Tabs (Lunch vs Dinner) */}
        <div className="flex items-center p-1 rounded-xl bg-stone-100 border border-stone-200 self-start md:self-auto">
          <button
            type="button"
            onClick={() => tryChangeMeal("lunch")}
            className={cn(
              "flex items-center gap-2 px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all",
              selectedMeal === "lunch"
                ? "bg-white text-amber-700 shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            )}
          >
            <Sun className={cn("w-4 h-4", selectedMeal === "lunch" ? "text-amber-500" : "text-stone-400")} />
            <span>Lunch Orders</span>
          </button>

          <button
            type="button"
            onClick={() => tryChangeMeal("dinner")}
            className={cn(
              "flex items-center gap-2 px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all",
              selectedMeal === "dinner"
                ? "bg-white text-blue-700 shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            )}
          >
            <Moon className={cn("w-4 h-4", selectedMeal === "dinner" ? "text-blue-500" : "text-stone-400")} />
            <span>Dinner Orders</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher, Search & Status Filter */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search customer by name, phone, or THU ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as "all" | "individual" | "corporate")}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 cursor-pointer"
          >
            <option value="all">All Types</option>
            <option value="individual">Individual</option>
            <option value="corporate">Corporate Companies</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 cursor-pointer"
          >
            <option value="all">All Statuses ({mergedRows.length})</option>
            <option value="yes">All Active (YES / Delivered / Extra)</option>
            <option value="ordered">Ordered (YES) Only ({orderedCount})</option>
            <option value="delivered">Delivered Only ({deliveredCount})</option>
            <option value="extra">Extra Only ({extraCount})</option>
            <option value="no">NO / Cancelled ({noVotesCount})</option>
            <option value="pending">Pending Vote</option>
          </select>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="text-stone-500">Quick Mode:</span>
          <button
            type="button"
            onClick={() => setActiveTabMode("poll")}
            className={cn(
              "px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1.5",
              activeTabMode === "poll"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
            )}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp Poll (Yes / No)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTabMode("delivery")}
            className={cn(
              "px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1.5",
              activeTabMode === "delivery"
                ? "bg-thuso-600 text-white border-thuso-600 shadow-2xs"
                : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
            )}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Delivery Handover</span>
          </button>
        </div>
      </div>

      {/* Customer Entry Table */}
      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        {loading ? (
          <div className="p-5">
            <TableRowsSkeleton rows={6} cols={4} />
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-16 text-center text-stone-500">
            <Info className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-stone-800">No customers match this filter</p>
            <p className="text-xs text-stone-400 mt-1">
              Clear your search/filter or add new customers to track daily orders.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {/* Table Header */}
            <div className="hidden md:grid md:grid-cols-12 gap-4 px-6 py-3 bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <div className="col-span-3">Customer Name</div>
              <div className="col-span-3">Area / Saved Status</div>
              <div className="col-span-6 text-center">
                {activeTabMode === "poll"
                  ? "Mark Preference (Click Save My Marks after marking)"
                  : "Handover Status (Fully Editable Anytime)"}
              </div>
            </div>

            {/* Customer Rows */}
            {filteredRows.map((row) => {
              const statusInfo = getDeliveryStatusDetails(row.effectiveStatus);
              const isCorp = row.customer.customer_type === "corporate";
              const defaultQty = getDefaultQty(row);
              const isOrdered = row.effectiveStatus === "ordered";
              const isDelivered = row.effectiveStatus === "delivered";
              const isExtra = row.effectiveStatus === "extra";
              const isNo =
                row.effectiveStatus === "no_meal" ||
                row.effectiveStatus === "not_taken";
              const isCancelled = row.effectiveStatus === "cancelled";
              const isActiveMeal = isOrdered || isDelivered || isExtra;
              const regularRate =
                selectedMeal === "lunch"
                  ? Number(row.subscription?.lunch_rate ?? row.effectivePrice ?? 60)
                  : Number(row.subscription?.dinner_rate ?? row.effectivePrice ?? 60);
              const extraRate = Number(row.subscription?.extra_meal_rate ?? 70);
              const activeQty = isActiveMeal ? Math.max(1, row.quantity || defaultQty) : defaultQty;
              const corpExtraQty = isCorp && isExtra ? Math.max(0, activeQty - defaultQty) : 0;
              const corpRegQty = isCorp && isExtra ? Math.min(activeQty, defaultQty) : activeQty;
              const displayAmount = isCorp
                ? isExtra && activeQty > defaultQty
                  ? defaultQty * regularRate + corpExtraQty * extraRate
                  : activeQty * regularRate
                : activeQty > 1
                ? regularRate + (activeQty - 1) * extraRate
                : regularRate;

              return (
                <div
                  key={row.customer.id}
                  className={cn(
                    "p-4 sm:px-6 sm:py-3.5 md:grid md:grid-cols-12 gap-4 items-center transition-colors",
                    row.isDirty
                      ? "bg-amber-50/50 border-l-4 border-l-amber-500"
                      : isDelivered
                      ? "bg-emerald-50/40"
                      : isOrdered || isExtra
                      ? isCorp
                        ? "bg-indigo-50/35"
                        : "bg-sky-50/25"
                      : isNo || isCancelled
                      ? "bg-stone-50/60"
                      : "bg-white"
                  )}
                >
                  {/* Customer Info */}
                  <div className="md:col-span-3 flex items-center justify-between md:justify-start gap-3">
                    <div>
                      <div className="font-extrabold text-stone-900 text-sm flex items-center flex-wrap gap-1.5">
                        <span>{row.customer.name}</span>
                        {isCorp && (
                          <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200 uppercase">
                            <Building2 className="w-2.5 h-2.5" />
                            Corporate
                          </span>
                        )}
                        {row.isDirty && (
                          <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-200 text-amber-900 uppercase">
                            Unsaved
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-stone-400 font-medium flex items-center flex-wrap gap-1.5 mt-0.5 tabular-nums">
                        <span>{row.customer.customer_number}</span>
                        <span>•</span>
                        <span>{formatCurrency(displayAmount)}</span>
                        {activeQty > 1 && (
                          <span
                            className={cn(
                              "text-[10px] font-bold",
                              isCorp ? "text-indigo-700" : "text-amber-700"
                            )}
                          >
                            ({activeQty} {isCorp ? "emp." : ""} tiffins)
                          </span>
                        )}
                      </div>
                      {isCorp && row.customer.contact_person && (
                        <div className="text-[10px] text-indigo-700 font-medium mt-0.5">
                          HR / Contact: {row.customer.contact_person}
                        </div>
                      )}
                    </div>

                    {/* Mobile Status Badge */}
                    <span
                      className={cn(
                        "md:hidden px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border whitespace-nowrap",
                        statusInfo.color
                      )}
                    >
                      {statusInfo.shortLabel}
                    </span>
                  </div>

                  {/* Delivery Notes, Address & Current Saved Status */}
                  <div className="md:col-span-3 text-xs text-stone-500 mt-2 md:mt-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={cn(
                          "hidden md:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                          statusInfo.color
                        )}
                      >
                        {statusInfo.label}
                      </span>
                      {isCorp && !isExtra && (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                          Default: {defaultQty} {selectedMeal}
                        </span>
                      )}
                      {isExtra && !isCorp && (row.quantity || 1) > 1 && (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                          1 Regular + {(row.quantity || 2) - 1} Extra
                        </span>
                      )}
                      {isExtra && isCorp && corpExtraQty > 0 && (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                          {corpRegQty} Regular + {corpExtraQty} Extra
                        </span>
                      )}
                    </div>
                    <div className="truncate text-[11px] text-stone-500">
                      {row.customer.address}
                    </div>
                    {row.customer.delivery_notes && (
                      <div className="text-[11px] text-amber-800 font-medium truncate">
                        📌 {row.customer.delivery_notes}
                      </div>
                    )}
                  </div>

                  {/* Editable Action Controls + Quantity Stepper */}
                  <div className="md:col-span-6 flex flex-wrap items-center justify-end md:justify-center gap-1.5 mt-3 md:mt-0">
                    {activeTabMode === "poll" ? (
                      <>
                        {/* YES (Individual: 1 tiffin; Corporate: default employee count) */}
                        <button
                          type="button"
                          onClick={() =>
                            handleStageMark(row.customer.id, "ordered", defaultQty)
                          }
                          className={cn(
                            "px-3.5 py-1.5 rounded-xl text-xs font-extrabold transition-all border flex items-center gap-1",
                            isOrdered
                              ? isCorp
                                ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                                : "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-white border-stone-200 text-stone-700 hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800"
                          )}
                          title={
                            isCorp
                              ? `Mark as YES (${defaultQty} employee tiffins)`
                              : "Mark as YES (1 tiffin taken)"
                          }
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {isCorp
                              ? `YES (${isOrdered ? activeQty : defaultQty})`
                              : "YES (1 Tiffin)"}
                          </span>
                        </button>

                        {/* NO */}
                        <button
                          type="button"
                          onClick={() =>
                            handleStageMark(row.customer.id, "no_meal", 0)
                          }
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1",
                            isNo
                              ? "bg-stone-700 text-white border-stone-700 shadow-sm"
                              : "bg-white border-stone-200 text-stone-500 hover:border-stone-400 hover:bg-stone-100 hover:text-stone-800"
                          )}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>NO</span>
                        </button>

                        {/* +Extra */}
                        <button
                          type="button"
                          onClick={() =>
                            handleStageMark(
                              row.customer.id,
                              "extra",
                              isCorp
                                ? isExtra
                                  ? activeQty + 1
                                  : defaultQty + 1
                                : isExtra
                                ? (row.quantity || 2) + 1
                                : 2
                            )
                          }
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1",
                            isExtra
                              ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                              : "bg-white border-stone-200 text-sky-700 hover:border-sky-500 hover:bg-sky-50"
                          )}
                          title={
                            isCorp
                              ? `Add extra guest meal above default ${defaultQty}`
                              : "Mark >1 tiffin taken (adds additional tiffins into Extra)"
                          }
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>
                            {isExtra && (isCorp ? corpExtraQty > 0 : (row.quantity || 1) > 1)
                              ? `+Extra (${isCorp ? corpExtraQty : (row.quantity || 2) - 1})`
                              : "+Extra"}
                          </span>
                        </button>
                      </>
                    ) : (
                      <>
                        {/* DELIVERY HANDOVER MODE — ALL OPTIONS EDITABLE */}
                        <button
                          type="button"
                          onClick={() =>
                            handleStageMark(
                              row.customer.id,
                              "delivered",
                              Math.max(1, row.quantity || defaultQty)
                            )
                          }
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-bold transition-all border",
                            isDelivered
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-white border-stone-200 text-stone-700 hover:bg-emerald-50 hover:border-emerald-500"
                          )}
                        >
                          Delivered
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleStageMark(
                              row.customer.id,
                              "ordered",
                              Math.max(1, row.quantity || defaultQty)
                            )
                          }
                          className={cn(
                            "px-3 py-1.5 rounded-xl text-xs font-bold transition-all border",
                            isOrdered
                              ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                              : "bg-white border-stone-200 text-stone-700 hover:bg-blue-50 hover:border-blue-500"
                          )}
                          title="Revert or mark as YES (Ordered)"
                        >
                          YES (Order)
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleStageMark(row.customer.id, "no_meal", 0)
                          }
                          className={cn(
                            "px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all border",
                            isNo
                              ? "bg-stone-700 text-white border-stone-700 shadow-sm"
                              : "bg-white border-stone-200 text-stone-600 hover:bg-stone-100"
                          )}
                        >
                          NO
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleStageMark(row.customer.id, "cancelled", 0)
                          }
                          className={cn(
                            "px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all border",
                            isCancelled
                              ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                              : "bg-white border-stone-200 text-stone-600 hover:bg-rose-50 hover:border-rose-500"
                          )}
                        >
                          Cancelled
                        </button>
                      </>
                    )}

                    {/* Quantity Stepper when active (Direct editable input for corporate employee headcount) */}
                    {isActiveMeal && (
                      <div className="inline-flex items-center rounded-xl border border-stone-200 bg-white overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
                            const nextQty = Math.max(1, (row.quantity || defaultQty) - 1);
                            const nextStatus = isCorp
                              ? isExtra && nextQty <= defaultQty
                                ? "ordered"
                                : row.effectiveStatus
                              : nextQty === 1 && row.effectiveStatus === "extra"
                              ? "ordered"
                              : row.effectiveStatus;
                            handleStageMark(row.customer.id, nextStatus, nextQty);
                          }}
                          className="px-1.5 py-1.5 text-stone-500 hover:bg-stone-100"
                          title="Decrease quantity"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        {isCorp ? (
                          <input
                            type="number"
                            min={1}
                            value={activeQty}
                            onChange={(e) => {
                              const parsed = parseInt(e.target.value, 10);
                              if (!isNaN(parsed) && parsed >= 1) {
                                handleStageMark(
                                  row.customer.id,
                                  row.effectiveStatus,
                                  parsed
                                );
                              }
                            }}
                            aria-label={`Employee tiffin count for ${row.customer.name}`}
                            className="w-12 text-center text-xs font-extrabold font-mono text-indigo-800 focus:outline-none py-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          />
                        ) : (
                          <span className="px-2 text-xs font-extrabold font-mono text-stone-800">
                            {row.quantity || 1}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleStageMark(
                              row.customer.id,
                              isCorp ? row.effectiveStatus : "extra",
                              (row.quantity || defaultQty) + 1
                            )
                          }
                          className="px-1.5 py-1.5 text-stone-500 hover:bg-stone-100"
                          title={
                            isCorp
                              ? "Add 1 employee tiffin"
                              : "Add extra tiffin (>1 moves into Extra)"
                          }
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    {/* Reset to Pending anytime */}
                    {row.effectiveStatus !== "pending" && (
                      <button
                        type="button"
                        onClick={() =>
                          handleStageMark(row.customer.id, "pending", 0)
                        }
                        className="p-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-400 hover:text-stone-700"
                        title="Reset back to Pending"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Bottom Save Bar when there are unsaved changes */}
      {dirtyCount > 0 && (
        <div className="fixed bottom-20 left-3 right-3 md:bottom-5 md:left-72 md:right-6 z-40">
          <div className="max-w-4xl mx-auto bg-[#181c24] text-white rounded-2xl px-4 sm:px-6 py-3.5 shadow-2xl border border-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
              <span>
                <strong className="text-[#e5a93c]">{dirtyCount} unsaved change(s)</strong> for{" "}
                <strong>{formatDate(selectedDate)}</strong> ({selectedMeal.toUpperCase()}). Save to update Delivery Logs.
              </span>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={handleDiscardMarks}
                disabled={saving}
                className="px-3.5 py-2 rounded-xl border border-stone-600 text-xs font-semibold text-stone-300 hover:bg-stone-800 transition-colors"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={handleSaveMarks}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-extrabold text-xs shadow-md transition-all"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving..." : `Save My Marks (${dirtyCount})`}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
