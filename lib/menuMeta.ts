import { MenuCategory } from "@/types";

export const MENU_CATEGORIES: {
  id: MenuCategory;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  cardBorderClass: string;
  topAccentClass: string;
  dotClass: string;
  iconBgClass: string;
}[] = [
  {
    id: "breakfast",
    label: "Breakfast",
    shortLabel: "Breakfast",
    description: "Morning poha, upma, idli, paratha & combos",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    cardBorderClass: "hover:border-amber-300",
    topAccentClass: "border-t-2 border-t-amber-400",
    dotClass: "bg-amber-400",
    iconBgClass: "bg-amber-100 text-amber-700",
  },
  {
    id: "lunch",
    label: "Lunch",
    shortLabel: "Lunch",
    description: "Afternoon tiffins, thalis, rice bowls & sabzi-roti",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    cardBorderClass: "hover:border-emerald-300",
    topAccentClass: "border-t-2 border-t-emerald-500",
    dotClass: "bg-emerald-500",
    iconBgClass: "bg-emerald-100 text-emerald-700",
  },
  {
    id: "dinner",
    label: "Dinner",
    shortLabel: "Dinner",
    description: "Evening meal boxes, mini/full thalis & specials",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
    cardBorderClass: "hover:border-indigo-300",
    topAccentClass: "border-t-2 border-t-indigo-500",
    dotClass: "bg-indigo-500",
    iconBgClass: "bg-indigo-100 text-indigo-700",
  },
  {
    id: "refreshment",
    label: "Refreshment",
    shortLabel: "Refreshment",
    description: "Tea, coffee, snacks, samosa, sandwiches & juices",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    cardBorderClass: "hover:border-rose-300",
    topAccentClass: "border-t-2 border-t-rose-400",
    dotClass: "bg-rose-400",
    iconBgClass: "bg-rose-100 text-rose-700",
  },
];

export const MENU_CATEGORY_MAP = Object.fromEntries(
  MENU_CATEGORIES.map((c) => [c.id, c])
) as Record<MenuCategory, (typeof MENU_CATEGORIES)[number]>;

export const COMMON_MENU_UNITS = [
  "per plate",
  "per tiffin",
  "per box",
  "per cup",
  "per piece",
  "per person",
];

export const MEAL_DISPLAY_ORDER: MenuCategory[] = [
  "breakfast",
  "lunch",
  "refreshment",
  "dinner",
];

export interface CorporateMealCounts {
  breakfast?: number;
  lunch?: number;
  refreshment?: number;
  dinner?: number;
}

export function getCorporateActiveMeals(
  counts: CorporateMealCounts,
  fallbackCategories?: MenuCategory[]
): MenuCategory[] {
  const active: MenuCategory[] = [];
  if (Number(counts.breakfast || 0) > 0) active.push("breakfast");
  if (Number(counts.lunch || 0) > 0) active.push("lunch");
  if (Number(counts.refreshment || 0) > 0) active.push("refreshment");
  if (Number(counts.dinner || 0) > 0) active.push("dinner");

  if (active.length === 0 && fallbackCategories && fallbackCategories.length > 0) {
    const catSet = new Set(fallbackCategories);
    for (const cat of MEAL_DISPLAY_ORDER) {
      if (catSet.has(cat)) active.push(cat);
    }
  }
  return active;
}

export function formatCorporateMealsCovered(
  counts: CorporateMealCounts,
  fallbackCategories?: MenuCategory[]
): string {
  const active = getCorporateActiveMeals(counts, fallbackCategories);
  if (active.length === 0) return "Not set";
  return active.map((cat) => MENU_CATEGORY_MAP[cat]?.label || cat).join(", ");
}
