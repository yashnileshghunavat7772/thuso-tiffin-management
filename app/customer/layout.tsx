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
} from "lucide-react";
import { cn, formatDateTime } from "@/lib/utils";
import { Notification } from "@/types";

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
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [session, setSession] = useState<{
    role: string;
    customerId?: string;
    name?: string;
    phone?: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const stored = localStorage.getItem("thuso_session");
        if (stored) {
          const parsed = JSON.parse(stored);
          setSession(parsed);
          if (parsed.customerId) {
            setActiveCustomerId(parsed.customerId);
          }
        }
      } catch {}
    }

    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data?.session) {
          setSession(data.session);
          if (data.session.role === "customer" && data.session.customerId) {
            setActiveCustomerId(data.session.customerId);
          }
        }
      })
      .catch(() => {});

    fetch("/api/customers")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setCustomerList(data);
          const custParam = searchParams.get("customer");
          if (custParam && data.some((c: any) => c.id === custParam)) {
            setActiveCustomerId(custParam);
          } else if (!custParam) {
            let sessionCustId: string | null = null;
            try {
              const stored = localStorage.getItem("thuso_session");
              if (stored) {
                const parsed = JSON.parse(stored);
                sessionCustId = parsed.customerId || null;
              }
            } catch {}
            if (sessionCustId && data.some((c: any) => c.id === sessionCustId)) {
              setActiveCustomerId(sessionCustId);
            } else if (data.length > 0) {
              setActiveCustomerId(data[0].id);
            }
          }
        }
      })
      .catch(() => {});
  }, [searchParams]);

  // Fetch notifications for active customer
  useEffect(() => {
    if (!activeCustomerId) return;
    fetch(`/api/notifications?customerId=${activeCustomerId}`)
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

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-800 flex flex-col pb-24 md:pb-8 selection:bg-orange-500 selection:text-white">
      {/* Top Warm Navigation Header (Responsive Mobile & Desktop) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-orange-100 shadow-[0_2px_12px_-2px_rgba(28,25,23,0.05)]">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Brand Left */}
          <Link
            href={`/customer/dashboard${custQuery}`}
            className="flex items-center gap-2.5 shrink-0"
          >
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-[#c2410c] to-amber-500 flex items-center justify-center text-white shadow-sm font-black text-sm tracking-wider">
              TK
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold tracking-tight text-slate-900 text-base leading-tight">
                  THUSO
                </span>
                <span className="text-[9px] sm:text-[10px] font-bold tracking-wide uppercase px-1.5 py-0.5 bg-amber-100 text-amber-800 rounded">
                  Rakhi&apos;s Kitchen
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium leading-tight">
                Daily Fresh Tiffin Service
              </p>
            </div>
          </Link>

          {/* Desktop Center Navigation Pills */}
          <nav className="hidden lg:flex items-center gap-1 bg-[#FAF8F5] p-1 rounded-2xl border border-orange-100">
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
                      ? "bg-gradient-to-r from-[#ea580c] to-amber-500 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Notification Bell, Avatar / Admin Switcher / Logout */}
          <div className="flex items-center gap-2">
            {/* Notification Bell */}
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  setDropdownOpen(false);
                }}
                className="w-9 h-9 rounded-full bg-slate-50 border border-slate-200/80 text-slate-600 flex items-center justify-center relative hover:bg-orange-50 hover:text-[#ea580c] transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#ea580c] rounded-full ring-2 ring-white" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-orange-100 py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">Kitchen Updates</span>
                    <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                      {unreadCount} new
                    </span>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-50">
                    {notifications.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-slate-400">
                        No updates yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleMarkNotifRead(n.id)}
                          className={cn(
                            "w-full text-left px-4 py-2.5 hover:bg-orange-50/40 transition-colors",
                            !n.is_read && "bg-amber-50/40"
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-slate-800">{n.title}</span>
                            {!n.is_read && <span className="w-1.5 h-1.5 rounded-full bg-[#ea580c]" />}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">{n.message}</p>
                          <div className="text-[10px] text-slate-400 mt-1">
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
                  className="flex items-center gap-2 pr-1 sm:pr-2.5 pl-1 py-1 rounded-full border border-orange-200 bg-orange-50/60 hover:bg-orange-100/70 transition-colors"
                  title="My Profile"
                >
                  <div className="w-8 h-8 rounded-full bg-[#feeedc] border border-[#fcd9b8] text-[#c2410c] font-extrabold text-xs flex items-center justify-center">
                    {getInitials(activeCustomer.name || session.name)}
                  </div>
                  <div className="hidden sm:block text-left text-xs leading-tight">
                    <div className="font-bold text-slate-900 max-w-[110px] truncate">
                      {activeCustomer.name || session.name}
                    </div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {activeCustomer.customer_number || session.phone}
                    </div>
                  </div>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Sign Out"
                  className="p-2 sm:px-3 sm:py-1.5 rounded-full sm:rounded-xl border border-slate-200 text-slate-600 hover:text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors flex items-center gap-1.5"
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
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl border border-orange-200 bg-orange-50/50 hover:bg-orange-100/60 transition-colors text-left"
                  >
                    <div className="w-7 h-7 rounded-full bg-[#c2410c] text-white flex items-center justify-center text-xs font-bold">
                      {getInitials(activeCustomer.name)}
                    </div>
                    <div className="hidden sm:block text-xs leading-tight">
                      <div className="font-bold text-slate-900 flex items-center gap-1">
                        <span className="max-w-[100px] truncate">{activeCustomer.name}</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-200 text-slate-900 font-bold">
                          PREVIEW
                        </span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {activeCustomer.customer_number}
                      </div>
                    </div>
                    <ChevronDown className="w-3 h-3 text-slate-400" />
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 max-h-96 overflow-y-auto">
                      <div className="px-3 py-1.5 border-b border-slate-100 text-[11px] font-semibold uppercase text-slate-400">
                        Switch Customer View
                      </div>
                      {customerList.map((cust) => (
                        <button
                          key={cust.id}
                          onClick={() => handleSelectCustomer(cust.id)}
                          className={cn(
                            "w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-orange-50/50 transition-colors",
                            activeCustomerId === cust.id
                              ? "bg-amber-50 text-amber-900 font-semibold"
                              : "text-slate-700"
                          )}
                        >
                          <div>
                            <div>{cust.name}</div>
                            <div className="text-[10px] text-slate-400 font-mono">
                              {cust.customer_number}
                            </div>
                          </div>
                          {activeCustomerId === cust.id && (
                            <CheckCircle2 className="w-4 h-4 text-[#ea580c]" />
                          )}
                        </button>
                      ))}

                      <div className="pt-2 mt-1 border-t border-slate-100 px-3">
                        <Link
                          href="/admin/dashboard"
                          className="block text-center py-1.5 text-xs text-[#c2410c] hover:underline font-semibold"
                        >
                          Return to Admin Dashboard →
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href="/admin/dashboard"
                  className="px-2.5 py-1.5 rounded-xl bg-[#181c24] text-white hover:bg-black text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Sign Out"
                  className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#ea580c] to-amber-500 hover:from-[#c2410c] hover:to-amber-600 text-white text-xs font-bold transition-all shadow-sm"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>

        {/* Tablet Secondary Tab Bar (md..lg where lg center pill bar is hidden) */}
        <div className="hidden md:flex lg:hidden border-t border-orange-100/80 bg-[#FAF8F5] px-4 py-1.5 gap-1 overflow-x-auto">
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
                    ? "bg-[#ea580c] text-white shadow-xs"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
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

      {/* Mobile Fixed Bottom Navigation Bar (Matching Stitch Design) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-2 flex items-center justify-around z-50 shadow-[0_-4px_20px_-2px_rgba(0,0,0,0.06)]">
        {/* Today */}
        <Link
          href={`/customer/dashboard${custQuery}`}
          className={cn(
            "flex flex-col items-center gap-1 px-2 transition-colors",
            pathname === "/customer/dashboard" ? "text-[#c2410c]" : "text-slate-400 hover:text-slate-600"
          )}
        >
          <div
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center",
              pathname === "/customer/dashboard" ? "bg-orange-100/80 text-[#c2410c]" : ""
            )}
          >
            <Utensils className="w-4 h-4" />
          </div>
          <span className={cn("text-[10px] tracking-tight", pathname === "/customer/dashboard" ? "font-bold" : "font-medium")}>
            Today
          </span>
        </Link>

        {/* Calendar */}
        <Link
          href={`/customer/calendar${custQuery}`}
          className={cn(
            "flex flex-col items-center gap-1 px-2 transition-colors",
            pathname === "/customer/calendar" ? "text-[#c2410c]" : "text-slate-400 hover:text-slate-600"
          )}
        >
          <div
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center",
              pathname === "/customer/calendar" ? "bg-orange-100/80 text-[#c2410c]" : ""
            )}
          >
            <CalendarDays className="w-4 h-4" />
          </div>
          <span className={cn("text-[10px] tracking-tight", pathname === "/customer/calendar" ? "font-bold" : "font-medium")}>
            Calendar
          </span>
        </Link>

        {/* Center Highlighted Action: Bills */}
        <Link
          href={`/customer/bills${custQuery}`}
          className="flex flex-col items-center -mt-5 group"
        >
          <div
            className={cn(
              "w-12 h-12 rounded-full bg-gradient-to-tr from-[#c2410c] to-amber-500 text-white flex items-center justify-center shadow-lg group-active:scale-95 transition-transform",
              pathname === "/customer/bills" && "ring-4 ring-orange-200"
            )}
          >
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold text-[#c2410c] mt-1">Bills</span>
        </Link>

        {/* Support */}
        <Link
          href={`/customer/dashboard${custQuery}#support`}
          className="flex flex-col items-center gap-1 px-2 text-slate-400 hover:text-slate-600 transition-colors"
        >
          <div className="w-8 h-8 rounded-full flex items-center justify-center relative">
            <Headset className="w-4 h-4" />
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full absolute top-1.5 right-1.5" />
          </div>
          <span className="text-[10px] font-medium tracking-tight">Support</span>
        </Link>

        {/* Profile */}
        <Link
          href={`/customer/profile${custQuery}`}
          className={cn(
            "flex flex-col items-center gap-1 px-2 transition-colors",
            pathname === "/customer/profile" ? "text-[#c2410c]" : "text-slate-400 hover:text-slate-600"
          )}
        >
          <div
            className={cn(
              "w-8 h-8 rounded-full flex items-center justify-center",
              pathname === "/customer/profile" ? "bg-orange-100/80 text-[#c2410c]" : ""
            )}
          >
            <User className="w-4 h-4" />
          </div>
          <span className={cn("text-[10px] tracking-tight", pathname === "/customer/profile" ? "font-bold" : "font-medium")}>
            Profile
          </span>
        </Link>
      </nav>
    </div>
  );
}

export default function CustomerLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="p-10 text-center text-xs text-stone-400">Loading customer portal...</div>}>
      <CustomerPortalInner>{children}</CustomerPortalInner>
    </Suspense>
  );
}
