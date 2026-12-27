"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  Utensils,
  Calendar,
  CalendarDays,
  History,
  Receipt,
  CreditCard,
  User,
  ChevronDown,
  CheckCircle2,
  LogOut,
  LogIn,
  ShieldCheck,
  Bell,
  Headset,
  Wallet,
  MoreHorizontal,
  X,
} from "lucide-react";
import { cn, formatDateTime } from "@/lib/utils";
import { Notification } from "@/types";
import { KpiGridSkeleton } from "@/components/ui/Skeleton";

interface CustomerItem {
  id: string;
  name: string;
  customer_number: string;
  phone?: string;
  status?: string;
}

function getInitials(name?: string): string {
  if (!name) return "TC";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

function CustomerPortalInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [customerList, setCustomerList] = useState<CustomerItem[]>([]);
  const [activeCustomerId, setActiveCustomerId] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [session, setSession] = useState<{
    role: string;
    customerId?: string;
    name?: string;
    phone?: string;
  } | null>(null);

  useEffect(() => {
    const custParam = searchParams.get("customer");
    let localSession: any = null;

    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("thuso_session");
        if (stored) {
          localSession = JSON.parse(stored);
          setSession(localSession);
        }
      } catch {}
    }

    const immediateCustId = custParam || localSession?.customerId || "";
    if (immediateCustId) {
      setActiveCustomerId(immediateCustId);
    }

    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        const activeSession = data?.session || null;
        setSession(activeSession);

        if (activeSession?.role === "customer" && activeSession.customerId && !custParam) {
          setActiveCustomerId(activeSession.customerId);
        }

        if (activeSession?.role === "admin") {
          fetch("/api/customers", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : []))
            .then((list) => {
              if (Array.isArray(list)) {
                setCustomerList(list);
                if (!custParam && list.length > 0) {
                  setActiveCustomerId(list[0].id);
                }
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [searchParams]);

  useEffect(() => {
    if (!activeCustomerId) return;
    fetch(`/api/notifications?customerId=${activeCustomerId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (Array.isArray(data)) setNotifications(data.slice(0, 8));
      })
      .catch(() => {});
  }, [activeCustomerId]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkNotifRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
    } catch {}
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      if (typeof window !== "undefined") {
        localStorage.removeItem("thuso_session");
      }
      router.push("/login");
    }
  };

  const activeCustomer =
    customerList.find((c) => c.id === activeCustomerId) ||
    customerList[0] || {
      id: activeCustomerId || "cust-01",
      name: session?.name || "Customer",
      customer_number: "THU",
    };

  const handleSelectCustomer = (id: string) => {
    setActiveCustomerId(id);
    setDropdownOpen(false);
    const params = new URLSearchParams(searchParams.toString());
    params.set("customer", id);
    router.push(`${pathname}?${params.toString()}`);
  };

  const custQuery = activeCustomerId ? `?customer=${activeCustomerId}` : "";

  const desktopNavLinks = [
    { label: "Today", href: `/customer/dashboard${custQuery}`, icon: Utensils },
    { label: "Calendar", href: `/customer/calendar${custQuery}`, icon: Calendar },
    { label: "Bills", href: `/customer/bills${custQuery}`, icon: Receipt },
    { label: "History", href: `/customer/history${custQuery}`, icon: History },
    { label: "Payments", href: `/customer/payments${custQuery}`, icon: CreditCard },
    { label: "Profile", href: `/customer/profile${custQuery}`, icon: User },
  ];

  const isMoreRouteActive =
    pathname === "/customer/payments" || pathname === "/customer/profile";

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900 flex flex-col pb-bottom-nav md:pb-8 selection:bg-thuso-600 selection:text-white">
      {/* Top Warm Navigation Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200/80 shadow-[0_2px_12px_-2px_rgba(24,28,36,0.05)]">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Brand Left */}
          <Link
            href={`/customer/dashboard${custQuery}`}
            className="flex items-center gap-2.5 shrink-0"
          >
            <div className="bg-[#181C24] border border-stone-800 rounded-xl p-1 sm:p-1.5 shadow-sm flex items-center justify-center shrink-0">
              <img
                src="/logo.png"
                alt="Thuso - Rakhi's Kitchen"
                className="h-8 sm:h-9 w-auto object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold tracking-tight text-stone-900 text-base leading-tight">
                  THUSO
                </span>
                <span className="text-[10px] font-bold tracking-wide uppercase px-1.5 py-0.5 bg-amber-100 text-amber-900 rounded">
                  Rakhi&apos;s Kitchen
                </span>
              </div>
              <p className="text-[11px] text-stone-500 font-medium leading-tight">
                Daily Fresh Tiffin Service
              </p>
            </div>
          </Link>

          {/* Desktop Center Navigation Pills */}
          <nav className="hidden lg:flex items-center gap-1 bg-[#FAF8F5] p-1 rounded-2xl border border-stone-200">
            {desktopNavLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href.split("?")[0];
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all",
                    isActive
                      ? "bg-[#181C24] text-[#E5A93C] shadow-xs"
                      : "text-stone-600 hover:text-stone-900 hover:bg-white"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setDropdownOpen(false);
                }}
                className="w-9 h-9 rounded-full bg-stone-50 border border-stone-200 text-stone-600 flex items-center justify-center relative hover:bg-amber-50 hover:text-amber-700 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-amber-600 rounded-full ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-stone-200 py-2 z-50">
                  <div className="px-4 py-2 border-b border-stone-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-900">Kitchen Updates</span>
                    <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full">
                      {unreadCount} new
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-stone-400">
                        No updates yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleMarkNotifRead(n.id)}
                          className={cn(
                            "w-full text-left px-4 py-2.5 hover:bg-amber-50/40 transition-colors",
                            !n.is_read && "bg-amber-50/40"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-stone-800">{n.title}</span>
                            {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />}
                          </div>
                          <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">{n.message}</p>
                          <div className="text-[11px] text-stone-400 mt-1">
                            {formatDateTime(n.created_at)}
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {session?.role === "customer" ? (
              <div className="flex items-center gap-2">
                <Link
                  href={`/customer/profile${custQuery}`}
                  className="flex items-center gap-2 pr-1 sm:pr-2.5 pl-1 py-1 rounded-full border border-amber-200 bg-amber-50/70 hover:bg-amber-100/70 transition-colors"
                  title="My Profile"
                >
                  <div className="w-8 h-8 rounded-full bg-[#181C24] text-[#E5A93C] font-extrabold text-xs flex items-center justify-center">
                    {getInitials(activeCustomer.name || session.name)}
                  </div>
                  <div className="hidden sm:block text-left text-xs leading-tight">
                    <div className="font-bold text-stone-900 max-w-[110px] truncate">
                      {activeCustomer.name || session.name}
                    </div>
                    <div className="text-[11px] text-stone-500 font-mono">
                      {activeCustomer.customer_number || session.phone}
                    </div>
                  </div>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Sign Out"
                  className="p-2 sm:px-3 sm:py-1.5 rounded-full sm:rounded-xl border border-stone-200 text-stone-600 hover:text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors flex items-center gap-1.5"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : session?.role === "admin" ? (
              <div className="flex items-center gap-1.5">
                <div className="relative">
                  <button
                    onClick={() => {
                      setDropdownOpen(!dropdownOpen);
                      setNotifOpen(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-amber-200 bg-amber-50/60 hover:bg-amber-100/60 transition-colors text-left"
                  >
                    <div className="w-7 h-7 rounded-full bg-amber-600 text-white flex items-center justify-center text-xs font-bold">
                      {getInitials(activeCustomer.name)}
                    </div>
                    <div className="hidden sm:block text-xs leading-tight">
                      <div className="font-bold text-stone-900 flex items-center gap-1">
                        <span className="max-w-[100px] truncate">{activeCustomer.name}</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-200 text-stone-900 font-bold">
                          PREVIEW
                        </span>
                      </div>
                      <div className="text-[11px] text-stone-500 font-mono">
                        {activeCustomer.customer_number}
                      </div>
                    </div>
                    <ChevronDown className="w-3 h-3 text-stone-400" />
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-stone-200 py-2 z-50 max-h-96 overflow-y-auto">
                      <div className="px-3 py-1.5 border-b border-stone-100 text-[11px] font-semibold uppercase text-stone-400">
                        Switch Customer View
                      </div>
                      {customerList.map((cust) => (
                        <button
                          key={cust.id}
                          onClick={() => handleSelectCustomer(cust.id)}
                          className={cn(
                            "w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-amber-50/50 transition-colors",
                            activeCustomerId === cust.id
                              ? "bg-amber-50 text-amber-900 font-semibold"
                              : "text-stone-700"
                          )}
                        >
                          <div>
                            <div>{cust.name}</div>
                            <div className="text-[11px] text-stone-400 font-mono">
                              {cust.customer_number}
                            </div>
                          </div>
                          {activeCustomerId === cust.id && (
                            <CheckCircle2 className="w-4 h-4 text-amber-600" />
                          )}
                        </button>
                      ))}

                      <div className="pt-2 mt-1 border-t border-stone-100 px-3">
                        <Link
                          href="/admin/dashboard"
                          className="block text-center py-1.5 text-xs text-amber-700 hover:underline font-semibold"
                        >
                          Return to Admin Dashboard →
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href="/admin/dashboard"
                  className="px-2.5 py-1.5 rounded-xl bg-[#181C24] text-white hover:bg-black text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E5A93C]" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Sign Out"
                  className="p-2 rounded-xl border border-stone-200 text-stone-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>

        {/* Tablet Secondary Tab Bar */}
        <div className="hidden md:flex lg:hidden border-t border-stone-200/80 bg-[#FAF8F5] px-4 py-1.5 gap-1 overflow-x-auto">
          {desktopNavLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href.split("?")[0];
            return (
              <Link
                key={link.label}
                href={link.href}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all",
                  isActive
                    ? "bg-[#181C24] text-[#E5A93C] shadow-xs"
                    : "text-stone-600 hover:bg-white hover:text-stone-900"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{link.label}</span>
              </Link>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-4 sm:px-6 sm:py-6">
        {children}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (Clean active indicator, 22-24px icons, 48px+ targets, safe-area padding) */}
      <nav
        aria-label="Customer mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-50 nav-surface pb-safe"
      >
        <div className="flex items-stretch justify-around px-1 pt-1 pb-1.5">
          {(
            [
              {
                href: `/customer/dashboard${custQuery}`,
                label: "Today",
                icon: Utensils,
                active: pathname === "/customer/dashboard",
              },
              {
                href: `/customer/calendar${custQuery}`,
                label: "Calendar",
                icon: CalendarDays,
                active: pathname === "/customer/calendar",
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.label}
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={cn(
                  "flex-1 min-h-[52px] flex flex-col items-center justify-center gap-1 transition-colors active:scale-95",
                  tab.active ? "text-amber-700" : "text-stone-400 hover:text-stone-700"
                )}
              >
                <span
                  className={cn(
                    "w-5 h-[2.5px] rounded-full transition-all duration-200 mb-0.5",
                    tab.active ? "bg-amber-600 opacity-100 scale-x-100" : "opacity-0 scale-x-50"
                  )}
                />
                <Icon className="w-[22px] h-[22px]" strokeWidth={tab.active ? 2.3 : 1.75} />
                <span
                  className={cn(
                    "text-[11px] leading-none tracking-tight whitespace-nowrap",
                    tab.active ? "font-semibold" : "font-medium"
                  )}
                >
                  {tab.label}
                </span>
              </Link>
            );
          })}

          {/* Center Highlighted Primary Action: Bills (balanced inside bar, zero clutter) */}
          <Link
            href={`/customer/bills${custQuery}`}
            aria-current={pathname === "/customer/bills" ? "page" : undefined}
            className="flex-1 min-h-[52px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform"
          >
            <span
              className={cn(
                "w-10 h-10 rounded-2xl flex items-center justify-center transition-all",
                pathname === "/customer/bills"
                  ? "bg-[#181C24] text-[#E5A93C] shadow-md"
                  : "bg-[#181C24]/90 text-[#E5A93C]/90"
              )}
            >
              <Wallet className="w-[21px] h-[21px]" strokeWidth={pathname === "/customer/bills" ? 2.2 : 1.85} />
            </span>
            <span
              className={cn(
                "text-[11px] leading-none tracking-tight whitespace-nowrap",
                pathname === "/customer/bills"
                  ? "text-stone-900 font-bold"
                  : "text-stone-600 font-medium"
              )}
            >
              Bills
            </span>
          </Link>

          <Link
            href={`/customer/history${custQuery}`}
            aria-current={pathname === "/customer/history" ? "page" : undefined}
            className={cn(
              "flex-1 min-h-[52px] flex flex-col items-center justify-center gap-1 transition-colors active:scale-95",
              pathname === "/customer/history" ? "text-amber-700" : "text-stone-400 hover:text-stone-700"
            )}
          >
            <span
              className={cn(
                "w-5 h-[2.5px] rounded-full transition-all duration-200 mb-0.5",
                pathname === "/customer/history" ? "bg-amber-600 opacity-100 scale-x-100" : "opacity-0 scale-x-50"
              )}
            />
            <History
              className="w-[22px] h-[22px]"
              strokeWidth={pathname === "/customer/history" ? 2.3 : 1.75}
            />
            <span
              className={cn(
                "text-[11px] leading-none tracking-tight whitespace-nowrap",
                pathname === "/customer/history" ? "font-semibold" : "font-medium"
              )}
            >
              History
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMoreOpen(true)}
            aria-label="Open more menu"
            className={cn(
              "flex-1 min-h-[52px] flex flex-col items-center justify-center gap-1 transition-colors active:scale-95",
              isMoreRouteActive || mobileMoreOpen
                ? "text-amber-700"
                : "text-stone-400 hover:text-stone-700"
            )}
          >
            <span
              className={cn(
                "w-5 h-[2.5px] rounded-full transition-all duration-200 mb-0.5",
                isMoreRouteActive || mobileMoreOpen
                  ? "bg-amber-600 opacity-100 scale-x-100"
                  : "opacity-0 scale-x-50"
              )}
            />
            <MoreHorizontal
              className="w-[22px] h-[22px]"
              strokeWidth={isMoreRouteActive || mobileMoreOpen ? 2.3 : 1.75}
            />
            <span
              className={cn(
                "text-[11px] leading-none tracking-tight whitespace-nowrap",
                isMoreRouteActive || mobileMoreOpen ? "font-semibold" : "font-medium"
              )}
            >
              More
            </span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Sheet for Payments, Profile & Support */}
      {mobileMoreOpen && (
        <div
          onClick={() => setMobileMoreOpen(false)}
          className="md:hidden fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-xs flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white rounded-t-3xl p-5 space-y-3 shadow-2xl"
            style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 1.5rem)" }}
          >
            <div className="w-10 h-1 rounded-full bg-stone-200 mx-auto -mt-1 mb-1" />
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <span className="text-sm font-bold text-stone-900">Portal Menu</span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <Link
                href={`/customer/payments${custQuery}`}
                onClick={() => setMobileMoreOpen(false)}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-stone-50/90 hover:bg-amber-50 font-semibold text-sm text-stone-800 transition-colors"
              >
                <CreditCard className="w-4 h-4 text-amber-700" />
                <span>Payment Receipts</span>
              </Link>
              <Link
                href={`/customer/profile${custQuery}`}
                onClick={() => setMobileMoreOpen(false)}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-stone-50/90 hover:bg-amber-50 font-semibold text-sm text-stone-800 transition-colors"
              >
                <User className="w-4 h-4 text-amber-700" />
                <span>My Profile &amp; Password</span>
              </Link>
              <Link
                href={`/customer/dashboard${custQuery}#support`}
                onClick={() => setMobileMoreOpen(false)}
                className="flex items-center gap-3 p-3.5 rounded-xl bg-stone-50/90 hover:bg-amber-50 font-semibold text-sm text-stone-800 transition-colors"
              >
                <Headset className="w-4 h-4 text-emerald-700" />
                <span>Kitchen Support &amp; FAQs</span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto p-6">
          <KpiGridSkeleton count={3} />
        </div>
      }
    >
      <CustomerPortalInner>{children}</CustomerPortalInner>
    </Suspense>
  );
}
