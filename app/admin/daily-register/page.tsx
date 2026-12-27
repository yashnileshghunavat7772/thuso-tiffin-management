"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  Coffee,
  Sun,
  Cookie,
  Moon,
  Search,
  CheckCircle2,
  XCircle,
  PlusCircle,
  RefreshCw,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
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
  SlidersHorizontal,
} from "lucide-react";
import { MealType, DeliveryStatus, DailyRegisterRow, DailyMenuOption } from "@/types";
import { MENU_CATEGORY_MAP } from "@/lib/menuMeta";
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
  price?: number;
  menuItemId?: string | null;
  menuItemName?: string | null;
  menuSource?: "universal" | "company" | null;
}

const DAILY_MEAL_TABS: {
  id: MealType;
  label: string;
  shortLabel: string;
  activeText: string;
  activeIcon: string;
}[] = [
  {
    id: "breakfast",
    label: "Breakfast",
    shortLabel: "Breakfast",
    activeText: "text-amber-700",
    activeIcon: "text-amber-500",
  },
  {
    id: "lunch",
    label: "Lunch",
    shortLabel: "Lunch",
    activeText: "text-emerald-700",
    activeIcon: "text-emerald-600",
  },
  {
    id: "refreshment",
    label: "Refreshment",
    shortLabel: "Refreshment",
    activeText: "text-rose-700",
    activeIcon: "text-rose-500",
  },
  {
    id: "dinner",
    label: "Dinner",
    shortLabel: "Dinner",
    activeText: "text-blue-700",
    activeIcon: "text-blue-500",
  },
];

