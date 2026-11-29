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
} from "lucide-react";

export default function HomePage() {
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

          <div className="flex items-center gap-2.5 sm:gap-3">
            <Link
              href="/login"
              className="px-3 py-1.5 text-xs sm:text-sm font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded-lg transition-colors flex items-center gap-1.5 shadow-2xs"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login</span>
            </Link>
            <Link
              href="/customer/dashboard"
              className="px-3.5 py-1.5 text-xs sm:text-sm font-medium text-stone-700 hover:text-thuso-700 bg-stone-100 hover:bg-stone-200/70 rounded-lg transition-colors"
            >
              Customer View
            </Link>
            <Link
              href="/admin/dashboard"
              className="px-4 py-1.5 text-xs sm:text-sm font-medium text-white bg-thuso-600 hover:bg-thuso-700 rounded-lg shadow-sm shadow-thuso-600/20 transition-all hover:shadow"
            >
              Admin Portal
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-16 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-thuso-100 text-thuso-700 text-xs font-medium mb-6 ring-1 ring-thuso-500/20">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Production-Ready Tiffin Management & Customer Transparency</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-stone-900 max-w-3xl leading-[1.15]">
          Effortless Tiffin Operations & Live Customer Transparency
        </h1>
        <p className="mt-4 text-base sm:text-lg text-stone-600 max-w-2xl">
          Manage daily lunch & dinner registers, subscription schedules, automated billing, and instant payment receipts. Customers view their live meal status on their personal portal anytime.
        </p>

        {/* Portal Cards */}
        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-3xl text-left">
          {/* Admin Portal Card */}
          <div className="bg-white border-2 border-thuso-600/30 rounded-2xl p-6 sm:p-8 shadow-md hover:shadow-xl transition-all relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-thuso-50 rounded-bl-full -z-0 group-hover:scale-105 transition-transform" />
            <div className="relative z-10">
              <div className="w-12 h-12 rounded-xl bg-thuso-600 text-white flex items-center justify-center mb-5 shadow-sm shadow-thuso-600/30">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-thuso-600">
                Business Management
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mt-1">Admin Portal</h2>
              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Full command center: Daily Lunch & Dinner Register, Customer profiles, flexible meal subscriptions, invoice engine, and payment records.
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-thuso-600" />
                  <span>High-priority Daily Register with 1-click bulk status</span>
                </div>
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-thuso-600" />
                  <span>Independent Lunch and Dinner tracking</span>
                </div>
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-thuso-600" />
                  <span>Automated per-tiffin / fixed monthly billing & PDFs</span>
                </div>
              </div>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Link
                  href="/login"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold text-xs sm:text-sm transition-all shadow-sm shadow-thuso-600/20"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <span>Business Login</span>
                  <ChevronRight className="w-4 h-4 ml-auto sm:ml-0" />
                </Link>
                <Link
                  href="/admin/daily-register"
                  className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 font-semibold text-xs sm:text-sm text-center transition-colors"
                >
                  Daily Register
                </Link>
              </div>
            </div>
          </div>

          {/* Customer Portal Card */}
          <div className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 shadow-sm hover:shadow-xl transition-all relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-stone-50 rounded-bl-full -z-0 group-hover:scale-105 transition-transform" />
            <div className="relative z-10">
              <div className="w-12 h-12 rounded-xl bg-stone-800 text-white flex items-center justify-center mb-5 shadow-sm">
                <UserCheck className="w-6 h-6" />
              </div>
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Self-Service & Transparency
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 mt-1">Customer Portal</h2>
              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Mobile-first portal for meal subscribers: Today’s delivery status, interactive month calendar, itemized invoices, and easy online payments.
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Live status badges (Delivered, Pending, Cancelled)</span>
                </div>
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Visual delivery calendar with day-by-day logs</span>
                </div>
                <div className="flex items-center text-xs text-stone-600 gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>View monthly invoices, balance due & download PDF</span>
                </div>
              </div>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <Link
                  href="/login"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-black text-white font-bold text-xs sm:text-sm transition-all shadow-sm"
                >
                  <UserCheck className="w-4 h-4 text-emerald-400" />
                  <span>Customer Login</span>
                  <ChevronRight className="w-4 h-4 ml-auto sm:ml-0" />
                </Link>
                <Link
                  href="/customer/dashboard"
                  className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-50 font-semibold text-xs sm:text-sm text-center transition-colors"
                >
                  Live View
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Demo Switcher Bar */}
        <div className="mt-12 w-full max-w-3xl bg-white/70 border border-stone-200/90 rounded-2xl p-5 text-left">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-thuso-600" />
              <span className="text-xs font-semibold text-stone-800 uppercase tracking-wider">
                Instant Customer Switcher (Demo View)
              </span>
            </div>
            <span className="text-xs text-stone-500">Click any customer to preview their portal</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <Link
              href="/customer/dashboard?customer=cust-001"
              className="p-3 rounded-xl border border-stone-200 bg-white hover:border-thuso-500 hover:bg-thuso-50/50 transition-all text-xs"
            >
              <div className="font-semibold text-stone-900">Rahul</div>
              <div className="text-stone-500 text-[11px] mt-0.5">THU-001 • Today: Lunch Yes, Dinner No</div>
              <div className="mt-1.5 flex items-center gap-1.5 text-emerald-700 font-medium text-[11px]">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Lunch Delivered Today
              </div>
            </Link>

            <Link
              href="/customer/dashboard?customer=cust-002"
              className="p-3 rounded-xl border border-stone-200 bg-white hover:border-thuso-500 hover:bg-thuso-50/50 transition-all text-xs"
            >
              <div className="font-semibold text-stone-900">Amit</div>
              <div className="text-stone-500 text-[11px] mt-0.5">THU-002 • Today: Lunch No, Dinner Yes</div>
              <div className="mt-1.5 flex items-center gap-1.5 text-blue-700 font-medium text-[11px]">
                <span className="w-2 h-2 rounded-full bg-blue-500" />
                Dinner Ordered Tonight
              </div>
            </Link>

            <Link
              href="/customer/dashboard?customer=cust-003"
              className="p-3 rounded-xl border border-stone-200 bg-white hover:border-thuso-500 hover:bg-thuso-50/50 transition-all text-xs"
            >
              <div className="font-semibold text-stone-900">Sneha</div>
              <div className="text-stone-500 text-[11px] mt-0.5">THU-003 • Today: Lunch Yes, Dinner Yes</div>
              <div className="mt-1.5 flex items-center gap-1.5 text-emerald-700 font-medium text-[11px]">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Both Meals Ordered
              </div>
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-white py-6 text-center text-xs text-stone-500">
        <p>© 2026 Thuso Tiffin Services • Professional Tiffin Management System • Built with Next.js & Supabase</p>
      </footer>
    </div>
  );
}
