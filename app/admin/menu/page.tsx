"use client";

import { useState, useEffect, useMemo } from "react";
import {
  BookOpen,
  Plus,
  Search,
  Edit3,
  Trash2,
  X,
  Coffee,
  Sun,
  Moon,
  Cookie,
  Loader2,
  RefreshCw,
  CheckCircle2,
  PauseCircle,
  IndianRupee,
  Check,
  Star,
} from "lucide-react";
import { MenuCategory, UniversalMenuItem } from "@/types";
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

export default function UniversalMenuPage() {
  const { toast, confirm } = useFeedback();
  const [items, setItems] = useState<UniversalMenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<"all" | MenuCategory>("all");
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(true);

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [inlineEditId, setInlineEditId] = useState<string | null>(null);
  const [inlineRateValue, setInlineRateValue] = useState("");
  const [savingInline, setSavingInline] = useState(false);
  const [editing, setEditing] = useState<UniversalMenuItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveAndAddNext, setSaveAndAddNext] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "lunch" as MenuCategory,
    default_rate: "",
    unit: "per plate",
    description: "",
    is_active: true,
    is_default: false,
  });

  const fetchMenu = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/menu", { cache: "no-store" });
      const data = await res.json().catch(() => []);
      if (!res.ok) {
        toast(data?.error || "Failed to load Universal Menu", "error");
        setItems([]);
        return;
      }
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast(err.message || "Error loading Universal Menu", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const handleToggleDefault = async (item: UniversalMenuItem) => {
    const nextVal = !item.is_default;
    try {
      const res = await fetch(`/api/menu/${item.id}`, {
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
          ? `"${item.name}" set as default ${item.category} for individuals`
          : `Cleared default ${item.category} for individuals`,
        "success"
      );
      await fetchMenu();
    } catch (err: any) {
      toast(err.message || "Error updating default", "error");
    }
  };

  const saveInlineRate = async (item: UniversalMenuItem) => {
    const rateNum = Number(inlineRateValue);
    if (!Number.isFinite(rateNum) || rateNum < 0) {
      toast("Enter a valid non-negative default rate", "error");
      return;
    }
    setSavingInline(true);
    try {
      const res = await fetch(`/api/menu/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ default_rate: rateNum }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not update rate", "error");
        return;
      }
      toast(`Updated "${item.name}" default rate to ${formatCurrency(rateNum)}`, "success");
      setInlineEditId(null);
      await fetchMenu();
    } catch (err: any) {
      toast(err.message || "Error updating rate", "error");
    } finally {
      setSavingInline(false);
    }
  };

  const openAddModal = (defaultCat: MenuCategory = "lunch") => {
    setEditing(null);
    setForm({
      name: "",
      category: categoryFilter === "all" ? defaultCat : categoryFilter,
      default_rate: "",
      unit: defaultCat === "refreshment" ? "per cup" : "per plate",
      description: "",
      is_active: true,
      is_default: false,
    });
    setModalOpen(true);
  };

  const openEditModal = (item: UniversalMenuItem) => {
    setEditing(item);
    setForm({
      name: item.name,
      category: item.category,
      default_rate: String(item.default_rate),
      unit: item.unit || "per plate",
      description: item.description || "",
      is_active: item.is_active !== false,
      is_default: Boolean(item.is_default),
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent, keepOpen = false) => {
    e.preventDefault();
    const rateNum = Number(form.default_rate);
    if (!form.name.trim()) {
      toast("Please enter an item name", "error");
      return;
    }
    if (!Number.isFinite(rateNum) || rateNum < 0) {
      toast("Please enter a valid default rate", "error");
      return;
    }

    setSaving(true);
    setSaveAndAddNext(keepOpen);
    try {
      const url = editing ? `/api/menu/${editing.id}` : "/api/menu";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          category: form.category,
          default_rate: rateNum,
          unit: form.unit.trim() || "per plate",
          description: form.description.trim(),
          is_active: form.is_active,
          is_default: form.is_default,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not save menu item", "error");
        return;
      }
      toast(
        editing ? `Updated "${form.name.trim()}"` : `Added "${form.name.trim()}" to Universal Menu`,
        "success"
      );
      if (keepOpen && !editing) {
        setForm((prev) => ({
          ...prev,
          name: "",
          default_rate: "",
          description: "",
          is_default: false,
        }));
      } else {
        setModalOpen(false);
      }
      await fetchMenu();
    } catch (err: any) {
      toast(err.message || "Error saving menu item", "error");
    } finally {
      setSaving(false);
      setSaveAndAddNext(false);
    }
  };

  const handleToggleActive = async (item: UniversalMenuItem) => {
    try {
      const res = await fetch(`/api/menu/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !item.is_active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not update status", "error");
        return;
      }
      toast(
        `${item.name} marked ${!item.is_active ? "active" : "inactive"}`,
        "success"
      );
      await fetchMenu();
    } catch (err: any) {
      toast(err.message || "Error updating status", "error");
    }
  };

  const handleDelete = async (item: UniversalMenuItem) => {
    const ok = await confirm({
      title: `Delete "${item.name}"?`,
      message:
        "This removes the item from your Universal Menu. Companies that already imported it will keep their own copy and custom rate.",
      confirmText: "Delete Item",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/menu/${item.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data?.error || "Could not delete menu item", "error");
        return;
      }
      toast(`Deleted "${item.name}"`, "success");
      await fetchMenu();
    } catch (err: any) {
      toast(err.message || "Error deleting menu item", "error");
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
      if (!showInactive && !item.is_active) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        (item.description || "").toLowerCase().includes(q) ||
        (item.unit || "").toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, showInactive, search]);

  const groupedCategories =
    categoryFilter === "all"
      ? MENU_CATEGORIES
      : MENU_CATEGORIES.filter((c) => c.id === categoryFilter);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">
              Universal Menu
            </h1>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 uppercase">
              Master Rates
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Maintain default rates for Breakfast, Lunch, Dinner, and Refreshment. Corporate companies can import items and set custom rates.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchMenu}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => openAddModal("lunch")}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-thuso-600/30"
          >
            <Plus className="w-4 h-4" />
            <span>Add Menu Item</span>
          </button>
        </div>
      </div>

      {/* Editorial Menu Overview Hero Strip */}
      {items.length > 0 && (() => {
        const activeCount = items.filter((i) => i.is_active !== false).length;
        const avgPrice =
          items.reduce((s, i) => s + Number(i.default_rate || 0), 0) / items.length;
        const defaultsSet = MENU_CATEGORIES.filter((cat) =>
          items.some((i) => i.category === cat.id && i.is_default)
        ).length;

        return (
          <div className="hero-charcoal text-white rounded-2xl px-5 py-4 border border-stone-700/70 shadow-md flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex flex-wrap items-center gap-5">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-stone-400 font-bold">
                  Total Items
                </div>
                <div className="text-lg font-black text-white tabular-nums mt-0.5">
                  {items.length} <span className="text-xs font-medium text-emerald-300">({activeCount} active)</span>
                </div>
              </div>
              <div className="h-8 w-px bg-white/10 hidden sm:block" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-stone-400 font-bold">
                  Avg. Default Rate
                </div>
                <div className="text-lg font-black text-[#E5A93C] tabular-nums mt-0.5">
                  {formatCurrency(avgPrice)}
                </div>
              </div>
              <div className="h-8 w-px bg-white/10 hidden sm:block" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-stone-400 font-bold">
                  Individual Defaults
                </div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="font-extrabold text-white tabular-nums">
                    {defaultsSet} / 4
                  </span>
                  <div className="flex items-center gap-1">
                    {MENU_CATEGORIES.map((c) => {
                      const hasDef = items.some((i) => i.category === c.id && i.is_default);
                      return (
                        <span
                          key={c.id}
                          title={`${c.label}: ${hasDef ? "default set" : "no default yet"}`}
                          className={cn(
                            "w-2.5 h-2.5 rounded-full transition-colors",
                            hasDef ? c.dotClass : "bg-white/20"
                          )}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
            <span className="text-[11px] text-stone-300 hidden md:inline">
              Click any amber rate pill to edit inline • Star an item to make it default
            </span>
          </div>
        );
      })()}

      {/* Category Summary / Quick Filter Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {MENU_CATEGORIES.map((cat) => {
          const active = categoryFilter === cat.id;
          const defItem = items.find((i) => i.category === cat.id && i.is_default);
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(active ? "all" : cat.id)}
              className={cn(
                "text-left rounded-2xl p-4 bg-white border card-elevated transition-all cursor-pointer",
                cat.topAccentClass,
                active
                  ? "border-stone-900 ring-2 ring-stone-900/10 -translate-y-0.5"
                  : cn("border-stone-200/80 hover:-translate-y-0.5", cat.cardBorderClass)
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={cn(
                    "w-9 h-9 rounded-xl flex items-center justify-center",
                    cat.iconBgClass
                  )}
                >
                  <CategoryIcon category={cat.id} className="w-4 h-4" />
                </div>
                <span className="text-2xl font-black text-stone-900 tabular-nums">
                  {counts[cat.id]}
                </span>
              </div>
              <div className="mt-2.5 text-sm font-bold text-stone-900">{cat.label}</div>
              <div className="text-[11px] text-stone-500 mt-0.5 truncate">
                {defItem ? (
                  <span className="font-semibold text-amber-800 inline-flex items-center gap-1">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-600 shrink-0" />
                    <span className="truncate">
                      {defItem.name} ({formatCurrency(defItem.default_rate)})
                    </span>
                  </span>
                ) : (
                  cat.description
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter Tabs & Search Bar */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-4 card-elevated flex flex-col lg:flex-row lg:items-center justify-between gap-3">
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

        <div className="flex flex-wrap items-center gap-2 flex-1 lg:max-w-md lg:justify-end">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search menu item..."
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
          <button
            type="button"
            onClick={() => setShowInactive((v) => !v)}
            className={cn(
              "px-3 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap",
              showInactive
                ? "bg-stone-100 text-stone-700 border-stone-200"
                : "bg-amber-50 text-amber-800 border-amber-200"
            )}
          >
            {showInactive ? "Showing All" : "Active Only"}
          </button>
        </div>
      </div>

      {/* Menu Content */}
      {loading ? (
        <CardsListSkeleton count={4} />
      ) : items.length === 0 ? (
        <div className="bg-white border border-dashed border-stone-300 rounded-2xl p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-stone-900">
            Your Universal Menu is empty
          </h2>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            Add your Breakfast, Lunch, Dinner, and Refreshment items with default rates. Once added, any corporate company can import items and customize rates for their contract.
          </p>
          <button
            type="button"
            onClick={() => openAddModal("lunch")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Add First Menu Item</span>
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-stone-700">No items match your search or category filter.</p>
          <button
            type="button"
            onClick={() => openAddModal(categoryFilter === "all" ? "lunch" : categoryFilter)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-stone-900 text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add item to {categoryFilter === "all" ? "Universal Menu" : MENU_CATEGORY_MAP[categoryFilter].label}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6">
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
                <div className="px-5 py-3.5 bg-stone-50/70 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={cn(
                        "w-8 h-8 rounded-xl flex items-center justify-center",
                        cat.iconBgClass
                      )}
                    >
                      <CategoryIcon category={cat.id} className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
                        <span>{cat.label}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-white border border-stone-200 text-stone-600 tabular-nums">
                          {catItems.length}
                        </span>
                      </h2>
                      <p className="text-[11px] text-stone-500">{cat.description}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openAddModal(cat.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-100 border border-stone-200 text-xs font-bold text-stone-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add {cat.shortLabel}</span>
                  </button>
                </div>

                {catItems.length === 0 ? (
                  <div className="p-6 text-center text-xs text-stone-400">
                    No {cat.label.toLowerCase()} items yet.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100">
                    {catItems.map((item) => (
                      <div
                        key={item.id}
                        className={cn(
                          "px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50/60 transition-colors",
                          !item.is_active && "opacity-65 bg-stone-50/40"
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-stone-900">
                              {item.name}
                            </span>
                            <span
                              className={cn(
                                "text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase",
                                cat.badgeClass
                              )}
                            >
                              {cat.shortLabel}
                            </span>
                            {item.is_default && (
                              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-400 text-stone-950 uppercase inline-flex items-center gap-0.5">
                                <Star className="w-2.5 h-2.5 fill-stone-950" /> Default
                              </span>
                            )}
                            {!item.is_active && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-200 text-stone-700 uppercase">
                                Inactive
                              </span>
                            )}
                          </div>
                          {item.description && (
                            <p className="text-xs text-stone-500 mt-0.5">{item.description}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 shrink-0">
                          {inlineEditId === item.id ? (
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
                                title="Save default rate (Enter)"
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
                                title="Cancel (Esc)"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setInlineEditId(item.id);
                                setInlineRateValue(String(item.default_rate));
                              }}
                              className="group px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200/80 text-right transition-colors cursor-pointer"
                              title="Click to edit default rate inline"
                            >
                              <div className="text-[10px] font-semibold uppercase text-amber-800 flex items-center justify-end gap-1">
                                <span>Default Rate</span>
                                <Edit3 className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100" />
                              </div>
                              <div className="text-sm font-black text-stone-900 tabular-nums">
                                {formatCurrency(item.default_rate)}{" "}
                                <span className="text-[10px] font-medium text-stone-500">
                                  / {(item.unit || "per plate").replace(/^per\s+/i, "")}
                                </span>
                              </div>
                            </button>
                          )}

                          <div className="flex items-center gap-1.5">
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
                                  : `Set as default ${item.category} for individuals`
                              }
                            >
                              <Star className={cn("w-3 h-3", item.is_default && "fill-amber-600 text-amber-700")} />
                              <span className="hidden md:inline">
                                {item.is_default ? "Default" : "Set Default"}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-xs font-semibold text-stone-700"
                              title="Edit item"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(item)}
                              className="p-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-600"
                              title={item.is_active ? "Mark inactive" : "Mark active"}
                            >
                              {item.is_active ? (
                                <PauseCircle className="w-3.5 h-3.5" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="p-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700"
                              title="Delete item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  {editing ? "Edit Universal Menu Item" : "Add Universal Menu Item"}
                </h2>
                <p className="text-xs text-stone-500">
                  Set the item name, meal category, and default rate in ₹.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1.5">
                  Category *
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {MENU_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setForm({ ...form, category: cat.id })}
                      className={cn(
                        "flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border text-[11px] font-bold transition-all",
                        form.category === cat.id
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
                  placeholder={
                    form.category === "breakfast"
                      ? "e.g. Kanda Poha / Upma"
                      : form.category === "lunch"
                      ? "e.g. Standard Veg Thali"
                      : form.category === "dinner"
                      ? "e.g. Mini Dinner Box"
                      : "e.g. Masala Chai & Biscuits"
                  }
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-thuso-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Default Rate (₹) *
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="number"
                      required
                      min="0"
                      step="0.01"
                      placeholder="e.g. 60"
                      value={form.default_rate}
                      onChange={(e) => setForm({ ...form, default_rate: e.target.value })}
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-stone-200 text-sm font-bold focus:outline-none focus:border-thuso-600"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Unit
                  </label>
                  <input
                    type="text"
                    placeholder="per plate"
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm focus:outline-none focus:border-thuso-600"
                  />
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {COMMON_MENU_UNITS.map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => setForm({ ...form, unit: u })}
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[10px] font-semibold border",
                          form.unit === u
                            ? "bg-amber-100 text-amber-900 border-amber-300"
                            : "bg-stone-50 text-stone-500 border-stone-200 hover:bg-stone-100"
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
                  Description / What&apos;s Included (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. 3 Chapati, 1 Sabzi, Dal, Rice, Salad"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs focus:outline-none focus:border-thuso-600 resize-none"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                    className="w-4 h-4 rounded accent-amber-600"
                  />
                  <span className="font-semibold text-stone-700">
                    Active (available to import into corporate menus)
                  </span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.is_default}
                    onChange={(e) => setForm({ ...form, is_default: e.target.checked })}
                    className="w-4 h-4 rounded accent-amber-600"
                  />
                  <span className="font-semibold text-stone-700">
                    Set as default {MENU_CATEGORY_MAP[form.category].label.toLowerCase()} for individual customers
                  </span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 font-semibold hover:bg-stone-50"
                >
                  Cancel
                </button>
                {!editing && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={(e) => handleSave(e as any, true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-thuso-200 bg-thuso-50 hover:bg-thuso-100 text-thuso-800 font-bold disabled:opacity-50"
                  >
                    {saving && saveAndAddNext && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save &amp; Add Next</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold disabled:opacity-50"
                >
                  {saving && !saveAndAddNext && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editing ? "Save Changes" : "Add to Universal Menu"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
