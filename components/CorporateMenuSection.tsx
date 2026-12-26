"use client";

import { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  Plus,
  Download,
  Search,
  Edit3,
  Trash2,
  X,
  Check,
  Coffee,
  Sun,
  Moon,
  Cookie,
  Loader2,
  IndianRupee,
  BookOpen,
  UtensilsCrossed,
  Building2,
  Star,
} from "lucide-react";
import {
  CorporateMenuItem,
  MenuCategory,
  UniversalMenuItem,
} from "@/types";
import {
  MENU_CATEGORIES,
  MENU_CATEGORY_MAP,
  COMMON_MENU_UNITS,
} from "@/lib/menuMeta";
import { formatCurrency, cn } from "@/lib/utils";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { CardsListSkeleton } from "@/components/ui/Skeleton";

function CategoryIcon({
  category,
  className,
}: {
  category: MenuCategory;
  className?: string;
}) {
  if (category === "breakfast") return <Coffee className={className} />;
  if (category === "lunch") return <Sun className={className} />;
  if (category === "dinner") return <Moon className={className} />;
  return <Cookie className={className} />;
}

export default function CorporateMenuSection({
  customerId,
  companyName,
  defaultCounts,
}: {
  customerId: string;
  companyName: string;
  defaultCounts?: {
    breakfast: number;
    lunch: number;
    refreshment: number;
    dinner: number;
  };
}) {
  const { toast, confirm } = useFeedback();
  const [items, setItems] = useState<CorporateMenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<"all" | MenuCategory>("all");
  const [search, setSearch] = useState("");

  // Quick inline rate edit state
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineRateValue, setInlineRateValue] = useState("");
  const [savingInline, setSavingInline] = useState(false);

  // Add / Edit custom item modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CorporateMenuItem | null>(null);
  const [savingItem, setSavingItem] = useState(false);
  const [saveItemAndNext, setSaveItemAndNext] = useState(false);
  const [itemForm, setItemForm] = useState({
    name: "",
    category: "lunch" as MenuCategory,
    company_rate: "",
    unit: "per plate",
    description: "",
    is_default: false,
  });

  // Import from Universal Menu modal
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [universalItems, setUniversalItems] = useState<UniversalMenuItem[]>([]);
  const [loadingUniversal, setLoadingUniversal] = useState(false);
  const [importSearch, setImportSearch] = useState("");
  const [importCatFilter, setImportCatFilter] = useState<"all" | MenuCategory>("all");
  // Map of universal_item_id -> custom company rate string (presence = selected)
  const [selectedImports, setSelectedImports] = useState<Record<string, string>>({});
  const [importing, setImporting] = useState(false);

  const fetchCompanyMenu = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/${customerId}/menu`, {
        cache: "no-store",
      });
      const data = await res.json().catch(() => []);
      if (!res.ok) {
        toast(data?.error || "Failed to load company menu", "error");
        setItems([]);
        return;
      }
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast(err.message || "Error loading company menu", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (customerId) fetchCompanyMenu();
  }, [customerId]);

  useEffect(() => {
    if (!importModalOpen && !itemModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setImportModalOpen(false);
        setItemModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [importModalOpen, itemModalOpen]);

  const openImportModal = async () => {
    setImportModalOpen(true);
    setSelectedImports({});
    setImportSearch("");
    setImportCatFilter("all");
    setLoadingUniversal(true);
    try {
      const res = await fetch("/api/menu", { cache: "no-store" });
      const data = await res.json().catch(() => []);
      if (!res.ok) {
        toast(data?.error || "Failed to load Universal Menu", "error");
        setUniversalItems([]);
        return;
      }
      setUniversalItems(
        Array.isArray(data) ? data.filter((i: UniversalMenuItem) => i.is_active !== false) : []
      );
    } catch (err: any) {
      toast(err.message || "Error loading Universal Menu", "error");
    } finally {
      setLoadingUniversal(false);
    }
  };

  const importedUniversalIds = useMemo(
    () =>
      new Set(
        items
          .map((i) => i.universal_item_id)
          .filter((id): id is string => Boolean(id))
      ),
    [items]
  );

  const filteredUniversal = useMemo(() => {
    const q = importSearch.trim().toLowerCase();
    return universalItems.filter((u) => {
      if (importCatFilter !== "all" && u.category !== importCatFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.description || "").toLowerCase().includes(q) ||
        u.category.toLowerCase().includes(q)
      );
    });
  }, [universalItems, importSearch, importCatFilter]);

  const toggleSelectUniversal = (u: UniversalMenuItem) => {
    if (importedUniversalIds.has(u.id)) return;
    setSelectedImports((prev) => {
      const next = { ...prev };
      if (next[u.id] !== undefined) {
        delete next[u.id];
      } else {
        next[u.id] = String(u.default_rate);
      }
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedImports((prev) => {
      const next = { ...prev };
      for (const u of filteredUniversal) {
        if (!importedUniversalIds.has(u.id) && next[u.id] === undefined) {
          next[u.id] = String(u.default_rate);
        }
      }
      return next;
    });
  };

  const handleImportSelected = async () => {
    const entries = Object.entries(selectedImports);
    if (entries.length === 0) {
      toast("Select at least one item to import", "error");
      return;
    }

    const payload = entries.map(([universal_item_id, rateStr]) => ({
      universal_item_id,
      company_rate: rateStr.trim() === "" ? undefined : Number(rateStr),
    }));

    for (const row of payload) {
      if (
        row.company_rate !== undefined &&
        (!Number.isFinite(row.company_rate) || row.company_rate < 0)
      ) {
        toast("Please enter valid non-negative rates for all selected items", "error");
        return;
      }
    }

    setImporting(true);
    try {
      const res = await fetch(`/api/customers/${customerId}/menu/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: payload }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not import items", "error");
        return;
      }
      const importedCount = Array.isArray(data.imported) ? data.imported.length : 0;
      toast(
        importedCount > 0
          ? `Imported ${importedCount} item${importedCount === 1 ? "" : "s"} into ${companyName}'s menu!`
          : "Selected items were already added to this company.",
        "success"
      );
      setImportModalOpen(false);
      setSelectedImports({});
      await fetchCompanyMenu();
    } catch (err: any) {
      toast(err.message || "Error importing items", "error");
    } finally {
      setImporting(false);
    }
  };

  const openAddItemModal = (defaultCat: MenuCategory = "lunch") => {
    setEditingItem(null);
    setItemForm({
      name: "",
      category: categoryFilter === "all" ? defaultCat : categoryFilter,
      company_rate: "",
      unit: defaultCat === "refreshment" ? "per cup" : "per plate",
      description: "",
      is_default: false,
    });
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: CorporateMenuItem) => {
    setEditingItem(item);
    setItemForm({
      name: item.name,
      category: item.category,
      company_rate: String(item.company_rate),
      unit: item.unit || "per plate",
      description: item.description || "",
      is_default: Boolean(item.is_default),
    });
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent, keepOpen = false) => {
    e.preventDefault();
    const rateNum = Number(itemForm.company_rate);
    if (!itemForm.name.trim()) {
      toast("Please enter an item name", "error");
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum < 0) {
      toast("Please enter a valid company rate", "error");
      return;
    }

    setSavingItem(true);
    setSaveItemAndNext(keepOpen);
    try {
      const url = editingItem
        ? `/api/customers/${customerId}/menu/${editingItem.id}`
        : `/api/customers/${customerId}/menu`;
      const method = editingItem ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: itemForm.name.trim(),
          category: itemForm.category,
          company_rate: rateNum,
          unit: itemForm.unit.trim() || "per plate",
          description: itemForm.description.trim(),
          is_default: itemForm.is_default,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not save item", "error");
        return;
      }
      toast(
        editingItem
          ? `Updated "${itemForm.name.trim()}"`
          : `Added "${itemForm.name.trim()}" to ${companyName}'s menu`,
        "success"
      );
      if (keepOpen && !editingItem) {
        setItemForm((prev) => ({
          ...prev,
          name: "",
          company_rate: "",
          description: "",
          is_default: false,
        }));
      } else {
        setItemModalOpen(false);
      }
      await fetchCompanyMenu();
    } catch (err: any) {
      toast(err.message || "Error saving item", "error");
    } finally {
      setSavingItem(false);
      setSaveItemAndNext(false);
    }
  };

  const applyBulkDiscountToSelected = (mode: { type: "pct" | "flat" | "reset"; value?: number }) => {
    setSelectedImports((prev) => {
      const next = { ...prev };
      for (const uid of Object.keys(next)) {
        const uItem = universalItems.find((u) => u.id === uid);
        if (!uItem) continue;
        if (mode.type === "reset") {
          next[uid] = String(uItem.default_rate);
        } else if (mode.type === "pct") {
          const factor = 1 - (mode.value || 0) / 100;
          next[uid] = String(Math.max(0, Math.round(uItem.default_rate * factor * 100) / 100));
        } else {
          next[uid] = String(Math.max(0, Math.round((uItem.default_rate - (mode.value || 0)) * 100) / 100));
        }
      }
      return next;
    });
  };

  const startInlineEdit = (item: CorporateMenuItem) => {
    setInlineEditId(item.id);
    setInlineRateValue(String(item.company_rate));
  };

  const saveInlineRate = async (item: CorporateMenuItem) => {
    const rateNum = Number(inlineRateValue);
    if (!Number.isFinite(rateNum) || rateNum < 0) {
      toast("Enter a valid non-negative rate", "error");
      return;
    }
    setSavingInline(true);
    try {
      const res = await fetch(`/api/customers/${customerId}/menu/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ company_rate: rateNum }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not update company rate", "error");
        return;
      }
      toast(`Updated rate for "${item.name}" to ${formatCurrency(rateNum)}`, "success");
      setInlineEditId(null);
      await fetchCompanyMenu();
    } catch (err: any) {
      toast(err.message || "Error updating rate", "error");
    } finally {
      setSavingInline(false);
    }
  };

  const handleToggleDefault = async (item: CorporateMenuItem) => {
    try {
      const nextVal = !item.is_default;
      const res = await fetch(`/api/customers/${customerId}/menu/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_default: nextVal }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not update default item", "error");
        return;
      }
      toast(
        nextVal
          ? `"${item.name}" set as default ${item.category} for ${companyName}`
          : `Cleared default ${item.category} for ${companyName}`,
        "success"
      );
      await fetchCompanyMenu();
    } catch (err: any) {
      toast(err.message || "Error updating default item", "error");
    }
  };

  const handleDelete = async (item: CorporateMenuItem) => {
    const ok = await confirm({
      title: `Remove "${item.name}"?`,
      message: `This removes "${item.name}" from ${companyName}'s menu only. Your Universal Menu will not be affected.`,
      confirmText: "Remove",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/customers/${customerId}/menu/${item.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not remove item", "error");
        return;
      }
      toast(`Removed "${item.name}" from ${companyName}'s menu`, "success");
      await fetchCompanyMenu();
    } catch (err: any) {
      toast(err.message || "Error removing item", "error");
    }
  };

  const counts = useMemo(() => {
    const map: Record<"all" | MenuCategory, number> = {
      all: items.length,
      breakfast: 0,
      lunch: 0,
      dinner: 0,
      refreshment: 0,
    };
    for (const item of items) {
      if (map[item.category] !== undefined) map[item.category]++;
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== "all" && item.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, search]);

  const groupedCategories =
    categoryFilter === "all"
      ? MENU_CATEGORIES
      : MENU_CATEGORIES.filter((c) => c.id === categoryFilter);

  const selectedCount = Object.keys(selectedImports).length;

  return (
    <div className="space-y-4">
      {/* Header card with corner Import button */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-5 card-elevated flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 flex items-center justify-center shrink-0">
            <UtensilsCrossed className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-stone-900">
                Company Menu — {companyName}
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase inline-flex items-center gap-1">
                <Building2 className="w-3 h-3" /> Corporate Rates
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Custom Breakfast, Lunch, Dinner &amp; Refreshment rates for this company. Editing rates here never changes your Universal Menu.
            </p>
          </div>
        </div>

        {/* Corner Actions */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto shrink-0">
          <button
            type="button"
            onClick={() => openAddItemModal("lunch")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-bold text-stone-700"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Custom Item</span>
          </button>
          <button
            type="button"
            onClick={openImportModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold shadow-sm shadow-thuso-600/30"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Import from Universal Menu</span>
          </button>
        </div>
      </div>

      {/* Live Contract Snapshot + Meal Category Default Readiness Strip */}
      {items.length > 0 && (() => {
        const estDailyValue = defaultCounts
          ? MENU_CATEGORIES.reduce((sum, cat) => {
              const defItem = items.find((i) => i.category === cat.id && i.is_default);
              const qty = Number(defaultCounts[cat.id] || 0);
              return defItem && qty > 0 ? sum + qty * defItem.company_rate : sum;
            }, 0)
          : 0;
        const importedWithRef = items.filter(
          (i) => i.default_rate !== null && i.default_rate !== undefined && Number(i.default_rate) > 0
        );
        const totalSavingsDiff = importedWithRef.reduce(
          (sum, i) => sum + (Number(i.default_rate) - i.company_rate),
          0
        );
        const avgDiff =
          importedWithRef.length > 0 ? totalSavingsDiff / importedWithRef.length : 0;
        const defaultsConfigured = MENU_CATEGORIES.filter((cat) =>
          items.some((i) => i.category === cat.id && i.is_default)
        ).length;

        return (
          <div className="space-y-2.5">
            {(estDailyValue > 0 || importedWithRef.length > 0) && (
              <div className="px-5 py-3.5 rounded-2xl hero-charcoal text-white border border-stone-700/70 shadow-md flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4">
                  {estDailyValue > 0 && (
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-stone-400 font-bold">
                        Est. Daily Default Value
                      </div>
                      <div className="text-base font-black text-[#E5A93C] tabular-nums mt-0.5">
                        {formatCurrency(estDailyValue)}<span className="text-xs font-medium text-stone-400">/day</span>
                      </div>
                    </div>
                  )}
                  <div className="h-7 w-px bg-white/10 hidden sm:block" />
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-stone-400 font-bold">
                      Company Defaults
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="font-extrabold text-white tabular-nums">{defaultsConfigured} / 4</span>
                      <div className="flex items-center gap-1">
                        {MENU_CATEGORIES.map((c) => {
                          const hasDef = items.some((i) => i.category === c.id && i.is_default);
                          return (
                            <span
                              key={c.id}
                              title={`${c.label}: ${hasDef ? "default set" : "no default yet"}`}
                              className={cn(
                                "w-2.5 h-2.5 rounded-full",
                                hasDef ? c.dotClass : "bg-white/20"
                              )}
                            />
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
                {importedWithRef.length > 0 && (
                  <span
                    className={cn(
                      "font-bold px-3 py-1 rounded-full text-[11px] tabular-nums border",
                      avgDiff > 0
                        ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                        : avgDiff < 0
                        ? "bg-indigo-500/25 text-indigo-200 border-indigo-400/35"
                        : "bg-white/10 text-stone-200 border-white/15"
                    )}
                  >
                    {avgDiff > 0
                      ? `Avg. ${formatCurrency(avgDiff)}/item discount vs Universal`
                      : avgDiff < 0
                      ? `Avg. +${formatCurrency(Math.abs(avgDiff))}/item vs Universal`
                      : "Matches Universal Default Rates"}
                  </span>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {MENU_CATEGORIES.map((cat) => {
                const catList = items.filter((i) => i.category === cat.id);
                const defItem = catList.find((i) => i.is_default);
                const defQty = defaultCounts ? Number(defaultCounts[cat.id] || 0) : 0;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setCategoryFilter(categoryFilter === cat.id ? "all" : cat.id)
                    }
                    className={cn(
                      "text-left p-3.5 rounded-xl bg-white border card-elevated transition-all cursor-pointer hover:-translate-y-0.5",
                      cat.topAccentClass,
                      categoryFilter === cat.id
                        ? "border-stone-900 ring-1 ring-stone-900/10"
                        : "border-stone-200/80 hover:border-stone-300"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-stone-800">{cat.shortLabel}</span>
                      <span className="text-[11px] font-bold text-stone-500 tabular-nums">
                        {catList.length} item{catList.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] truncate">
                      {defItem ? (
                        <span className="font-semibold text-amber-800 inline-flex items-center gap-1">
                          <Star className="w-2.5 h-2.5 fill-amber-500 text-amber-600 shrink-0" />
                          <span className="truncate">
                            {defItem.name} ({formatCurrency(defItem.company_rate)})
                          </span>
                        </span>
                      ) : (
                        <span className="text-stone-400">No default set</span>
                      )}
                    </div>
                    {defQty > 0 && (
                      <div className="mt-0.5 text-[10px] font-semibold text-indigo-700 tabular-nums">
                        Default qty: {defQty}/day
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Category Filter Tabs & Search */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={cn(
              "px-3 py-1.5 rounded-xl border transition-all",
              categoryFilter === "all"
                ? "bg-stone-900 text-white border-stone-900"
                : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
            )}
          >
            All ({counts.all})
          </button>
          {MENU_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={cn(
                "px-3 py-1.5 rounded-xl border transition-all",
                categoryFilter === cat.id
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
              )}
            >
              {cat.shortLabel} ({counts[cat.id]})
            </button>
          ))}
        </div>

        <div className="relative flex-1 lg:max-w-xs">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search company menu..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 font-bold text-xs px-1"
            >
              ×
            </button>
          )}
        </div>
      </div>

      {/* Menu List */}
      {loading ? (
        <CardsListSkeleton count={3} />
      ) : items.length === 0 ? (
        <div className="bg-white border border-dashed border-stone-300 rounded-2xl p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-stone-900">
            No menu items added for {companyName} yet
          </h3>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Click <strong>Import from Universal Menu</strong> to quickly pull items and customize their company rates, or add a brand new custom item just for {companyName}.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={openImportModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Import from Universal Menu</span>
            </button>
            <button
              type="button"
              onClick={() => openAddItemModal("lunch")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Custom Item</span>
            </button>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-8 text-center text-xs text-stone-500">
          No items match your current filter.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedCategories.map((cat) => {
            const catItems = filteredItems
              .filter((i) => i.category === cat.id)
              .sort((a, b) => Number(Boolean(b.is_default)) - Number(Boolean(a.is_default)));
            if (categoryFilter === "all" && catItems.length === 0) return null;
            return (
              <section
                key={cat.id}
                className={cn(
                  "bg-white border border-stone-200/80 rounded-2xl card-elevated overflow-hidden",
                  cat.topAccentClass
                )}
              >
                <div className="px-5 py-3 bg-stone-50/70 border-b border-stone-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        "w-7 h-7 rounded-lg flex items-center justify-center",
                        cat.iconBgClass
                      )}
                    >
                      <CategoryIcon category={cat.id} className="w-3.5 h-3.5" />
                    </div>
                    <h3 className="text-xs sm:text-sm font-bold text-stone-900">
                      {cat.label}
                    </h3>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-600 tabular-nums">
                      {catItems.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddItemModal(cat.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-stone-700 hover:text-stone-900 px-2.5 py-1 rounded-lg bg-white border border-stone-200"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add {cat.shortLabel}</span>
                  </button>
                </div>

                <div className="divide-y divide-stone-100">
                  {catItems.map((item) => {
                    const hasDefaultRef =
                      item.default_rate !== null && item.default_rate !== undefined;
                    const diff = hasDefaultRef
                      ? Math.round((item.company_rate - Number(item.default_rate)) * 100) / 100
                      : 0;
                    const isInlineEditing = inlineEditId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50/60 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-stone-900">
                              {item.name}
                            </span>
                            {item.is_default && (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 uppercase inline-flex items-center gap-0.5">
                                <Star className="w-2.5 h-2.5 fill-stone-950" /> Default
                              </span>
                            )}
                            {item.universal_item_id && (
                              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">
                                From Universal
                              </span>
                            )}
                            {hasDefaultRef && diff !== 0 && (
                              <span
                                className={cn(
                                  "text-[10px] font-bold px-2 py-0.5 rounded-full tabular-nums",
                                  diff < 0
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-indigo-50 text-indigo-700"
                                )}
                              >
                                {diff < 0 ? `-${formatCurrency(Math.abs(diff))}` : `+${formatCurrency(diff)}`} vs Default
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-stone-500">
                            {hasDefaultRef && (
                              <span className="tabular-nums">
                                Universal Default: <strong>{formatCurrency(Number(item.default_rate))}</strong>
                              </span>
                            )}
                            {item.description && (
                              <>
                                {hasDefaultRef && <span>•</span>}
                                <span>{item.description}</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {isInlineEditing ? (
                            <div className="flex items-center gap-1.5">
                              <div className="relative">
                                <IndianRupee className="w-3 h-3 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  autoFocus
                                  value={inlineRateValue}
                                  onChange={(e) => setInlineRateValue(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") saveInlineRate(item);
                                    if (e.key === "Escape") setInlineEditId(null);
                                  }}
                                  className="w-24 pl-6 pr-2 py-1.5 rounded-lg border-2 border-thuso-600 text-xs font-bold focus:outline-none tabular-nums"
                                />
                              </div>
                              <button
                                type="button"
                                disabled={savingInline}
                                onClick={() => saveInlineRate(item)}
                                className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                                title="Save rate"
                              >
                                {savingInline ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Check className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setInlineEditId(null)}
                                className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-600"
                                title="Cancel"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startInlineEdit(item)}
                              className="group px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-right transition-colors cursor-pointer"
                              title="Click to edit company rate"
                            >
                              <div className="text-[10px] font-semibold uppercase text-indigo-700 flex items-center justify-end gap-1">
                                <span>Company Rate</span>
                                <Edit3 className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100" />
                              </div>
                              <div className="text-sm font-black text-stone-900 tabular-nums">
                                {formatCurrency(item.company_rate)}{" "}
                                <span className="text-[10px] font-medium text-stone-500">
                                  / {(item.unit || "per plate").replace(/^per\s+/i, "")}
                                </span>
                              </div>
                            </button>
                          )}

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleToggleDefault(item)}
                              className={cn(
                                "inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[10px] font-bold transition-colors",
                                item.is_default
                                  ? "border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200"
                                  : "border-stone-200 bg-white text-stone-500 hover:text-amber-700 hover:bg-amber-50 hover:border-amber-200"
                              )}
                              title={
                                item.is_default
                                  ? `Default ${item.category} (click to clear)`
                                  : `Set as default ${item.category} for ${companyName}`
                              }
                            >
                              <Star className={cn("w-3 h-3", item.is_default && "fill-amber-600 text-amber-700")} />
                              <span className="hidden md:inline">
                                {item.is_default ? "Default" : "Set Default"}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditItemModal(item)}
                              className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-600"
                              title="Edit item details"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700"
                              title="Remove from company menu"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Import from Universal Menu Modal */}
      {importModalOpen && (
        <div
          onClick={() => setImportModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-stone-200 overflow-hidden"
          >
            <div className="p-5 border-b border-stone-100 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  Import from Universal Menu
                </h2>
                <p className="text-xs text-stone-500 mt-0.5">
                  Select items to add to <strong>{companyName}</strong>. You can customize the company rate right here or after importing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-stone-100 bg-stone-50/70 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setImportCatFilter("all")}
                    className={cn(
                      "px-2.5 py-1 rounded-lg border",
                      importCatFilter === "all"
                        ? "bg-stone-900 text-white border-stone-900"
                        : "bg-white text-stone-600 border-stone-200"
                    )}
                  >
                    All
                  </button>
                  {MENU_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setImportCatFilter(cat.id)}
                      className={cn(
                        "px-2.5 py-1 rounded-lg border",
                        importCatFilter === cat.id
                          ? "bg-stone-900 text-white border-stone-900"
                          : "bg-white text-stone-600 border-stone-200"
                      )}
                    >
                      {cat.shortLabel}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={selectAllVisible}
                    className="text-thuso-700 hover:underline"
                  >
                    Select Visible
                  </button>
                  {selectedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedImports({})}
                      className="text-stone-500 hover:underline"
                    >
                      Clear ({selectedCount})
                    </button>
                  )}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search Universal Menu items..."
                  value={importSearch}
                  onChange={(e) => setImportSearch(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 rounded-xl border border-stone-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
                />
                {importSearch && (
                  <button
                    type="button"
                    onClick={() => setImportSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 font-bold text-xs px-1"
                  >
                    ×
                  </button>
                )}
              </div>

              {selectedCount > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                  <span className="font-bold text-stone-600">Bulk rate adjust ({selectedCount} selected):</span>
                  <button
                    type="button"
                    onClick={() => applyBulkDiscountToSelected({ type: "pct", value: 5 })}
                    className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold"
                  >
                    -5%
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkDiscountToSelected({ type: "pct", value: 10 })}
                    className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold"
                  >
                    -10%
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkDiscountToSelected({ type: "flat", value: 5 })}
                    className="px-2 py-0.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold"
                  >
                    -₹5
                  </button>
                  <button
                    type="button"
                    onClick={() => applyBulkDiscountToSelected({ type: "reset" })}
                    className="px-2 py-0.5 rounded-lg bg-white hover:bg-stone-100 text-stone-600 border border-stone-200 font-semibold"
                  >
                    Reset to Default
                  </button>
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {loadingUniversal ? (
                <div className="py-12 flex items-center justify-center gap-2 text-xs text-stone-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading Universal Menu...</span>
                </div>
              ) : universalItems.length === 0 ? (
                <div className="py-10 text-center space-y-2 text-xs text-stone-500">
                  <p>No active items in your Universal Menu yet.</p>
                  <Link
                    href="/admin/menu"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-stone-900 text-white font-bold"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Go to Universal Menu</span>
                  </Link>
                </div>
              ) : filteredUniversal.length === 0 ? (
                <div className="py-10 text-center text-xs text-stone-500">
                  No Universal Menu items match your search.
                </div>
              ) : (
                filteredUniversal.map((u) => {
                  const alreadyImported = importedUniversalIds.has(u.id);
                  const isSelected = selectedImports[u.id] !== undefined;
                  const cat = MENU_CATEGORY_MAP[u.category];

                  return (
                    <div
                      key={u.id}
                      onClick={() => toggleSelectUniversal(u)}
                      className={cn(
                        "p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all",
                        alreadyImported
                          ? "bg-stone-50 border-stone-200 opacity-60 cursor-not-allowed"
                          : isSelected
                          ? "bg-amber-50/70 border-amber-400 cursor-pointer"
                          : "bg-white border-stone-200 hover:border-stone-300 cursor-pointer"
                      )}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          disabled={alreadyImported}
                          checked={alreadyImported || isSelected}
                          onChange={() => {}}
                          className="w-4 h-4 mt-0.5 rounded accent-amber-600 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-stone-900">
                              {u.name}
                            </span>
                            <span
                              className={cn(
                                "text-[9px] font-bold px-1.5 py-0.5 rounded-full border uppercase",
                                cat.badgeClass
                              )}
                            >
                              {cat.shortLabel}
                            </span>
                            {alreadyImported && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-stone-200 text-stone-700 uppercase">
                                Already Added
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-stone-500 mt-0.5 tabular-nums">
                            Default: <strong>{formatCurrency(u.default_rate)}</strong> / {(u.unit || "per plate").replace(/^per\s+/i, "")}
                            {u.description ? ` • ${u.description}` : ""}
                          </div>
                        </div>
                      </div>

                      {isSelected && !alreadyImported && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-1.5 shrink-0 pl-7 sm:pl-0"
                        >
                          <label className="text-[10px] font-bold uppercase text-amber-900 whitespace-nowrap">
                            Company ₹
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={selectedImports[u.id]}
                            onChange={(e) =>
                              setSelectedImports((prev) => ({
                                ...prev,
                                [u.id]: e.target.value,
                              }))
                            }
                            className="w-24 px-2.5 py-1.5 rounded-lg border border-amber-400 bg-white text-xs font-bold focus:outline-none focus:border-thuso-600 tabular-nums"
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-4 border-t border-stone-100 bg-stone-50/70 flex items-center justify-between gap-3">
              <span className="text-xs font-semibold text-stone-600">
                {selectedCount} item{selectedCount === 1 ? "" : "s"} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={importing || selectedCount === 0}
                  onClick={handleImportSelected}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold disabled:opacity-50"
                >
                  {importing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Import Selected ({selectedCount})</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Custom Company Menu Item Modal */}
      {itemModalOpen && (
        <div
          onClick={() => setItemModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  {editingItem ? "Edit Company Menu Item" : "Add Custom Company Item"}
                </h2>
                <p className="text-xs text-stone-500">
                  Applies only to <strong>{companyName}</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1.5">
                  Category *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MENU_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setItemForm({ ...itemForm, category: cat.id })}
                      className={cn(
                        "flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border text-[11px] font-bold transition-all",
                        itemForm.category === cat.id
                          ? "bg-[#181C24] text-white border-[#181C24]"
                          : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
                      )}
                    >
                      <CategoryIcon category={cat.id} className="w-4 h-4" />
                      <span>{cat.shortLabel}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Executive Corporate Lunch Box"
                  value={itemForm.name}
                  onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-thuso-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Company Rate (₹) *
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      placeholder="e.g. 52"
                      value={itemForm.company_rate}
                      onChange={(e) =>
                        setItemForm({ ...itemForm, company_rate: e.target.value })
                      }
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-sm font-bold focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                  {editingItem?.default_rate !== null &&
                    editingItem?.default_rate !== undefined && (
                      <p className="text-[10px] text-stone-500 mt-1">
                        Universal Default: {formatCurrency(Number(editingItem.default_rate))}
                      </p>
                    )}
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={itemForm.unit}
                    onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-thuso-600"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {COMMON_MENU_UNITS.slice(0, 4).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setItemForm({ ...itemForm, unit: u })}
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                          itemForm.unit === u
                            ? "bg-amber-100 text-amber-900 border-amber-300"
                            : "bg-stone-50 text-stone-500 border-stone-200"
                        )}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Description / Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Special instructions or items included for this company"
                  value={itemForm.description}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, description: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-thuso-600 resize-none"
                />
              </div>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={itemForm.is_default}
                  onChange={(e) =>
                    setItemForm({ ...itemForm, is_default: e.target.checked })
                  }
                  className="w-4 h-4 rounded accent-amber-600"
                />
                <span className="font-semibold text-stone-700">
                  Set as default {MENU_CATEGORY_MAP[itemForm.category].label.toLowerCase()} for {companyName}
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 font-semibold hover:bg-stone-50"
                >
                  Cancel
                </button>
                {!editingItem && (
                  <button
                    type="button"
                    disabled={savingItem}
                    onClick={(e) => handleSaveItem(e as any, true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-thuso-200 bg-thuso-50 hover:bg-thuso-100 text-thuso-800 font-bold disabled:opacity-50"
                  >
                    {savingItem && saveItemAndNext && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save &amp; Add Next</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={savingItem}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold disabled:opacity-50"
                >
                  {savingItem && !saveItemAndNext && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingItem ? "Save Changes" : "Add to Company Menu"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