function MealTabIcon({ meal, className }: { meal: MealType; className?: string }) {
  if (meal === "breakfast") return <Coffee className={className} />;
  if (meal === "lunch") return <Sun className={className} />;
  if (meal === "refreshment") return <Cookie className={className} />;
  return <Moon className={className} />;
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
    universalMenuOptions?: DailyMenuOption[];
    defaultMenuItemId?: string | null;
  } | null>(null);
  const [savingDefaultMenu, setSavingDefaultMenu] = useState(false);
  const [selectedCorpDefaultId, setSelectedCorpDefaultId] = useState<string>("");
  const [savingCorpDefaultMenu, setSavingCorpDefaultMenu] = useState(false);
  const [showDefaults, setShowDefaults] = useState(false);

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
      if (
        qMeal === "breakfast" ||
        qMeal === "lunch" ||
        qMeal === "refreshment" ||
        qMeal === "dinner"
      ) {
        setSelectedMeal(qMeal);
      }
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (dirtyCount > 0 && !saving) {
          handleSaveMarks();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Compute effective rows merging saved DB rows + unsaved local draftMarks
  const mergedRows = useMemo(() => {
    return (registerData?.rows || []).map((row) => {
      const draft = draftMarks[row.customer.id];
      if (!draft) {
        return { ...row, isDirty: false };
      }
      const nextMenuId =
        draft.menuItemId !== undefined
          ? draft.menuItemId
          : row.selectedMenuItemId ?? null;
      const nextMenuName =
        draft.menuItemName !== undefined
          ? draft.menuItemName
          : row.selectedMenuItemName ?? null;
      const nextMenuSource =
        draft.menuSource !== undefined
          ? draft.menuSource
          : row.selectedMenuSource ?? null;
      const nextPrice =
        draft.price !== undefined ? draft.price : row.effectivePrice;

      const isMenuChanged =
        (nextMenuId || null) !== (row.selectedMenuItemId || null) ||
        (draft.price !== undefined && draft.price !== row.effectivePrice);

      return {
        ...row,
        effectiveStatus: draft.status,
        effectivePrice: nextPrice,
        quantity: draft.quantity,
        selectedMenuItemId: nextMenuId,
        selectedMenuItemName: nextMenuName,
        selectedMenuSource: nextMenuSource,
        isDirty:
          draft.status !== row.effectiveStatus ||
          draft.quantity !== row.quantity ||
          isMenuChanged,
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
      selectedMeal === "breakfast"
        ? row.customer.default_breakfast_qty
        : selectedMeal === "refreshment"
        ? row.customer.default_refreshment_qty
        : selectedMeal === "lunch"
        ? row.customer.default_lunch_qty
        : row.customer.default_dinner_qty;
    const parsed = Math.round(Number(raw) || 0);
    return parsed > 0 ? parsed : 1;
  };

  const universalMenuOptions = registerData?.universalMenuOptions || [];
  const defaultMenuItemId = registerData?.defaultMenuItemId || null;

  const handleSetDefaultMenuForIndividuals = async (nextItemId: string) => {
    setSavingDefaultMenu(true);
    try {
      const targetId = nextItemId || defaultMenuItemId;
      if (!targetId) return;
      const res = await fetch(`/api/menu/${targetId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_default: Boolean(nextItemId) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Could not save default menu item", "error");
        return;
      }

      const pickedItem = nextItemId
        ? universalMenuOptions.find((o) => o.id === nextItemId)
        : null;
      showToast(
        pickedItem
          ? `Default ${selectedMeal} for individuals set to "${pickedItem.name}" (${formatCurrency(pickedItem.rate)})`
          : `Cleared default ${selectedMeal} menu for individuals`
      );
      await fetchRegister(selectedDate, selectedMeal);
    } catch (err: any) {
      showToast(err.message || "Error updating default menu", "error");
    } finally {
      setSavingDefaultMenu(false);
    }
  };

  const handleApplyDefaultToIndividuals = () => {
    if (!defaultMenuItemId) {
      showToast(`Pick a default ${selectedMeal} menu item first`, "info");
      return;
    }
    const picked = universalMenuOptions.find((o) => o.id === defaultMenuItemId);
    if (!picked) return;

    let applied = 0;
    setDraftMarks((prev) => {
      const next = { ...prev };
      for (const row of mergedRows) {
        if (row.customer.customer_type === "corporate") continue;
        const st = row.effectiveStatus;
        if (st === "no_meal" || st === "not_taken" || st === "cancelled") continue;
        const qty = st === "pending" ? 0 : Math.max(1, row.quantity || 1);
        next[row.customer.id] = {
          status: st,
          quantity: qty,
          price: picked.rate,
          menuItemId: picked.id,
          menuItemName: picked.name,
          menuSource: "universal",
          notes: prev[row.customer.id]?.notes,
        };
        applied++;
      }
      return next;
    });
    showToast(
      `Applied "${picked.name}" (${formatCurrency(picked.rate)}) to ${applied} individual customer(s). Click Save My Marks to save.`
    );
  };

  const corporateRows = useMemo(
    () => (registerData?.rows || []).filter((r) => r.customer.customer_type === "corporate"),
    [registerData]
  );

  useEffect(() => {
    if (corporateRows.length === 0) {
      setSelectedCorpDefaultId("");
      return;
    }
    if (!corporateRows.some((r) => r.customer.id === selectedCorpDefaultId)) {
      setSelectedCorpDefaultId(corporateRows[0].customer.id);
    }
  }, [corporateRows, selectedCorpDefaultId]);

  const activeCorpRow = useMemo(
    () => corporateRows.find((r) => r.customer.id === selectedCorpDefaultId) || null,
    [corporateRows, selectedCorpDefaultId]
  );

  const activeCorpMealOptions = useMemo(
    () =>
      (activeCorpRow?.menuOptions || []).filter(
        (opt) => !opt.category || opt.category === selectedMeal
      ),
    [activeCorpRow, selectedMeal]
  );

  const handleSetDefaultMenuForCorporate = async (corpCustomerId: string, nextItemId: string) => {
    const corpRow = corporateRows.find((r) => r.customer.id === corpCustomerId);
    if (!corpRow) return;
    const currentDefaultId = corpRow.defaultCompanyMenuItemId || null;
    const targetItemId = nextItemId || currentDefaultId;
    if (!targetItemId) return;

    setSavingCorpDefaultMenu(true);
    try {
      const res = await fetch(`/api/customers/${corpCustomerId}/menu/${targetItemId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_default: Boolean(nextItemId) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data?.error || "Could not save corporate default menu", "error");
        return;
      }
      const pickedItem = nextItemId
        ? (corpRow.menuOptions || []).find((o) => o.id === nextItemId)
        : null;
      showToast(
        pickedItem
          ? `Default ${selectedMeal} for ${corpRow.customer.name} set to "${pickedItem.name}" (${formatCurrency(pickedItem.rate)})`
          : `Cleared default ${selectedMeal} menu for ${corpRow.customer.name}`
      );
      await fetchRegister(selectedDate, selectedMeal);
    } catch (err: any) {
      showToast(err.message || "Error updating corporate default menu", "error");
    } finally {
      setSavingCorpDefaultMenu(false);
    }
  };

  const handleApplyDefaultToCorporate = () => {
    if (!activeCorpRow || !activeCorpRow.defaultCompanyMenuItemId) {
      showToast(`Pick a default ${selectedMeal} item for this company first`, "info");
      return;
    }
    const picked = (activeCorpRow.menuOptions || []).find(
      (o) => o.id === activeCorpRow.defaultCompanyMenuItemId
    );
    if (!picked) return;
    const currentMerged = mergedRows.find((r) => r.customer.id === activeCorpRow.customer.id);
    const st = currentMerged?.effectiveStatus || "pending";
    const qty = st === "pending" ? 0 : Math.max(1, currentMerged?.quantity || getDefaultQty(activeCorpRow));
    setDraftMarks((prev) => ({
      ...prev,
      [activeCorpRow.customer.id]: {
        status: st,
        quantity: qty,
        price: picked.rate,
        menuItemId: picked.id,
        menuItemName: picked.name,
        menuSource: "company",
        notes: prev[activeCorpRow.customer.id]?.notes,
      },
    }));
    showToast(
      `Applied "${picked.name}" (${formatCurrency(picked.rate)}) to ${activeCorpRow.customer.name}. Click Save My Marks to save.`
    );
  };

  // Pick Menu of the Day for any row (corporate company item or universal menu item for individual)
  const handleSelectMenuOfDay = (
    customerId: string,
    selectedValue: string,
    options: DailyMenuOption[]
  ) => {
    const existingRow = (registerData?.rows || []).find(
      (r) => r.customer.id === customerId
    );
    const currentMerged = mergedRows.find((r) => r.customer.id === customerId);
    if (!existingRow || !currentMerged) return;

    const defaultQty = getDefaultQty(existingRow);
    const isCorpRow = existingRow.customer.customer_type === "corporate";
    const defaultPlanPrice = isCorpRow
      ? 0
      : selectedMeal === "lunch"
      ? Number(existingRow.subscription?.lunch_rate ?? 60)
      : selectedMeal === "dinner"
      ? Number(existingRow.subscription?.dinner_rate ?? 60)
      : 0;

    // Preserve active status, or mark ordered immediately when picking a menu item on a pending row
    const nextStatus: DeliveryStatus =
      currentMerged.effectiveStatus === "pending" && selectedValue
        ? "ordered"
        : currentMerged.effectiveStatus;
    const isInactive =
      nextStatus === "no_meal" ||
      nextStatus === "not_taken" ||
      nextStatus === "cancelled" ||
      nextStatus === "pending";
    const nextQty = isInactive
      ? 0
      : Math.max(1, currentMerged.quantity || defaultQty);

    if (!selectedValue) {
      setDraftMarks((prev) => ({
        ...prev,
        [customerId]: {
          status: currentMerged.effectiveStatus,
          quantity: currentMerged.quantity,
          price: defaultPlanPrice,
          menuItemId: null,
          menuItemName: null,
          menuSource: null,
          notes: prev[customerId]?.notes,
        },
      }));
      return;
    }

    const picked = options.find((o) => o.id === selectedValue);
    if (!picked) return;

    setDraftMarks((prev) => ({
      ...prev,
      [customerId]: {
        status: nextStatus,
        quantity: nextQty,
        price: picked.rate,
        menuItemId: picked.id,
        menuItemName: picked.name,
        menuSource: picked.source,
        notes: prev[customerId]?.notes,
      },
    }));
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
      const prevDraft = prev[customerId];
      const keepMenuId =
        prevDraft?.menuItemId !== undefined
          ? prevDraft.menuItemId
          : existingRow?.selectedMenuItemId ?? null;
      const keepMenuName =
        prevDraft?.menuItemName !== undefined
          ? prevDraft.menuItemName
          : existingRow?.selectedMenuItemName ?? null;
      const keepMenuSource =
        prevDraft?.menuSource !== undefined
          ? prevDraft.menuSource
          : existingRow?.selectedMenuSource ?? null;
      const keepPrice =
        prevDraft?.price !== undefined ? prevDraft.price : existingRow?.effectivePrice;
      const menuUnchanged =
        (keepMenuId || null) === (existingRow?.selectedMenuItemId || null) &&
        keepPrice === existingRow?.effectivePrice;

      // If reverting back to exact saved DB state, remove from dirty map
      if (
        existingRow &&
        existingRow.effectiveStatus === finalStatus &&
        existingRow.quantity === nextQty &&
        menuUnchanged &&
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
          price: keepPrice,
          menuItemId: keepMenuId,
          menuItemName: keepMenuName,
          menuSource: keepMenuSource,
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
        price: draftMarks[r.customer.id]?.price,
        menuItemId: draftMarks[r.customer.id]?.menuItemId,
        menuItemName: draftMarks[r.customer.id]?.menuItemName,
        menuSource: draftMarks[r.customer.id]?.menuSource,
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
        {
          customerId: string;
          status: DeliveryStatus;
          quantity: number;
          price?: number;
          menuItemId?: string | null;
          menuItemName?: string | null;
          menuSource?: "universal" | "company" | null;
          notes?: string;
        }
      >();

      for (const r of dirtyList) {
        marksMap.set(r.customer.id, {
          customerId: r.customer.id,
          status: r.effectiveStatus,
          quantity: r.quantity,
          price: draftMarks[r.customer.id]?.price,
          menuItemId: draftMarks[r.customer.id]?.menuItemId,
          menuItemName: draftMarks[r.customer.id]?.menuItemName,
          menuSource: draftMarks[r.customer.id]?.menuSource,
          notes: draftMarks[r.customer.id]?.notes,
        });
      }

      for (const r of mergedRows) {
        if (r.effectiveStatus === "ordered" || r.effectiveStatus === "extra") {
          marksMap.set(r.customer.id, {
            customerId: r.customer.id,
            status: "delivered",
            quantity: Math.max(1, r.quantity || 1),
            price: draftMarks[r.customer.id]?.price ?? r.effectivePrice,
            menuItemId:
              draftMarks[r.customer.id]?.menuItemId !== undefined
                ? draftMarks[r.customer.id]?.menuItemId
                : r.selectedMenuItemId,
            menuItemName:
              draftMarks[r.customer.id]?.menuItemName !== undefined
                ? draftMarks[r.customer.id]?.menuItemName
                : r.selectedMenuItemName,
            menuSource:
              draftMarks[r.customer.id]?.menuSource !== undefined
                ? draftMarks[r.customer.id]?.menuSource
                : r.selectedMenuSource,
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
  const pendingVotesCount = mergedRows.filter((r) => r.effectiveStatus === "pending").length;
  const markedCount = Math.max(0, mergedRows.length - pendingVotesCount);
  const markedPct =
    mergedRows.length > 0 ? Math.round((markedCount / mergedRows.length) * 100) : 0;

  const handleMarkPendingYes = () => {
    const pendingRows = mergedRows.filter((r) => r.effectiveStatus === "pending");
    if (pendingRows.length === 0) {
      showToast("No pending customers left to mark.", "info");
      return;
    }
    setDraftMarks((prev) => {
      const next = { ...prev };
      for (const row of pendingRows) {
        const defQty = getDefaultQty(row);
        const isCorpRow = row.customer.customer_type === "corporate";
        next[row.customer.id] = {
          status: "ordered",
          quantity: defQty,
          price: prev[row.customer.id]?.price ?? row.effectivePrice,
          menuItemId:
            prev[row.customer.id]?.menuItemId !== undefined
              ? prev[row.customer.id]?.menuItemId
              : row.selectedMenuItemId ?? null,
          menuItemName:
            prev[row.customer.id]?.menuItemName !== undefined
              ? prev[row.customer.id]?.menuItemName
              : row.selectedMenuItemName ?? null,
          menuSource:
            prev[row.customer.id]?.menuSource !== undefined
              ? prev[row.customer.id]?.menuSource
              : row.selectedMenuSource ?? null,
          notes: isCorpRow
            ? `Corporate order (YES - ${defQty} employee tiffins)`
            : "Order placed (YES - 1 tiffin)",
        };
      }
      return next;
    });
    showToast(
      `Staged ${pendingRows.length} pending customer(s) as YES! Flip any opt-outs to NO, then click Save My Marks.`
    );
  };
  const estMealBilling = mergedRows.reduce((sum, r) => {
    const st = r.effectiveStatus;
    if (st !== "ordered" && st !== "delivered" && st !== "extra") return sum;
    const isCorpRow = r.customer.customer_type === "corporate";
    const defQty = getDefaultQty(r);
    const activeQty = Math.max(1, r.quantity || defQty);
    const defPlanRate = isCorpRow
      ? 0
      : selectedMeal === "lunch"
      ? Number(r.subscription?.lunch_rate ?? 60)
      : selectedMeal === "dinner"
      ? Number(r.subscription?.dinner_rate ?? 60)
      : 0;
    const regRate = Number(r.effectivePrice ?? defPlanRate);
    const exRate = isCorpRow ? 0 : Number(r.subscription?.extra_meal_rate ?? 70);
    if (r.selectedMenuItemId) return sum + activeQty * regRate;
    if (isCorpRow) {
      if (regRate <= 0) return sum;
      return sum + activeQty * regRate;
    }
    return sum + (activeQty > 1 ? regRate + (activeQty - 1) * exRate : regRate);
  }, 0);
  const mealUnitLabel =
    selectedMeal === "breakfast"
      ? "Breakfast Items"
      : selectedMeal === "refreshment"
      ? "Refreshments"
      : selectedMeal === "dinner"
      ? "Dinner Tiffins"
      : "Lunch Tiffins";
  const hasActiveFilters =
    searchQuery.trim() !== "" || typeFilter !== "all" || statusFilter !== "all";

  const activeDefaultIndividual = defaultMenuItemId
    ? universalMenuOptions.find((o) => o.id === defaultMenuItemId) || null
    : null;
  const activeDefaultCorp = activeCorpRow?.defaultCompanyMenuItemId
    ? activeCorpMealOptions.find((o) => o.id === activeCorpRow.defaultCompanyMenuItemId) || null
    : null;
  const activeMealLabel = MENU_CATEGORY_MAP[selectedMeal]?.label || selectedMeal;

  return (
    <div className="space-y-3.5 sm:space-y-5 pb-36 md:pb-24">
      {/* Header: Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-stone-900">
              <span className="sm:hidden">Daily Register</span>
              <span className="hidden sm:inline">Daily Tiffin Entry (WhatsApp Poll Digitizer)</span>
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              DAILY ORDERS
            </span>
          </div>
          <p className="hidden sm:block text-xs text-stone-500 mt-0.5">
            Mark daily YES / NO votes or deliveries, edit any entry anytime without duplicates, and click{" "}
            <strong className="text-stone-800">Save My Marks</strong> to sync across Delivery Logs &amp; Billing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href={`/admin/deliveries?date=${selectedDate}&meal=${selectedMeal}`}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 transition-colors shadow-2xs"
          >
            <span>Logs</span>
            <ExternalLink className="w-3 h-3 text-stone-400" />
          </Link>

          <button
            onClick={() => fetchRegister(selectedDate, selectedMeal)}
            disabled={loading || saving}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700 transition-colors shadow-2xs"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSaveMarks}
            disabled={saving || dirtyCount === 0}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm",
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
                ? `Save (${dirtyCount})`
                : "Saved"}
            </span>
          </button>
        </div>
      </div>

      {/* PROMINENT KITCHEN PREPARATION TOTALS BANNER */}
      <div className="hero-charcoal text-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 shadow-xl border border-stone-700/70">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-5">
          <div className="space-y-1.5 sm:space-y-2">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[10px] sm:text-[11px] font-bold tracking-wide">
              <Utensils className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
              <span>Kitchen Count — {formatDate(selectedDate)}</span>
            </div>
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <span>{yesOrdersTiffins} {mealUnitLabel} Active</span>
              {estMealBilling > 0 && (
                <span className="text-sm sm:text-base font-bold text-[#E5A93C] tabular-nums">
                  Est. {formatCurrency(estMealBilling)}
                </span>
              )}
            </h2>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px] text-stone-200">
              <span className="px-2 py-0.5 rounded-full bg-white/[0.08] border border-white/15 font-semibold text-white">
                {orderedCount} YES
              </span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 font-semibold text-emerald-200">
                {deliveredCount} Delivered
              </span>
              {corporateOrdersTiffins > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-indigo-500/25 border border-indigo-400/35 font-semibold text-indigo-100">
                  {corporateOrdersTiffins} Corp
                </span>
              )}
              {extraCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/30 font-semibold text-sky-200">
                  {extraCount} Extra
                </span>
              )}
              <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/10 text-stone-300">
                {noVotesCount} NO
              </span>
            </div>
            {/* Poll Completion Progress Bar */}
            {mergedRows.length > 0 && (
              <div className="pt-1 max-w-md space-y-1">
                <div className="flex items-center justify-between text-[11px] font-semibold text-stone-300 tabular-nums">
                  <span>
                    Marked: <strong className="text-white">{markedCount}/{mergedRows.length}</strong> ({markedPct}%)
                  </span>
                  <span className={pendingVotesCount > 0 ? "text-amber-300" : "text-emerald-300"}>
                    {pendingVotesCount > 0 ? `${pendingVotesCount} pending` : "All caught up ✓"}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      pendingVotesCount === 0 ? "bg-emerald-400" : "bg-amber-400"
                    )}
                    style={{ width: `${markedPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {pendingVotesCount > 0 && (
              <button
                type="button"
                onClick={handleMarkPendingYes}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs transition-all"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                <span>Mark Pending YES ({pendingVotesCount})</span>
              </button>
            )}

            {dirtyCount > 0 && (
              <button
                type="button"
                onClick={handleSaveMarks}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-xs shadow-md transition-all"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? "Saving..." : `Save Marks (${dirtyCount})`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleMarkAllDelivered}
              disabled={saving || orderedCount === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-stone-950 font-bold text-xs shadow-md transition-all"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Deliver YES ({orderedCount})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Date, Meal Tabs & Collapsible Defaults Strip */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-3 sm:p-4 card-elevated space-y-2.5 sm:space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
        {/* Date Navigator */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => handleDateShift(-1)}
            className="p-1.5 sm:p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
            title="Previous Day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 flex-1 sm:flex-initial">
            <CalendarIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-thuso-600 shrink-0" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => tryChangeDate(e.target.value)}
              className="bg-transparent text-xs sm:text-sm font-bold text-stone-800 outline-none cursor-pointer w-full"
            />
          </div>

          <button
            type="button"
            onClick={() => handleDateShift(1)}
            className="p-1.5 sm:p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
            title="Next Day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => tryChangeDate(todayDate)}
            className={cn(
              "px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition-colors border whitespace-nowrap",
              selectedDate === todayDate
                ? "bg-thuso-600 text-white border-thuso-600"
                : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
            )}
          >
            Today
            <span className="hidden sm:inline"> ({formatShortDateIST(todayDate)})</span>
          </button>
        </div>

        {/* Meal Selector Tabs (Breakfast, Lunch, Refreshment, Dinner) */}
        <div className="grid grid-cols-4 md:flex items-center gap-1 p-1 rounded-xl bg-stone-100 border border-stone-200 w-full md:w-auto">
          {DAILY_MEAL_TABS.map((tab) => {
            const active = selectedMeal === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => tryChangeMeal(tab.id)}
                className={cn(
                  "flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-bold transition-all whitespace-nowrap",
                  active
                    ? cn("bg-white shadow-sm", tab.activeText)
                    : "text-stone-600 hover:text-stone-900"
                )}
              >
                <MealTabIcon
                  meal={tab.id}
                  className={cn("w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0", active ? tab.activeIcon : "text-stone-400")}
                />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
        </div>

        {/* Compact Collapsible Defaults Summary Bar */}
        <div className="pt-2 border-t border-stone-100">
          <button
            type="button"
            onClick={() => setShowDefaults((prev) => !prev)}
            className="w-full flex items-center justify-between gap-2 text-left text-[11px] rounded-xl px-2.5 py-1.5 bg-stone-50/90 hover:bg-stone-100/90 border border-stone-200/80 transition-colors"
            aria-expanded={showDefaults}
          >
            <div className="flex items-center gap-2 min-w-0 truncate">
              <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500 shrink-0" />
              <span className="font-bold text-stone-700 shrink-0">
                {activeMealLabel} Defaults:
              </span>
              <span className="truncate text-stone-600">
                <span className="font-semibold text-amber-800">
                  Ind: {activeDefaultIndividual ? `${activeDefaultIndividual.name} (${formatCurrency(activeDefaultIndividual.rate)})` : "Plan rate"}
                </span>
                {corporateRows.length > 0 && activeCorpRow && (
                  <>
                    <span className="mx-1.5 text-stone-300">•</span>
                    <span className="font-semibold text-indigo-800">
                      {activeCorpRow.customer.name}:{" "}
                      {activeDefaultCorp
                        ? `${activeDefaultCorp.name} (${formatCurrency(activeDefaultCorp.rate)})`
                        : "Manual"}
                    </span>
                  </>
                )}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 font-bold text-thuso-700 shrink-0">
              <span>{showDefaults ? "Hide" : "Edit"}</span>
              {showDefaults ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          {showDefaults && (
            <div
              className={cn(
                "mt-2.5 grid gap-2.5 text-xs",
                corporateRows.length > 0 && activeCorpRow
                  ? "grid-cols-1 lg:grid-cols-2"
                  : "grid-cols-1"
              )}
            >
              {/* Individuals Default */}
              <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200/80 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                  <span className="inline-flex items-center gap-1.5 font-bold text-amber-950 whitespace-nowrap">
                    <MealTabIcon meal={selectedMeal} className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span className="capitalize">Individual Default:</span>
                  </span>

                  {universalMenuOptions.length > 0 ? (
                    <select
                      value={defaultMenuItemId || ""}
                      disabled={savingDefaultMenu}
                      onChange={(e) => handleSetDefaultMenuForIndividuals(e.target.value)}
                      aria-label={`Default ${selectedMeal} menu for individual customers`}
                      className="flex-1 min-w-[160px] max-w-[260px] px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs font-semibold text-stone-900 focus:outline-none cursor-pointer disabled:opacity-60"
                    >
                      <option value="">None (use plan rate)</option>
                      {universalMenuOptions.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name} — {formatCurrency(opt.rate)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Link
                      href="/admin/menu"
                      className="text-amber-800 font-semibold hover:underline"
                    >
                      + Add {selectedMeal} in Universal Menu →
                    </Link>
                  )}
                </div>

                {defaultMenuItemId && (
                  <button
                    type="button"
                    onClick={handleApplyDefaultToIndividuals}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-stone-950 text-[11px] font-bold transition-colors whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Apply All</span>
                  </button>
                )}
              </div>

              {/* Corporate Default */}
              {corporateRows.length > 0 && activeCorpRow && (
                <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200/80 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                    <span className="inline-flex items-center gap-1.5 font-bold text-indigo-950 whitespace-nowrap">
                      <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                      <span>Corporate:</span>
                    </span>

                    {corporateRows.length > 1 ? (
                      <select
                        value={selectedCorpDefaultId}
                        onChange={(e) => setSelectedCorpDefaultId(e.target.value)}
                        aria-label="Select corporate company"
                        className="px-2 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs font-bold text-indigo-950 focus:outline-none cursor-pointer max-w-[140px]"
                      >
                        {corporateRows.map((cr) => (
                          <option key={cr.customer.id} value={cr.customer.id}>
                            {cr.customer.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="px-2 py-0.5 rounded-md bg-white text-indigo-900 border border-indigo-200 font-bold truncate max-w-[120px]">
                        {activeCorpRow.customer.name}
                      </span>
                    )}

                    {activeCorpMealOptions.length > 0 ? (
                      <select
                        value={activeCorpRow.defaultCompanyMenuItemId || ""}
                        disabled={savingCorpDefaultMenu}
                        onChange={(e) =>
                          handleSetDefaultMenuForCorporate(activeCorpRow.customer.id, e.target.value)
                        }
                        aria-label={`Default ${selectedMeal} menu for ${activeCorpRow.customer.name}`}
                        className="flex-1 min-w-[150px] max-w-[230px] px-2.5 py-1.5 rounded-lg border border-indigo-300 bg-white text-xs font-semibold text-stone-900 focus:outline-none cursor-pointer disabled:opacity-60"
                      >
                        <option value="">None (manual)</option>
                        {activeCorpMealOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.name} — {formatCurrency(opt.rate)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Link
                        href={`/admin/customers/${activeCorpRow.customer.id}?tab=menu`}
                        className="text-indigo-700 font-semibold hover:underline truncate"
                      >
                        + Add {selectedMeal} in Company Menu →
                      </Link>
                    )}
                  </div>

                  {activeCorpRow.defaultCompanyMenuItemId && (
                    <button
                      type="button"
                      onClick={handleApplyDefaultToCorporate}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition-colors whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Apply</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Mode Switcher, Search & Single-Row Quick Filter Strip */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-3 sm:p-4 card-elevated space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search name, phone, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-1.5 sm:py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-md text-stone-400 hover:text-stone-700 hover:bg-stone-100"
              >
                <XCircle className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setActiveTabMode("poll")}
              className={cn(
                "px-2.5 sm:px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1.5",
                activeTabMode === "poll"
                  ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                  : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
              )}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Poll</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTabMode("delivery")}
              className={cn(
                "px-2.5 sm:px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1.5",
                activeTabMode === "delivery"
                  ? "bg-thuso-600 text-white border-thuso-600 shadow-2xs"
                  : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
              )}
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Handover</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar lg:flex-wrap lg:justify-between pt-2 border-t border-stone-100 text-[11px] font-bold">
          <div className="flex items-center gap-1.5 shrink-0">
            {(
              [
                { id: "all", label: `All (${mergedRows.length})` },
                { id: "pending", label: `Pending (${pendingVotesCount})` },
                { id: "yes", label: `YES (${orderedCount + deliveredCount})` },
                { id: "delivered", label: `Delivered (${deliveredCount})` },
                { id: "extra", label: `Extra (${extraCount})` },
                { id: "no", label: `NO (${noVotesCount})` },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={cn(
                  "px-2.5 py-1 rounded-lg border transition-all tabular-nums whitespace-nowrap",
                  statusFilter === chip.id
                    ? chip.id === "pending" && pendingVotesCount > 0
                      ? "bg-amber-500 text-stone-950 border-amber-500"
                      : "bg-stone-900 text-white border-stone-900"
                    : chip.id === "pending" && pendingVotesCount > 0
                    ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
                    : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>

          <div className="w-px h-4 bg-stone-200 shrink-0 lg:hidden" />

          <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg border border-stone-200 shrink-0">
            {(
              [
                { id: "all", label: "All" },
                { id: "individual", label: "Ind" },
                { id: "corporate", label: "Corp" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={cn(
                  "px-2.5 py-1 rounded-md transition-all whitespace-nowrap",
                  typeFilter === t.id
                    ? "bg-white text-stone-900 shadow-2xs"
                    : "text-stone-500 hover:text-stone-900"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Customer Entry Table */}
      <div className="bg-white border border-stone-200/80 rounded-2xl overflow-hidden card-elevated">
        {loading ? (
          <div className="p-5">
            <TableRowsSkeleton rows={6} cols={4} />
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-16 text-center text-stone-500 space-y-2">
            <Info className="w-8 h-8 text-stone-300 mx-auto mb-1" />
            <p className="text-sm font-semibold text-stone-800">No customers match this filter</p>
            <p className="text-xs text-stone-400">
              Clear your search/filter or add new customers to track daily orders.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setTypeFilter("all");
                  setStatusFilter("all");
                }}
                className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {/* Table Header */}
            <div className="hidden md:grid md:grid-cols-12 gap-4 px-6 py-3 bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <div className="col-span-3">Customer Name</div>
              <div className="col-span-4">Menu of the Day / Status</div>
              <div className="col-span-5 text-center">
                {activeTabMode === "poll"
                  ? "Mark Preference"
                  : "Handover Status"}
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
              const defaultPlanRate = isCorp
                ? 0
                : selectedMeal === "lunch"
                ? Number(row.subscription?.lunch_rate ?? 60)
                : selectedMeal === "dinner"
                ? Number(row.subscription?.dinner_rate ?? 60)
                : 0;
              const regularRate = Number(row.effectivePrice ?? defaultPlanRate);
              const extraRate = isCorp ? 0 : Number(row.subscription?.extra_meal_rate ?? 70);
              const rowMenuOptions = row.menuOptions || [];
              const currentCatOptions = rowMenuOptions.filter(
                (opt) => !opt.category || opt.category === selectedMeal
              );
              const otherCatOptions = rowMenuOptions.filter(
                (opt) => opt.category && opt.category !== selectedMeal
              );
              const activeQty = isActiveMeal ? Math.max(1, row.quantity || defaultQty) : defaultQty;
              const corpExtraQty = isCorp && isExtra ? Math.max(0, activeQty - defaultQty) : 0;
              const corpRegQty = isCorp && isExtra ? Math.min(activeQty, defaultQty) : activeQty;
              const hasSelectedMenu = Boolean(row.selectedMenuItemId);
              const hasPricedRate = !isCorp || hasSelectedMenu || regularRate > 0;
              const displayAmount = hasSelectedMenu
                ? activeQty * regularRate
                : isCorp
                ? regularRate > 0
                  ? activeQty * regularRate
                  : 0
                : activeQty > 1
                ? regularRate + (activeQty - 1) * extraRate
                : regularRate;
              const subLineParts: string[] = [];
              if (isCorp && row.customer.contact_person) {
                subLineParts.push(`HR: ${row.customer.contact_person}`);
              }
              if (row.customer.address) {
                subLineParts.push(row.customer.address);
              }

              return (
                <div
                  key={row.customer.id}
                  className={cn(
                    "p-3.5 sm:px-6 sm:py-3.5 md:grid md:grid-cols-12 gap-3 sm:gap-4 items-center transition-colors border-l-[3px]",
                    row.isDirty
                      ? "bg-amber-50/60 border-l-amber-500"
                      : isDelivered
                      ? "bg-emerald-50/35 border-l-emerald-500"
                      : isOrdered || isExtra
                      ? isCorp
                        ? "bg-indigo-50/30 border-l-indigo-500"
                        : "bg-sky-50/25 border-l-sky-500"
                      : isNo || isCancelled
                      ? "bg-stone-50/60 border-l-stone-300"
                      : "bg-white border-l-transparent hover:bg-stone-50/50"
                  )}
                >
                  {/* Customer Info */}
                  <div className="md:col-span-3 flex items-start justify-between md:justify-start gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-stone-900 text-sm flex items-center flex-wrap gap-1.5">
                        <Link
                          href={
                            isCorp
                              ? `/admin/customers/${row.customer.id}?tab=menu`
                              : `/admin/customers/${row.customer.id}`
                          }
                          className="hover:text-thuso-700 hover:underline transition-colors"
                          title={isCorp ? "Open Company Menu" : "Open customer profile"}
                        >
                          {row.customer.name}
                        </Link>
                        {isCorp && (
                          <Link
                            href={`/admin/customers/${row.customer.id}?tab=menu`}
                            className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-100 hover:bg-indigo-200 text-indigo-800 border border-indigo-200 uppercase"
                            title="Manage this company's menu & custom rates"
                          >
                            <Building2 className="w-2.5 h-2.5" />
                            Corporate
                          </Link>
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
                        {hasPricedRate ? (
                          <span>{formatCurrency(displayAmount)}</span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            Pick menu for rate
                          </span>
                        )}
                        {activeQty > 1 && (
                          <span
                            className={cn(
                              "text-[10px] font-bold",
                              isCorp ? "text-indigo-700" : "text-amber-700"
                            )}
                          >
                            ({activeQty} {isCorp ? "emp." : "tiffins"})
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Mobile Status Badge */}
                    <span
                      className={cn(
                        "md:hidden px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border whitespace-nowrap shrink-0",
                        statusInfo.color
                      )}
                    >
                      {statusInfo.shortLabel}
                    </span>
                  </div>

                  {/* Menu of the Day & Single-Line Details */}
                  <div className="md:col-span-4 text-xs text-stone-500 mt-2 md:mt-0 space-y-1">
                    <div className="hidden md:flex items-center gap-2 flex-wrap">
                      <span
                        className={cn(
                          "inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                          statusInfo.color
                        )}
                      >
                        {statusInfo.label}
                      </span>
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
                    {/* Menu of the Day Selector (shows active meal first + all other menu items in optgroup) */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      {rowMenuOptions.length > 0 ? (
                        <>
                          <select
                            value={row.selectedMenuItemId || ""}
                            onChange={(e) =>
                              handleSelectMenuOfDay(
                                row.customer.id,
                                e.target.value,
                                rowMenuOptions
                              )
                            }
                            aria-label={`Menu of the day for ${row.customer.name}`}
                            className={cn(
                              "w-full sm:w-auto sm:flex-1 sm:min-w-[200px] sm:max-w-[300px] px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold focus:outline-none cursor-pointer",
                              row.selectedMenuItemId
                                ? isCorp
                                  ? "bg-indigo-50/70 border-indigo-300 text-indigo-950"
                                  : "bg-amber-50/70 border-amber-300 text-amber-950"
                                : isCorp
                                ? "bg-amber-50/40 border-amber-300 text-amber-900"
                                : "bg-white border-stone-200 text-stone-600"
                            )}
                          >
                            <option value="">
                              {isCorp
                                ? currentCatOptions.length > 0
                                  ? `Select ${selectedMeal} menu (${currentCatOptions.length}/${rowMenuOptions.length})...`
                                  : `Select menu item (${rowMenuOptions.length} items)...`
                                : defaultPlanRate > 0
                                ? `Default Plan (${formatCurrency(defaultPlanRate)})`
                                : `Select ${selectedMeal} item (${rowMenuOptions.length})...`}
                            </option>
                            {otherCatOptions.length > 0 ? (
                              <>
                                {currentCatOptions.length > 0 && (
                                  <optgroup label={`${activeMealLabel} Menu (${currentCatOptions.length})`}>
                                    {currentCatOptions.map((opt) => (
                                      <option key={opt.id} value={opt.id}>
                                        {opt.name} — {formatCurrency(opt.rate)}
                                      </option>
                                    ))}
                                  </optgroup>
                                )}
                                <optgroup
                                  label={
                                    isCorp
                                      ? `Other Company Menu Items (${otherCatOptions.length})`
                                      : `Other Universal Menu Items (${otherCatOptions.length})`
                                  }
                                >
                                  {otherCatOptions.map((opt) => (
                                    <option key={opt.id} value={opt.id}>
                                      {opt.name} ({opt.category ? MENU_CATEGORY_MAP[opt.category]?.shortLabel || opt.category : "Other"}) — {formatCurrency(opt.rate)}
                                    </option>
                                  ))}
                                </optgroup>
                              </>
                            ) : (
                              currentCatOptions.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {opt.name} — {formatCurrency(opt.rate)}
                                </option>
                              ))
                            )}
                          </select>
                          {(() => {
                            const rowDefId = isCorp
                              ? row.defaultCompanyMenuItemId || null
                              : defaultMenuItemId;
                            if (rowDefId && row.selectedMenuItemId === rowDefId) {
                              return (
                                <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 uppercase shrink-0">
                                  Default
                                </span>
                              );
                            }
                            if (rowDefId && row.selectedMenuItemId !== rowDefId) {
                              return (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSelectMenuOfDay(
                                      row.customer.id,
                                      rowDefId,
                                      rowMenuOptions
                                    )
                                  }
                                  className="text-[10px] font-bold text-amber-800 hover:underline shrink-0"
                                >
                                  Use Default
                                </button>
                              );
                            }
                            if (isCorp && currentCatOptions.length === 0) {
                              return (
                                <Link
                                  href={`/admin/customers/${row.customer.id}?tab=menu`}
                                  className="text-[10px] font-bold text-indigo-700 hover:underline shrink-0"
                                >
                                  + Add {selectedMeal}
                                </Link>
                              );
                            }
                            return null;
                          })()}
                        </>
                      ) : isCorp ? (
                        <Link
                          href={`/admin/customers/${row.customer.id}?tab=menu`}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 hover:underline bg-indigo-50 px-2 py-1 rounded-lg border border-indigo-200"
                        >
                          + Add {selectedMeal} items in Company Menu →
                        </Link>
                      ) : (
                        <Link
                          href="/admin/menu"
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 hover:underline"
                        >
                          + Add {selectedMeal} items in Universal Menu →
                        </Link>
                      )}
                    </div>
                    {subLineParts.length > 0 && (
                      <div className="truncate text-[11px] text-stone-400">
                        {subLineParts.join(" • ")}
                      </div>
                    )}
                    {row.customer.delivery_notes && (
                      <div className="text-[11px] text-amber-800 font-medium truncate">
                        📌 {row.customer.delivery_notes}
                      </div>
                    )}
                  </div>

                  {/* Editable Action Controls + Quantity Stepper */}
                  <div className="md:col-span-5 flex flex-wrap items-center justify-end md:justify-center gap-1.5 mt-3 md:mt-0">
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
                            inputMode="numeric"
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

      {/* Floating Bottom Save Bar when there are unsaved changes (safe-area aware above bottom nav) */}
      {dirtyCount > 0 && (
        <div className="fixed bottom-[calc(env(safe-area-inset-bottom,0px)+5rem)] left-3 right-3 md:bottom-5 md:left-72 md:right-6 z-40">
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
