"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Utensils,
  ShieldCheck,
  UserCheck,
  Calendar,
  Receipt,
  ChevronRight,
  Sparkles,
  Smartphone,
  CheckCircle2,
  Lock,
  LogIn,
  LogOut,
  User,
} from "lucide-react";

export default function HomePage() {
  const [session, setSession] = useState<{
    role: string;
    customerId?: string;
    name?: string;
    phone?: string;
  } | null>(null);

  useEffect(() => {
    // 1. Quick check localStorage
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem("thuso_session");
      if (raw) {
        try {
          setSession(JSON.parse(raw));
        } catch {}
      }
    }

    // 2. Fetch server session
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (data?.session) {
          setSession(data.session);
          if (typeof window !== "undefined") {
            localStorage.setItem("thuso_session", JSON.stringify(data.session));
          }
        }
      })
      .catch(() => {});
  }, []);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      if (typeof window !== "undefined") {
        localStorage.removeItem("thuso_session");
      }
      setSession(null);
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#f5f2eb] via-[#fbf9f5] to-white flex flex-col">
      {/* Top Brand Bar */}
      <header className="border-b border-stone-200/80 bg-white/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="bg-black border border-stone-800 rounded-xl p-1.5 shadow-sm flex items-center justify-center">
              <img
                src="/logo.png"
                alt="Thuso - Rakhi's Kitchen"
                className="h-10 w-auto object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl font-black tracking-tight text-stone-900">THUSO</span>
                <span className="hidden sm:inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-thuso-800">
                  Rakhi&apos;s Kitchen
                </span>
              </div>
            </div>
          </Link>

          {/* Role-Aware Navigation Bar (Admin button ONLY visible to authenticated admin!) */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            {session?.role === "admin" ? (
              <>
                <Link
                  href="/admin/dashboard"
                  className="px-4 py-1.5 text-xs sm:text-sm font-bold text-white bg-[#181c24] hover:bg-black rounded-xl shadow-sm transition-all flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                  <span>Admin Command Center</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 text-xs font-semibold text-stone-600 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-stone-200 transition-colors flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : session?.role === "customer" ? (
              <>
                <Link
                  href={`/customer/dashboard?customer=${session.customerId}`}
                  className="px-4 py-1.5 text-xs sm:text-sm font-bold text-white bg-thuso-600 hover:bg-thuso-700 rounded-xl shadow-sm transition-all flex items-center gap-1.5"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>My Meal Portal</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="px-3 py-1.5 text-xs font-semibold text-stone-600 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-stone-200 transition-colors flex items-center gap-1"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/customer/dashboard"
                  className="px-3.5 py-1.5 text-xs sm:text-sm font-medium text-stone-700 hover:text-thuso-700 bg-stone-100 hover:bg-stone-200/70 rounded-xl transition-colors"
                >
                  Customer Portal
                </Link>
                <Link
                  href="/login"
                  className="px-4 py-1.5 text-xs sm:text-sm font-bold text-white bg-thuso-600 hover:bg-thuso-700 rounded-xl transition-colors flex items-center gap-1.5 shadow-2xs"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-thuso-100 text-thuso-700 text-xs font-medium mb-6 ring-1 ring-thuso-500/20">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Production-Ready Tiffin Management &amp; Customer Transparency</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900 max-w-3xl leading-[1.15]">
          Effortless Tiffin Operations &amp; Live Customer Transparency
        </h1>
        <p className="mt-4 text-base sm:text-lg text-stone-600 max-w-2xl">
          Manage daily lunch &amp; dinner registers, subscription schedules, automated billing, and instant payment receipts. Customers view their live meal status on their personal portal anytime.
        </p>

        {/* Portal Cards */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-3xl text-left">
          {/* Admin / Business Command Center Card */}
          <div className="bg-white border-2 border-stone-200 rounded-2xl p-6 sm:p-8 shadow-md hover:shadow-xl transition-all relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-stone-50 rounded-bl-full -z-0 group-hover:scale-105 transition-transform" />
            <div className="relative z-10">
              <div className="w-12 h-12 rounded-xl bg-[#181c24] text-amber-400 flex items-center justify-center mb-5 shadow-sm">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                Business Management
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mt-1">Admin Command Center</h2>
              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Full command center: Daily Lunch &amp; Dinner Register, Customer profiles, flexible meal subscriptions, invoice engine, and payment records.
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-700" />
                  <span>High-priority Daily Register with 1-click bulk status</span>
                </div>
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-700" />
                  <span>Independent Lunch and Dinner tracking</span>
                </div>
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-amber-700" />
                  <span>Automated per-tiffin / fixed monthly billing &amp; PDFs</span>
                </div>
              </div>

              <div className="mt-8">
                {session?.role === "admin" ? (
                  <Link
                    href="/admin/dashboard"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#181c24] hover:bg-black text-amber-400 font-bold text-xs sm:text-sm transition-all shadow-sm"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Open Admin Dashboard</span>
                    <ChevronRight className="w-4 h-4 ml-auto" />
                  </Link>
                ) : (
                  <div className="space-y-2">
                    <Link
                      href="/login?type=admin"
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#181c24] hover:bg-black text-white font-bold text-xs sm:text-sm transition-all shadow-sm"
                    >
                      <Lock className="w-4 h-4 text-amber-400" />
                      <span>Business Login Required</span>
                      <ChevronRight className="w-4 h-4 ml-auto" />
                    </Link>
                    <Link
                      href="/login?type=admin&mode=register"
                      className="block text-center text-[11px] font-semibold text-amber-700 hover:text-amber-800 hover:underline"
                    >
                      New tiffin service provider? Register your business →
                    </Link>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Customer Portal Card */}
          <div className="bg-white border-2 border-thuso-600/30 rounded-2xl p-6 sm:p-8 shadow-md hover:shadow-xl transition-all relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-thuso-50 rounded-bl-full -z-0 group-hover:scale-105 transition-transform" />
            <div className="relative z-10">
              <div className="w-12 h-12 rounded-xl bg-thuso-600 text-white flex items-center justify-center mb-5 shadow-sm shadow-thuso-600/30">
                <UserCheck className="w-6 h-6" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-thuso-600">
                Customer Transparency
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mt-1">Customer Meal Portal</h2>
              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Mobile-first portal for meal subscribers: Today’s delivery status, interactive month calendar, itemized invoices, and easy online payments.
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-thuso-600" />
                  <span>Live status badges (Delivered, Pending, Cancelled)</span>
                </div>
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-thuso-600" />
                  <span>Visual delivery calendar with day-by-day logs</span>
                </div>
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-thuso-600" />
                  <span>View monthly invoices, balance due &amp; download PDF</span>
                </div>
              </div>

              <div className="mt-8">
                {session?.role === "customer" && session?.customerId ? (
                  <Link
                    href={`/customer/dashboard?customer=${session.customerId}`}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold text-xs sm:text-sm transition-all shadow-sm"
                  >
                    <span>View My Tiffin Status</span>
                    <ChevronRight className="w-4 h-4 ml-auto" />
                  </Link>
                ) : (
                  <Link
                    href="/customer/dashboard"
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold text-xs sm:text-sm transition-all shadow-sm"
                  >
                    <span>Open Customer Portal</span>
                    <ChevronRight className="w-4 h-4 ml-auto" />
                  </Link>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-200/80 bg-white py-6 mt-12">
        <div className="max-w-6xl mx-auto px-4 text-center text-xs text-stone-500 space-y-1">
          <p className="font-semibold text-stone-800">THUSO – Rakhi&apos;s Kitchen</p>
          <p>Lohegaon Wagholi Road, Lohegaon, Pune – Maharashtra • Mob: 7875732006</p>
        </div>
      </footer>
    </div>
  );
}
