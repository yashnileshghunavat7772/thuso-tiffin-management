"use client";

import { useState, useEffect } from "react";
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
} from "lucide-react";
import { cn, formatTodayLabelIST } from "@/lib/utils";
import { KpiGridSkeleton } from "@/components/ui/Skeleton";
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

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col md:flex-row">
      {/* Mobile App Top Bar */}
      <header className="md:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/90 shadow-2xs">
        <div className="px-4 py-2.5 flex items-center justify-between">
          {/* Menu Button & Circular Brand Info */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 -ml-1 text-stone-700 hover:text-stone-900 rounded-lg active:bg-stone-100 transition-colors"
              aria-label="Open Navigation Menu"
              type="button"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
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

          {/* Quick Action: Switch to Customer Portal */}
          <Link
            href="/customer/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 active:scale-95 transition-all"
          >
            <ExternalLink className="w-3.5 h-3.5 text-stone-500" />
            <span className="hidden sm:inline">Customer View</span>
            <span className="sm:hidden">Portal</span>
          </Link>
        </div>

        {/* Date & Live Poll Secondary Status Stripe */}
        <div className="bg-[#181C24] text-stone-300 px-4 py-1.5 flex items-center justify-between text-[11px] font-medium border-t border-stone-800">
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

      {/* Desktop Sidebar & Mobile Slide-over Drawer */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-[#181C24] text-white flex flex-col transition-transform duration-200 ease-in-out md:static md:translate-x-0 border-r border-stone-800 shadow-2xl md:shadow-none",
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <Link href="/admin/dashboard" className="flex items-center gap-2.5">
            <div className="bg-black border border-stone-800 rounded-xl p-1.5 shadow-md flex items-center justify-center">
              <img src="/logo.png" alt="Thuso" className="h-10 w-auto object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-base tracking-wider text-white">THUSO</span>
                <span className="text-[9px] bg-amber-400 text-stone-900 font-extrabold px-1.5 py-0.5 rounded">
                  OPS
                </span>
              </div>
              <p className="text-[11px] text-amber-300 font-medium truncate max-w-[155px]">{providerDisplayName}</p>
            </div>
          </Link>

          <button
            onClick={() => setMobileMenuOpen(false)}
            className="md:hidden text-stone-400 hover:text-white"
            type="button"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Date / Shift Pill */}
        <div className="px-4 py-3 bg-white/5 border-b border-white/10 flex items-center justify-between text-xs text-stone-300">
          <div className="flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-medium">{formatTodayLabelIST("short")}</span>
          </div>
          <span className="text-[10px] font-semibold bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/30">
            LIVE POLL
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNavItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/admin/dashboard" && pathname.startsWith(item.href));
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all duration-150 group",
                  isActive
                    ? "bg-gradient-to-r from-[#d97706] to-[#b45309] text-white shadow-lg shadow-amber-900/40 ring-1 ring-amber-400/30 font-bold"
                    : "text-stone-300/90 hover:bg-white/[0.08] hover:text-white"
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      "w-4 h-4 transition-colors",
                      isActive ? "text-white" : "text-amber-400/80 group-hover:text-amber-300"
                    )}
                  />
                  <span>{item.label}</span>
                </div>

                {item.badge && (
                  <span
                    className={cn(
                      "text-[10px] font-bold px-1.5 py-0.5 rounded-full uppercase tracking-wider",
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

        {/* Bottom Switcher Card */}
        <div className="p-3.5 border-t border-white/10">
          <Link
            href="/customer/dashboard"
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs text-stone-200 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Customer Portal View</span>
            </div>
            <ExternalLink className="w-3.5 h-3.5 text-stone-400" />
          </Link>

          <div className="mt-3 flex items-center justify-between px-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-7 h-7 rounded-full bg-amber-600 flex items-center justify-center text-xs font-bold text-white border border-white/20 shrink-0">
                {providerInitials}
              </div>
              <div className="text-[11px] leading-tight min-w-0">
                <div className="font-semibold text-white truncate">{providerDisplayName}</div>
                <div className="text-amber-300 font-mono text-[10px]">{providerPhone}</div>
              </div>
            </div>

            <button
              onClick={handleLogout}
              title="Sign Out"
              type="button"
              className="p-1.5 rounded-lg bg-white/10 hover:bg-rose-500/20 text-stone-300 hover:text-rose-300 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Top Header */}
        <header className="hidden md:flex h-16 border-b border-stone-200/90 bg-white/90 backdrop-blur-sm sticky top-0 z-30 px-6 items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-stone-700">Thuso Business Management Console</h1>
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200">
              {isSuperAdmin ? "Super Admin" : "Provider"} • {providerDisplayName}
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-xs text-stone-500 font-medium">
              Timezone: <span className="font-semibold text-stone-700">Asia/Kolkata (IST)</span>
            </div>

            <Link
              href="/customer/dashboard"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-medium text-stone-700 transition-colors shadow-2xs"
            >
              <span>Preview Customer View</span>
              <ExternalLink className="w-3 h-3 text-stone-400" />
            </Link>
          </div>
        </header>

        {/* Page Content (extra bottom padding on mobile for fixed bottom nav) */}
        <main className="flex-1 px-4 pt-4 pb-24 sm:p-6 md:pb-8 max-w-7xl w-full mx-auto">
          <div key={pathname} className="animate-fade-up">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-stone-200 shadow-[0_-4px_20px_-2px_rgba(0,0,0,0.06)]">
        <div className="flex items-center justify-around px-2 py-1.5">
          <Link
            href="/admin/dashboard"
            className={cn(
              "flex flex-col items-center justify-center py-1 px-2.5 transition-colors active:scale-95",
              pathname === "/admin/dashboard"
                ? "text-amber-600 font-bold"
                : "text-stone-500 hover:text-stone-900"
            )}
          >
            <LayoutDashboard className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Dashboard</span>
          </Link>

          <Link
            href="/admin/daily-register"
            className={cn(
              "flex flex-col items-center justify-center py-1 px-2.5 relative transition-colors active:scale-95",
              pathname.startsWith("/admin/daily-register")
                ? "text-amber-600 font-bold"
                : "text-stone-500 hover:text-stone-900"
            )}
          >
            <span className="absolute top-1 right-2.5 w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white" />
            <ClipboardList className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Register</span>
          </Link>

          <Link
            href="/admin/customers"
            className={cn(
              "flex flex-col items-center justify-center py-1 px-2.5 transition-colors active:scale-95",
              pathname.startsWith("/admin/customers")
                ? "text-amber-600 font-bold"
                : "text-stone-500 hover:text-stone-900"
            )}
          >
            <Users className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Customers</span>
          </Link>

          <Link
            href="/admin/billing"
            className={cn(
              "flex flex-col items-center justify-center py-1 px-2.5 transition-colors active:scale-95",
              pathname.startsWith("/admin/billing")
                ? "text-amber-600 font-bold"
                : "text-stone-500 hover:text-stone-900"
            )}
          >
            <Calculator className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Billing</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center py-1 px-2.5 text-stone-500 hover:text-stone-900 transition-colors active:scale-95"
          >
            <Menu className="w-5 h-5 mb-0.5" />
            <span className="text-[10px] tracking-tight">Menu</span>
          </button>
        </div>
      </nav>

      {/* Backdrop for mobile drawer */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-950/70 z-40 md:hidden backdrop-blur-xs"
        />
      )}
    </div>
  );
}
