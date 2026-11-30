"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  Utensils,
  Clock,
  Calendar,
  History,
  Receipt,
  CreditCard,
  User,
  ChevronDown,
  CheckCircle2,
  LogOut,
  LogIn,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CustomerItem {
  id: string;
  name: string;
  customer_number: string;
  phone?: string;
  status?: string;
}

function CustomerPortalInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  const [customerList, setCustomerList] = useState<CustomerItem[]>([]);
  const [activeCustomerId, setActiveCustomerId] = useState<string>("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [session, setSession] = useState<{
    role: string;
    customerId?: string;
    name?: string;
    phone?: string;
  } | null>(null);

  useEffect(() => {
    // 1. Instant hydration from localStorage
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

    // 2. Check if user is logged in via server session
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

    // 3. Fetch live customers from database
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
      name: "Customer",
      customer_number: "THU",
    };

  const handleSelectCustomer = (id: string) => {
    setActiveCustomerId(id);
    setDropdownOpen(false);
    const params = new URLSearchParams(searchParams.toString());
    params.set("customer", id);
    router.push(`${pathname}?${params.toString()}`);
  };

  const navLinks = [
    { label: "Today's Status", href: `/customer/dashboard?customer=${activeCustomerId}`, icon: Clock },
    { label: "Calendar", href: `/customer/calendar?customer=${activeCustomerId}`, icon: Calendar },
    { label: "History", href: `/customer/history?customer=${activeCustomerId}`, icon: History },
    { label: "Bills & Invoices", href: `/customer/bills?customer=${activeCustomerId}`, icon: Receipt },
    { label: "Payments", href: `/customer/payments?customer=${activeCustomerId}`, icon: CreditCard },
    { label: "My Profile", href: `/customer/profile?customer=${activeCustomerId}`, icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#FBF9F5] flex flex-col pb-16 md:pb-6">
      {/* Top Brand & Customer Bar */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-40 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="bg-black border border-stone-800 rounded-xl p-1.5 shadow-sm flex items-center justify-center">
                <img
                  src="/logo.png"
                  alt="Thuso - Rakhi's Kitchen"
                  className="h-9 w-auto object-contain"
                />
              </div>
              <div>
                <span className="font-black text-base tracking-tight text-stone-900">THUSO</span>
                <span className="hidden sm:inline-block ml-1.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-900">
                  Rakhi&apos;s Kitchen
                </span>
              </div>
            </Link>
          </div>

          {/* User Account / Customer Switcher Bar */}
          <div className="flex items-center gap-2.5">
            {session?.role === "customer" ? (
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50">
                  <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold">
                    {session.name ? session.name.charAt(0) : "C"}
                  </div>
                  <div className="text-left text-xs leading-tight">
                    <div className="font-semibold text-stone-900">{session.name}</div>
                    <div className="text-[10px] text-stone-500 font-mono">{session.phone}</div>
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  title="Sign Out"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 text-stone-600 hover:text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : session?.role === "admin" ? (
              <div className="flex items-center gap-2">
                {/* Switcher only for Business Admin in preview mode */}
                <div className="relative">
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 transition-colors text-left"
                  >
                    <div className="w-6 h-6 rounded-full bg-amber-600 text-white flex items-center justify-center text-xs font-bold">
                      {activeCustomer.name.charAt(0)}
                    </div>
                    <div className="hidden sm:block text-xs leading-tight">
                      <div className="font-semibold text-stone-900 flex items-center gap-1">
                        <span>{activeCustomer.name}</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-200 text-stone-900 font-bold">
                          ADMIN PREVIEW
                        </span>
                      </div>
                      <div className="text-[10px] text-stone-500 font-mono">
                        {activeCustomer.customer_number}
                      </div>
                    </div>
                    <ChevronDown className="w-3 h-3 text-stone-400" />
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 mt-2 w-72 bg-white rounded-2xl shadow-xl border border-stone-200 py-2 z-50">
                      <div className="px-3 py-1.5 border-b border-stone-100 text-[11px] font-semibold uppercase text-stone-400">
                        Switch Customer View
                      </div>
                      {customerList.map((cust) => (
                        <button
                          key={cust.id}
                          onClick={() => handleSelectCustomer(cust.id)}
                          className={cn(
                            "w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between hover:bg-stone-50 transition-colors",
                            activeCustomerId === cust.id ? "bg-amber-50 text-amber-900 font-semibold" : "text-stone-700"
                          )}
                        >
                          <div>
                            <div>{cust.name}</div>
                            <div className="text-[10px] text-stone-400 font-mono">{cust.customer_number}</div>
                          </div>
                          {activeCustomerId === cust.id && <CheckCircle2 className="w-4 h-4 text-amber-600" />}
                        </button>
                      ))}

                      <div className="pt-2 mt-1 border-t border-stone-100 px-3">
                        <Link
                          href="/admin/dashboard"
                          className="block text-center py-1.5 text-xs text-amber-700 hover:text-amber-800 font-medium"
                        >
                          Return to Admin Dashboard →
                        </Link>
                      </div>
                    </div>
                  )}
                </div>

                <Link
                  href="/admin/dashboard"
                  className="px-3 py-1.5 rounded-xl bg-[#181c24] text-white hover:bg-black text-xs font-bold transition-all shadow-xs flex items-center gap-1"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Admin</span>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Log Out of Admin"
                  className="p-1.5 rounded-xl border border-stone-200 text-stone-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold transition-all shadow-sm"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Customer Sign In</span>
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Navigation Tabs */}
        <div className="hidden md:block border-t border-stone-100 bg-stone-50/70">
          <div className="max-w-5xl mx-auto px-4 flex gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = pathname === link.href.split("?")[0];
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-all",
                    isActive
                      ? "border-thuso-600 text-thuso-700 bg-white shadow-2xs"
                      : "border-transparent text-stone-600 hover:text-stone-900 hover:bg-white/50"
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Customer View Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto p-4 sm:p-6">{children}</main>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-stone-200 flex items-center justify-around py-2 z-40 shadow-lg">
        {navLinks.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href.split("?")[0];
          return (
            <Link
              key={link.label}
              href={link.href}
              className={cn(
                "flex flex-col items-center gap-1 text-[10px] font-medium transition-colors px-2 py-1",
                isActive ? "text-thuso-600 font-bold" : "text-stone-500 hover:text-stone-900"
              )}
            >
              <Icon className="w-4 h-4" />
              <span>{link.label.split(" ")[0]}</span>
            </Link>
          );
        })}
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
