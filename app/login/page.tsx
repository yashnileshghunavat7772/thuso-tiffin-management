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
  Building2,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";

function LoginPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectUrl = searchParams.get("redirect") || "";
  const typeParam = searchParams.get("type");
  const modeParam = searchParams.get("mode");

  const [loginType, setLoginType] = useState<"admin" | "customer">(
    typeParam === "admin" || modeParam === "register" || redirectUrl.startsWith("/admin")
      ? "admin"
      : "customer"
  );
  const [adminMode, setAdminMode] = useState<"login" | "register">(
    modeParam === "register" ? "register" : "login"
  );
  const [phone, setPhone] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedProvider, setSubmittedProvider] = useState<{
    business_name: string;
    phone: string;
    message: string;
  } | null>(null);

  // Provider Self-Registration fields
  const [regForm, setRegForm] = useState({
    business_name: "",
    owner_name: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    password: "",
  });

  const handleTabSwitch = (type: "admin" | "customer") => {
    setLoginType(type);
    setAdminMode("login");
    setError(null);
    setSubmittedProvider(null);
    setPhone("");
    setPassword("");
  };

  const handleRegisterProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/register-provider", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(regForm),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not create your provider account.");
        setLoading(false);
        return;
      }

      setSubmittedProvider({
        business_name: data.provider?.business_name || regForm.business_name,
        phone: data.provider?.phone || regForm.phone,
        message:
          data.message ||
          "Your registration has been submitted! Please wait for Thuso Super Admin approval before signing in.",
      });
      setRegForm({
        business_name: "",
        owner_name: "",
        phone: "",
        email: "",
        city: "",
        address: "",
        password: "",
      });
      setLoading(false);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred. Please try again.");
      setLoading(false);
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
            adminMode === "register" ? (
              <div className="space-y-1">
                <span className="font-bold text-stone-800">Register Your Tiffin Business:</span>
                <p>
                  Create your own private workspace on Thuso to add your customers, track daily meals, and generate branded invoices.
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <span className="font-bold text-stone-800">Business Command Center:</span>
                <p>
                  Sign in to your isolated provider section to manage customers, daily register, billing, and invoices.
                </p>
              </div>
            )
          ) : (
            <div className="space-y-1">
              <span className="font-bold text-stone-800">Customer Transparency Portal:</span>
              <p>
                Log in with your registered mobile number to check daily lunch/dinner delivery status, calendar, and download bills.
              </p>
            </div>
          )}
        </div>

        {/* Mode toggle inside Business Login */}
        {loginType === "admin" && (
          <div className="flex items-center justify-center gap-2 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setAdminMode("login");
                setError(null);
                setSubmittedProvider(null);
              }}
              className={cn(
                "px-3 py-1.5 rounded-lg border transition-all",
                adminMode === "login"
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-600 border-stone-200 hover:bg-stone-50"
              )}
            >
              Existing Provider Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAdminMode("register");
                setError(null);
              }}
              className={cn(
                "px-3 py-1.5 rounded-lg border transition-all inline-flex items-center gap-1.5",
                adminMode === "register"
                  ? "bg-amber-600 text-white border-amber-600"
                  : "bg-white text-amber-700 border-amber-200 hover:bg-amber-50"
              )}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>New Provider Signup</span>
            </button>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2.5 animate-in fade-in">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Form: Submitted confirmation OR Provider Registration OR Standard Login */}
        {loginType === "admin" && adminMode === "register" && submittedProvider ? (
          <div className="p-5 rounded-2xl bg-amber-50 border border-amber-200 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-extrabold text-stone-900">
                Request Sent for Approval
              </h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                {submittedProvider.message}
              </p>
            </div>
            <div className="bg-white border border-amber-200/80 rounded-xl p-3 text-xs text-stone-700 space-y-1 text-left">
              <div>
                <span className="text-stone-400 font-medium">Business: </span>
                <strong>{submittedProvider.business_name}</strong>
              </div>
              <div>
                <span className="text-stone-400 font-medium">Login Mobile: </span>
                <strong className="font-mono">{submittedProvider.phone}</strong>
              </div>
              <div>
                <span className="text-stone-400 font-medium">Status: </span>
                <span className="font-bold text-amber-700">Pending Super Admin Approval</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSubmittedProvider(null);
                setAdminMode("login");
                setPhone(submittedProvider.phone);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#181c24] hover:bg-black text-white font-bold text-xs transition-all"
            >
              Back to Business Sign In
            </button>
          </div>
        ) : loginType === "admin" && adminMode === "register" ? (
          <form onSubmit={handleRegisterProvider} className="space-y-3 text-xs sm:text-sm">
            <div>
              <label className="block font-bold text-stone-700 mb-1 text-xs">
                Tiffin Business Name *
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  placeholder="e.g. Annapurna Home Tiffins"
                  value={regForm.business_name}
                  onChange={(e) => setRegForm({ ...regForm, business_name: e.target.value })}
                  className="w-full pl-10 pr-3.5 py-2 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1 text-xs">
                  Owner Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sunita Patil"
                  value={regForm.owner_name}
                  onChange={(e) => setRegForm({ ...regForm, owner_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-700 mb-1 text-xs">
                  Mobile Number (Login ID) *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="10-digit mobile"
                  value={regForm.phone}
                  onChange={(e) => setRegForm({ ...regForm, phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1 text-xs">
                  Email (Optional)
                </label>
                <input
                  type="email"
                  placeholder="owner@business.com"
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-700 mb-1 text-xs">
                  City / Area (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Wakad, Pune"
                  value={regForm.city}
                  onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1 text-xs">
                Kitchen / Business Address (Optional)
              </label>
              <input
                type="text"
                placeholder="Shown on your customer invoices"
                value={regForm.address}
                onChange={(e) => setRegForm({ ...regForm, address: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
              />
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1 text-xs">
                Create Password *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={4}
                  placeholder="Min. 4 characters"
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  className="w-full pl-10 pr-10 py-2 rounded-xl border border-stone-200 text-stone-900 font-medium focus:outline-none focus:border-amber-500 bg-white"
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

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-md shadow-amber-600/30 mt-2 disabled:opacity-50"
            >
              <UserPlus className="w-4 h-4" />
              <span>{loading ? "Submitting Request..." : "Submit for Approval"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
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
                placeholder="Enter 10-digit mobile number"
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
        )}

        {/* Security / Help Note */}
        <div className="pt-2 border-t border-stone-100 text-center">
          <p className="text-[11px] text-stone-400 leading-relaxed">
            {loginType === "admin" ? (
              <span>
                Authorized personnel only. Enter your registered business mobile ID and password to sign in.
              </span>
            ) : (
              <span>
                Enter your registered 10-digit mobile number and password to access your personal meal portal.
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
