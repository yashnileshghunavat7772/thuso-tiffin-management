"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  ShieldCheck,
  User,
  Phone,
  Lock,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "";

  const [loginType, setLoginType] = useState<"admin" | "customer">("admin");
  const [phone, setPhone] = useState<string>("7875732006");
  const [password, setPassword] = useState<string>("yasht007");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleTabSwitch = (type: "admin" | "customer") => {
    setLoginType(type);
    setError(null);
    if (type === "admin") {
      setPhone("7875732006");
      setPassword("yasht007");
    } else {
      setPhone("");
      setPassword("");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed. Please check your credentials.");
        setLoading(false);
        return;
      }

      // Save user session in localStorage for instantaneous client hydration
      if (typeof window !== "undefined") {
        localStorage.setItem("thuso_session", JSON.stringify(data.session));
      }

      // Redirect based on role
      if (data.session.role === "admin") {
        router.push(redirectUrl || "/admin/dashboard");
      } else {
        router.push(`/customer/dashboard?customer=${data.session.customerId}`);
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center items-center px-4 py-12">
      {/* Brand & Logo Header */}
      <div className="max-w-md w-full text-center space-y-3 mb-8">
        <Link href="/" className="inline-flex items-center gap-3 group">
          <div className="bg-black border border-stone-800 rounded-2xl p-2.5 shadow-md flex items-center justify-center transition-transform group-hover:scale-105">
            <img
              src="/logo.png"
              alt="Thuso - Rakhi's Kitchen"
              className="h-12 w-auto object-contain"
            />
          </div>
        </Link>
        <div>
          <h1 className="text-2xl font-black tracking-tight text-stone-900">
            THUSO – Rakhi&apos;s Kitchen
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 font-medium">
            Tiffin Management System &amp; Customer Portal
          </p>
        </div>
      </div>

      {/* Main Login Card */}
      <div className="max-w-md w-full bg-white border border-stone-200/90 rounded-3xl p-6 sm:p-8 shadow-md space-y-6">
        {/* Toggle Admin vs Customer */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-stone-100 border border-stone-200 text-xs font-bold">
          <button
            type="button"
            onClick={() => handleTabSwitch("admin")}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 rounded-xl transition-all",
              loginType === "admin"
                ? "bg-[#181c24] text-white shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            )}
          >
            <ShieldCheck className="w-4 h-4 text-amber-400" />
            <span>Business Login</span>
          </button>

          <button
            type="button"
            onClick={() => handleTabSwitch("customer")}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 rounded-xl transition-all",
              loginType === "customer"
                ? "bg-[#d97706] text-white shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            )}
          >
            <User className="w-4 h-4" />
            <span>Customer Login</span>
          </button>
        </div>

        {/* Tab Description */}
        <div className="text-xs text-stone-500 leading-relaxed bg-stone-50 p-3 rounded-xl border border-stone-100">
          {loginType === "admin" ? (
            <div className="space-y-1">
              <span className="font-bold text-stone-800">Business Command Center:</span>
              <p>
                Access daily register, WhatsApp poll voting, customer billing, and account settings.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <span className="font-bold text-stone-800">Customer Transparency Portal:</span>
              <p>
                Log in with your registered mobile number to check daily lunch/dinner delivery status, calendar, and download bills.
              </p>
            </div>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleLogin} className="space-y-4 text-xs sm:text-sm">
          {/* Phone Number / User ID */}
          <div>
            <label className="block font-bold text-stone-700 mb-1.5 text-xs">
              {loginType === "admin" ? "Business Login ID (Mobile)" : "Registered Mobile Number"} *
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                type="tel"
                required
                placeholder={loginType === "admin" ? "7875732006" : "e.g. 9823011223"}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block font-bold text-stone-700 text-xs">Password *</label>
              {loginType === "customer" && (
                <span className="text-[11px] text-stone-400">
                  (Default: your 10-digit phone)
                </span>
              )}
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-stone-400">
                <Lock className="w-4 h-4" />
              </div>
              <input
                type={showPassword ? "text" : "password"}
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-stone-400 hover:text-stone-600"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className={cn(
              "w-full py-3 px-4 rounded-xl text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md mt-2 disabled:opacity-50",
              loginType === "admin"
                ? "bg-[#181c24] hover:bg-black shadow-stone-900/20"
                : "bg-[#d97706] hover:bg-[#b45309] shadow-amber-600/30"
            )}
          >
            <span>{loading ? "Signing in..." : loginType === "admin" ? "Enter Admin Command Center" : "View My Meal Portal"}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Quick Demo Assist */}
        <div className="pt-2 border-t border-stone-100 text-center">
          <p className="text-[11px] text-stone-400 leading-relaxed">
            {loginType === "admin" ? (
              <span>
                Business Credentials: Phone <strong className="text-stone-700">7875732006</strong>, Password <strong className="text-stone-700">yasht007</strong>
              </span>
            ) : (
              <span>
                Customer Credentials: Enter any registered customer mobile (e.g. <strong className="text-stone-700">9823011223</strong> / <strong className="text-stone-700">9875892210</strong>) with password <strong className="text-stone-700">rahul123</strong> or <strong className="text-stone-700">amit123</strong>.
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Return home link */}
      <div className="mt-6 text-center">
        <Link href="/" className="text-xs font-semibold text-stone-500 hover:text-amber-700">
          ← Back to Thuso Home
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-xs text-stone-400">Loading portal login...</div>}>
      <LoginPageInner />
    </Suspense>
  );
}
