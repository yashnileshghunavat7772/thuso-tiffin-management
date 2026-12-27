"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Utensils,
  LayoutDashboard,
  ClipboardList,
  Users,
  Repeat,
  Truck,
  ChefHat,
  Calculator,
  FileText,
  CreditCard,
  BarChart3,
  Settings,
  Menu,
  X,
  ExternalLink,
  CalendarDays,
  Bell,
  Sparkles,
  LogOut,
  Building2,
  BookOpen,
  Search,
  Plus,
  PanelLeftOpen,
  PanelLeftClose,
} from "lucide-react";
import { cn, formatTodayLabelIST } from "@/lib/utils";
import { KpiGridSkeleton } from "@/components/ui/Skeleton";
import SearchInput from "@/components/ui/SearchInput";
import { AuthSession } from "@/types";

const NAV_ITEMS = [
  {
    label: "Dashboard",
    href: "/admin/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Daily Register",
    href: "/admin/daily-register",
    icon: ClipboardList,
    badge: "Priority",
    badgeColor: "bg-emerald-500 text-white",
  },
  {
    label: "Customers",
    href: "/admin/customers",
    icon: Users,
  },
  {
    label: "Universal Menu",
    href: "/admin/menu",
    icon: BookOpen,
  },
  {
    label: "Subscriptions",
    href: "/admin/subscriptions",
    icon: Repeat,
  },
  {
    label: "Delivery History",
    href: "/admin/deliveries",
    icon: Truck,
  },
  {
    label: "Catering Orders",
    href: "/admin/catering",
    icon: ChefHat,
  },
  {
    label: "Billing Engine",
    href: "/admin/billing",
    icon: Calculator,
  },
  {
    label: "Invoices",
    href: "/admin/invoices",
    icon: FileText,
  },
  {
    label: "Payments",
    href: "/admin/payments",
    icon: CreditCard,
  },
  {
    label: "Reports",
    href: "/admin/reports",
    icon: BarChart3,
  },
  {
    label: "Settings",
    href: "/admin/settings",
    icon: Settings,
  },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [pendingProvidersCount, setPendingProvidersCount] = useState(0);
  const [railExpanded, setRailExpanded] = useState(false);
  const [topSearch, setTopSearch] = useState("");
  const topSearchRef = useRef<HTMLInputElement>(null);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const onShortcut = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      topSearchRef.current?.focus();
    };
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const handleTouchEndClose = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
    touchStartX.current = null;
    if (dx < -48) setMobileMenuOpen(false);
  };
  const handleEdgeSwipeOpen = (e: React.TouchEvent) => {
    if (mobileMenuOpen || touchStartX.current === null) return;
    const startX = touchStartX.current;
    const dx = (e.changedTouches[0]?.clientX ?? 0) - startX;
    touchStartX.current = null;
    if (startX < 28 && dx > 56) setMobileMenuOpen(true);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        if (localStorage.getItem("thuso_rail_expanded") === "1") {
          setRailExpanded(true);
        }
      } catch {}
    }
  }, []);

  const toggleRailExpanded = () => {
    setRailExpanded((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("thuso_rail_expanded", next ? "1" : "0");
      } catch {}
      return next;
    });
  };

  const handleTopSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = topSearch.trim();
    router.push(q ? `/admin/customers?q=${encodeURIComponent(q)}` : "/admin/customers");
  };

  useEffect(() => {
    const verifyAuth = async () => {
      // 1. Check local storage session
      let localSession: any = null;
      if (typeof window !== "undefined") {
        const raw = localStorage.getItem("thuso_session");
        if (raw) {
          try {
            localSession = JSON.parse(raw);
          } catch {}
        }
      }

      if (localSession && localSession.role === "admin") {
        setSession(localSession);
        setCheckingAuth(false);
      }

      // 2. Always verify with signed server session cookie
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        const data = await res.json();
        if (data?.session && data.session.role === "admin") {
          setSession(data.session);
          if (typeof window !== "undefined") {
            localStorage.setItem("thuso_session", JSON.stringify(data.session));
          }
          if (data.session.isSuperAdmin || data.session.phone === "7875732006") {
            fetch("/api/providers", { cache: "no-store" })
              .then((r) => (r.ok ? r.json() : []))
              .then((list) => {
                if (Array.isArray(list)) {
                  setPendingProvidersCount(
                    list.filter((p: any) => p.status === "pending").length
                  );
                }
              })
              .catch(() => {});
          }
          setCheckingAuth(false);
        } else {
          if (typeof window !== "undefined") {
            localStorage.removeItem("thuso_session");
          }
          if (data?.session?.role === "customer" && data?.session?.customerId) {
            router.replace(`/customer/dashboard?customer=${data.session.customerId}`);
          } else {
            router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
          }
        }
      } catch {
        if (typeof window !== "undefined") {
          localStorage.removeItem("thuso_session");
        }
        router.replace(`/login?redirect=${encodeURIComponent(pathname)}`);
      }
    };

    verifyAuth();
  }, [pathname, router]);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      if (typeof window !== "undefined") {
        localStorage.removeItem("thuso_session");
      }
      router.push("/login");
    } catch (e) {
      router.push("/login");
    }
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex">
        <div className="hidden md:flex w-64 bg-[#181C24] border-r border-stone-800 p-5 flex-col gap-3">
          <div className="h-10 w-36 rounded-xl bg-white/10 animate-pulse" />
          <div className="mt-4 space-y-2">
            {Array.from({ length: 7 }).map((_, idx) => (
              <div key={idx} className="h-9 rounded-lg bg-white/5 animate-pulse" />
            ))}
          </div>
        </div>
        <div className="flex-1 p-5 sm:p-8 max-w-7xl mx-auto space-y-6">
          <div className="h-8 w-52 rounded-lg bg-stone-200 animate-pulse" />
          <KpiGridSkeleton count={4} />
        </div>
      </div>
    );
  }

  const isSuperAdmin = Boolean(
    session?.isSuperAdmin || session?.phone === "7875732006"
  );
  const providerDisplayName = session?.businessName || "Rakhi's Kitchen";
  const providerPhone = session?.phone || "7875732006";
  const providerInitials = providerDisplayName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("") || "AD";
  const visibleNavItems = isSuperAdmin
    ? [
        ...NAV_ITEMS.slice(0, 3),
        {
          label: "Providers",
          href: "/admin/providers",
          icon: Building2,
          badge: pendingProvidersCount > 0 ? `${pendingProvidersCount} New` : "Admin",
          badgeColor:
            pendingProvidersCount > 0
              ? "bg-amber-400 text-stone-950 animate-pulse"
              : "bg-amber-400 text-stone-950",
        },
        ...NAV_ITEMS.slice(3),
      ]
    : NAV_ITEMS;

  // Hide bottom bar on focused full-form creation workflows to maximize vertical & keyboard room
  const hideMobileBottomNav = pathname === "/admin/customers/new";
  const isPrimaryBottomRoute =
    pathname === "/admin/dashboard" ||
    pathname.startsWith("/admin/daily-register");
  const isMenuRouteActive = !isPrimaryBottomRoute;

  return (
    <div
      className={cn(
        "min-h-screen flex flex-col md:flex-row relative",
        mobileMenuOpen
          ? "bg-[#181C24] h-[100dvh] overflow-hidden md:h-auto md:min-h-screen md:overflow-visible md:bg-[#FAF8F5]"
          : "bg-[#FAF8F5] overflow-x-hidden md:overflow-visible"
      )}
    >
      {/* Mobile Smart Push-and-Scale Revealed Slide Menu (Short reference migrated to Thuso charcoal & amber) */}
      <div
        aria-hidden={!mobileMenuOpen}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEndClose}
        className={cn(
          "md:hidden fixed inset-0 z-10 flex flex-col justify-between px-6 py-6 transition-opacity duration-300",
          "bg-[radial-gradient(circle_at_15%_12%,rgba(217,119,6,0.22),transparent_42%),radial-gradient(circle_at_85%_88%,rgba(229,169,60,0.12),transparent_38%),linear-gradient(160deg,#1F2532_0%,#181C24_55%,#12151C_100%)]",
          mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        )}
        style={{
          paddingTop: "calc(env(safe-area-inset-top, 0px) + 1.25rem)",
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)",
        }}
      >
        {/* Top Row: Circular Profile Button (left) + Circular Close X Button (right) */}
        <div className="flex items-center justify-between">
          <Link
            href="/admin/settings"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3 group"
          >
            <span className="w-11 h-11 rounded-full bg-white/[0.12] border border-white/15 flex items-center justify-center text-sm font-extrabold text-[#E5A93C] shadow-sm group-active:scale-95 transition-transform">
              {providerInitials}
            </span>
            <div className="leading-tight">
              <div className="text-sm font-bold text-white truncate max-w-[165px]">
                {providerDisplayName}
              </div>
              <div className="text-[11px] text-amber-300/90 font-mono">
                {providerPhone}
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close slide menu"
            className="w-11 h-11 rounded-full bg-white/[0.12] hover:bg-white/[0.22] border border-white/15 flex items-center justify-center text-white active:scale-95 transition-all"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clean Airy Menu Links (matching the Short's calm vertical spacing) */}
        <nav className="flex-1 overflow-y-auto no-scrollbar my-6 pr-20 space-y-1">
          {visibleNavItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/admin/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-3.5 py-2.5 px-2 rounded-xl text-[15px] transition-all active:scale-[0.98]",
                  isActive
                    ? "text-[#E5A93C] font-bold"
                    : "text-white/90 hover:text-[#E5A93C] font-medium"
                )}
              >
                <Icon
                  className={cn(
                    "w-[19px] h-[19px] shrink-0",
                    isActive ? "text-[#E5A93C]" : "text-white/75"
                  )}
                  strokeWidth={isActive ? 2.3 : 1.75}
                />
                <span className="truncate">{item.label}</span>
                {item.badge && (
                  <span
                    className={cn(
                      "ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase shrink-0",
                      item.badgeColor
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Actions: Customer Portal + Logout */}
        <div className="space-y-1.5 pt-3 border-t border-white/10 pr-20">
          <Link
            href="/customer/dashboard"
            onClick={() => setMobileMenuOpen(false)}
            className="flex items-center gap-3.5 py-2.5 px-2 rounded-xl text-sm font-medium text-white/85 hover:text-[#E5A93C] transition-colors"
          >
            <Sparkles className="w-[18px] h-[18px] text-[#E5A93C] shrink-0" />
            <span>Customer Portal</span>
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-3.5 py-2.5 px-2 rounded-xl text-sm font-medium text-white/85 hover:text-rose-300 transition-colors text-left"
          >
            <LogOut className="w-[18px] h-[18px] text-white/75 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Desktop Floating V26 Icon Rail (hidden on mobile; mobile uses the smart push-and-scale menu above) */}
      <aside
        className={cn(
          "hidden md:flex fixed inset-y-0 left-0 z-50 w-64 bg-[#181C24] text-white flex-col transition-all duration-200 ease-in-out shadow-2xl",
          "md:sticky md:top-3 md:self-start md:h-[calc(100vh-1.5rem)] md:my-3 md:ml-3 md:rounded-[28px] md:bg-gradient-to-b md:from-[#212633] md:via-[#181C24] md:to-[#12151C] md:border md:border-white/[0.08] md:shadow-[0_20px_48px_-16px_rgba(24,28,36,0.55)] md:translate-x-0 md:z-30",
          railExpanded ? "md:w-60" : "md:w-[68px]"
        )}
      >
        {/* Brand Header */}
        <div
          className={cn(
            "p-4 border-b border-white/10 flex items-center justify-between",
            !railExpanded && "md:p-3 md:justify-center md:flex-col md:gap-2"
          )}
        >
          <Link
            href="/admin/dashboard"
            className={cn("flex items-center gap-2.5", !railExpanded && "md:gap-0")}
            title="THUSO Operations Console"
          >
            <div className="bg-black border border-amber-400/30 rounded-2xl p-1.5 shadow-md flex items-center justify-center shrink-0">
              <img src="/logo.png" alt="Thuso" className={cn("w-auto object-contain", railExpanded ? "h-8" : "h-9 md:h-7")} />
            </div>
            <div className={cn(!railExpanded && "md:hidden")}>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base tracking-wider text-white">THUSO</span>
                <span className="text-[9px] bg-amber-400 text-stone-900 font-extrabold px-1.5 py-0.5 rounded">
                  OPS
                </span>
              </div>
              <p className="text-[11px] text-amber-300 font-medium truncate max-w-[140px]">
                {providerDisplayName}
              </p>
            </div>
          </Link>

          <button
            onClick={toggleRailExpanded}
            type="button"
            title={railExpanded ? "Collapse sidebar" : "Expand sidebar"}
            aria-label={railExpanded ? "Collapse sidebar" : "Expand sidebar"}
            className="hidden md:flex items-center justify-center w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-stone-300 hover:text-amber-300 transition-colors"
          >
            {railExpanded ? (
              <PanelLeftClose className="w-3.5 h-3.5" />
            ) : (
              <PanelLeftOpen className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-stone-400 hover:text-white"
            type="button"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Date / Shift Pill (hidden in compact desktop rail mode) */}
        <div
          className={cn(
            "px-4 py-2.5 bg-white/5 border-b border-white/10 flex items-center justify-between text-xs text-stone-300",
            !railExpanded && "md:hidden"
          )}
        >
          <div className="flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-medium">{formatTodayLabelIST("short")}</span>
          </div>
          <span className="text-[10px] font-semibold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30">
            LIVE
          </span>
        </div>

        {/* Navigation Links (Floating white active tile + dark pill hover tooltips on compact rail) */}
        <nav
          className={cn(
            "flex-1 px-3 py-3 space-y-1 overflow-y-auto no-scrollbar",
            !railExpanded && "md:px-2 md:overflow-visible md:space-y-1.5"
          )}
        >
          {visibleNavItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/admin/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "relative flex items-center rounded-2xl text-xs sm:text-sm font-medium transition-all duration-150 group",
                  railExpanded
                    ? "justify-between px-3.5 py-2.5"
                    : "justify-between px-3.5 py-2.5 md:w-12 md:h-11 md:mx-auto md:px-0 md:py-0 md:justify-center",
                  isActive
                    ? "bg-white text-[#181C24] shadow-lg shadow-black/25 font-bold"
                    : "text-stone-300/90 hover:bg-white/[0.1] hover:text-white"
                )}
              >
                <div className={cn("flex items-center gap-3", !railExpanded && "md:gap-0")}>
                  <Icon
                    className={cn(
                      "w-[18px] h-[18px] transition-colors shrink-0",
                      isActive
                        ? "text-amber-600"
                        : "text-stone-300 group-hover:text-amber-300"
                    )}
                    strokeWidth={isActive ? 2.3 : 1.85}
                  />
                  <span className={cn(!railExpanded && "md:hidden")}>{item.label}</span>
                </div>

                {item.badge && (
                  <span
                    className={cn(
                      "text-[9px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider",
                      isActive ? "bg-amber-100 text-amber-800" : item.badgeColor,
                      !railExpanded && "md:hidden"
                    )}
                  >
                    {item.badge}
                  </span>
                )}

                {item.badge && !railExpanded && (
                  <span
                    aria-hidden="true"
                    className="hidden md:block absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#181C24]"
                  />
                )}

                {/* V26-style dark pill tooltip on compact desktop rail hover */}
                {!railExpanded && (
                  <span className="hidden md:flex pointer-events-none opacity-0 translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-150 items-center gap-1.5 absolute left-[calc(100%+14px)] top-1/2 -translate-y-1/2 z-50 whitespace-nowrap bg-[#181C24] text-white text-xs font-semibold px-3 py-1.5 rounded-xl shadow-xl border border-white/10">
                    <span>{item.label}</span>
                    {item.badge && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-400 text-stone-950 uppercase">
                        {item.badge}
                      </span>
                    )}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Switcher & Avatar */}
        <div
          className={cn(
            "p-3 border-t border-white/10",
            !railExpanded && "md:p-2.5 md:flex md:flex-col md:items-center md:gap-2"
          )}
        >
          <Link
            href="/customer/dashboard"
            title="Customer Portal View"
            className={cn(
              "w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs text-stone-200 transition-colors",
              !railExpanded && "md:w-10 md:h-10 md:p-0 md:justify-center"
            )}
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span className={cn(!railExpanded && "md:hidden")}>Customer Portal View</span>
            </div>
            <ExternalLink className={cn("w-3.5 h-3.5 text-stone-400", !railExpanded && "md:hidden")} />
          </Link>

          <div
            className={cn(
              "mt-2.5 flex items-center justify-between px-1.5",
              !railExpanded && "md:mt-0 md:flex-col md:gap-2 md:px-0"
            )}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                title={`${providerDisplayName} (${providerPhone})`}
                className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-xs font-extrabold text-stone-950 border-2 border-white/20 shrink-0 shadow-sm"
              >
                {providerInitials}
              </div>
              <div className={cn("text-[11px] leading-tight min-w-0", !railExpanded && "md:hidden")}>
                <div className="font-semibold text-white truncate">{providerDisplayName}</div>
                <div className="text-amber-300 font-mono text-[10px]">{providerPhone}</div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              title="Sign Out"
              type="button"
              className="p-2 rounded-xl bg-white/[0.08] hover:bg-rose-500/25 text-stone-300 hover:text-rose-200 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area — Slides right & scales down into a rounded phone card when mobile slide menu opens */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={mobileMenuOpen ? handleTouchEndClose : handleEdgeSwipeOpen}
        className={cn(
          "flex-1 flex flex-col min-w-0 bg-[#FAF8F5] relative z-20 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] origin-left",
          mobileMenuOpen &&
            "translate-x-[70%] scale-[0.80] rounded-[30px] h-[100dvh] overflow-hidden shadow-[0_28px_70px_rgba(0,0,0,0.55)] ring-1 ring-white/15 md:translate-x-0 md:scale-100 md:rounded-none md:h-auto md:overflow-visible md:shadow-none md:ring-0"
        )}
      >
        {/* Invisible tap shield over peeking card on mobile so tapping it cleanly closes the menu */}
        {mobileMenuOpen && (
          <button
            type="button"
            aria-label="Tap to return to screen"
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden fixed inset-0 z-50 bg-transparent cursor-pointer"
          />
        )}

        {/* Mobile App Top Bar (moves smoothly inside the peeking phone card!) */}
        <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/70">
          <div className="px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <button
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="p-2 -ml-1 text-stone-700 hover:text-stone-900 rounded-xl active:bg-stone-100 transition-colors"
                aria-label="Open Navigation Menu"
                type="button"
              >
                <Menu className="w-5 h-5" />
              </button>

              <Link href="/admin/dashboard" className="flex items-center gap-2">
                <div className="bg-[#181C24] border border-stone-800 rounded-xl p-1 flex items-center justify-center shadow-xs shrink-0">
                  <img src="/logo.png" alt="Thuso" className="h-7 w-auto object-contain" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 leading-none">
                    <span className="font-bold text-sm tracking-tight text-stone-900">THUSO</span>
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 tracking-wider">
                      OPS
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-500 font-medium truncate max-w-[140px] flex items-center gap-1 mt-0.5">
                    <span>{providerDisplayName}</span>
                  </div>
                </div>
              </Link>
            </div>

            <Link
              href="/customer/dashboard"
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-xl text-stone-700 bg-stone-100/90 hover:bg-stone-200 active:scale-95 transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5 text-stone-500" />
              <span className="hidden sm:inline">Customer View</span>
              <span className="sm:hidden">Portal</span>
            </Link>
          </div>

          <div className="bg-[#181C24] text-stone-300 px-4 py-1.5 flex items-center justify-between text-[11px] font-medium">
            <div className="flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-stone-400" />
              <span>{formatTodayLabelIST("short")}</span>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold tracking-wider uppercase bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
              LIVE POLL
            </span>
          </div>
        </header>

        {/* Desktop Floating Top Bar (V26-inspired single-line layout migrated to Thuso warm palette) */}
        <header className="hidden md:flex h-16 px-5 lg:px-7 items-center justify-between gap-4 sticky top-0 z-20 bg-[#FAF8F5]/85 backdrop-blur-lg border-b border-stone-200/50">
          <div className="flex items-center gap-5 min-w-0">
            {/* Compact horizontal top tabs matching reference */}
            <nav className="hidden lg:flex items-center gap-1 text-xs font-semibold">
              {[
                { label: "Dashboard", href: "/admin/dashboard", active: pathname === "/admin/dashboard" },
                { label: "Register", href: "/admin/daily-register", active: pathname.startsWith("/admin/daily-register") },
                { label: "Menu", href: "/admin/menu", active: pathname.startsWith("/admin/menu") },
                { label: "Billing", href: "/admin/billing", active: pathname.startsWith("/admin/billing") },
              ].map((t) => (
                <Link
                  key={t.href}
                  href={t.href}
                  className={cn(
                    "px-3 py-1.5 rounded-xl transition-colors whitespace-nowrap",
                    t.active
                      ? "bg-white text-stone-950 shadow-2xs border border-stone-200/70"
                      : "text-stone-500 hover:text-stone-900 hover:bg-white/60"
                  )}
                >
                  {t.label}
                </Link>
              ))}
            </nav>

            <form onSubmit={handleTopSearchSubmit} className="w-56 xl:w-72 focus-within:xl:w-80 transition-all duration-200">
              <SearchInput
                inputRef={topSearchRef}
                value={topSearch}
                onChange={setTopSearch}
                size="sm"
                shortcutHint="/"
                placeholder="Search customers or ID..."
                inputClassName="bg-white/90"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white border border-stone-200/60 text-stone-600">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>{providerDisplayName}</span>
            </span>

            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200/80 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 transition-colors shadow-2xs"
            >
              <span>Reports</span>
            </Link>

            <Link
              href="/customer/dashboard"
              target="_blank"
              title="Preview Customer View"
              className="inline-flex items-center justify-center w-8 h-8 rounded-xl border border-stone-200/80 bg-white hover:bg-stone-50 text-stone-600 hover:text-stone-900 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/admin/customers/new"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#181C24] hover:bg-black text-white text-xs font-bold shadow-sm transition-all"
            >
              <Plus className="w-3.5 h-3.5 text-[#E5A93C]" />
              <span>Add Customer</span>
            </Link>
          </div>
        </header>

        {/* Page Content (safe-area aware bottom padding on mobile when bottom nav is visible) */}
        <main
          className={cn(
            "flex-1 px-4 pt-4 sm:px-6 sm:pt-5 lg:px-7 md:pb-8 max-w-[1440px] w-full mx-auto",
            hideMobileBottomNav ? "pb-10" : "pb-bottom-nav"
          )}
        >
          <div key={pathname} className="animate-fade-up">
            {children}
          </div>
        </main>

        {/* Mobile Fixed Bottom Tab Bar: Menu (Left) • Home (Center) • Register (Right) */}
        {!hideMobileBottomNav && (
          <nav
            aria-label="Primary mobile navigation"
            className="md:hidden fixed bottom-0 inset-x-0 z-40 nav-surface pb-safe"
          >
            <div className="flex items-stretch justify-between px-6 pt-1 pb-1.5">
              {/* Extreme Left: Menu */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open full menu"
                className={cn(
                  "relative min-w-[64px] min-h-[52px] flex flex-col items-center justify-center gap-1 transition-colors active:scale-95",
                  isMenuRouteActive || mobileMenuOpen
                    ? "text-amber-700"
                    : "text-stone-400 hover:text-stone-700"
                )}
              >
                <span
                  className={cn(
                    "w-5 h-[2.5px] rounded-full transition-all duration-200 mb-0.5",
                    isMenuRouteActive || mobileMenuOpen
                      ? "bg-amber-600 opacity-100 scale-x-100"
                      : "opacity-0 scale-x-50"
                  )}
                />
                <Menu
                  className="w-[22px] h-[22px]"
                  strokeWidth={isMenuRouteActive || mobileMenuOpen ? 2.3 : 1.75}
                />
                <span
                  className={cn(
                    "text-[11px] leading-none tracking-tight whitespace-nowrap",
                    isMenuRouteActive || mobileMenuOpen ? "font-semibold" : "font-medium"
                  )}
                >
                  Menu
                </span>
              </button>

              {/* Center: Home */}
              <Link
                href="/admin/dashboard"
                aria-current={pathname === "/admin/dashboard" ? "page" : undefined}
                className={cn(
                  "relative min-w-[64px] min-h-[52px] flex flex-col items-center justify-center gap-1 transition-colors active:scale-95",
                  pathname === "/admin/dashboard"
                    ? "text-amber-700"
                    : "text-stone-400 hover:text-stone-700"
                )}
              >
                <span
                  className={cn(
                    "w-5 h-[2.5px] rounded-full transition-all duration-200 mb-0.5",
                    pathname === "/admin/dashboard"
                      ? "bg-amber-600 opacity-100 scale-x-100"
                      : "opacity-0 scale-x-50"
                  )}
                />
                <LayoutDashboard
                  className="w-[22px] h-[22px]"
                  strokeWidth={pathname === "/admin/dashboard" ? 2.3 : 1.75}
                />
                <span
                  className={cn(
                    "text-[11px] leading-none tracking-tight whitespace-nowrap",
                    pathname === "/admin/dashboard" ? "font-semibold" : "font-medium"
                  )}
                >
                  Home
                </span>
              </Link>

              {/* Extreme Right: Register */}
              <Link
                href="/admin/daily-register"
                aria-current={pathname.startsWith("/admin/daily-register") ? "page" : undefined}
                className={cn(
                  "relative min-w-[64px] min-h-[52px] flex flex-col items-center justify-center gap-1 transition-colors active:scale-95",
                  pathname.startsWith("/admin/daily-register")
                    ? "text-amber-700"
                    : "text-stone-400 hover:text-stone-700"
                )}
              >
                <span
                  className={cn(
                    "w-5 h-[2.5px] rounded-full transition-all duration-200 mb-0.5",
                    pathname.startsWith("/admin/daily-register")
                      ? "bg-amber-600 opacity-100 scale-x-100"
                      : "opacity-0 scale-x-50"
                  )}
                />
                <span className="relative flex items-center justify-center">
                  <ClipboardList
                    className="w-[22px] h-[22px]"
                    strokeWidth={pathname.startsWith("/admin/daily-register") ? 2.3 : 1.75}
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white"
                  />
                </span>
                <span
                  className={cn(
                    "text-[11px] leading-none tracking-tight whitespace-nowrap",
                    pathname.startsWith("/admin/daily-register") ? "font-semibold" : "font-medium"
                  )}
                >
                  Register
                </span>
              </Link>
            </div>
          </nav>
        )}
      </div>
    </div>
  );
}
