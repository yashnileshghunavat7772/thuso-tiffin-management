"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
  User,
  Phone,
  Mail,
  MapPin,
  Lock,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { Customer, Subscription } from "@/types";
import { formatDate, formatCurrency, cn } from "@/lib/utils";
import { useResolvedCustomerId } from "@/lib/useResolvedCustomerId";
import { CardsListSkeleton } from "@/components/ui/Skeleton";

export default function CustomerProfileViewPage() {
  const { customerId, resolving } = useResolvedCustomerId();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  // Change Password state
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [savingPass, setSavingPass] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);
  const [passSuccess, setPassSuccess] = useState<string | null>(null);

  const fetchProfile = () => {
    if (!customerId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    fetch(`/api/customers/${customerId}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        setCustomer(data?.customer || null);
        setSubscription(data?.subscription || null);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!resolving && customerId) {
      fetchProfile();
    } else if (!resolving) {
      setLoading(false);
    }
  }, [customerId, resolving]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(null);

    if (newPassword.length < 4) {
      setPassError("New password must be at least 4 characters long");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPassError("New password and confirm password do not match");
      return;
    }

    setSavingPass(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          oldPassword,
          newPassword,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setPassError(data.error || "Failed to update password");
      } else {
        setPassSuccess("Your password has been changed successfully!");
        setOldPassword("");
        setNewPassword("");
        setConfirmPassword("");
        fetchProfile();
      }
    } catch (err: any) {
      setPassError(err.message || "An error occurred");
    } finally {
      setSavingPass(false);
    }
  };

  if (loading || resolving) {
    return (
      <div className="max-w-4xl mx-auto">
        <CardsListSkeleton count={3} />
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="max-w-md mx-auto bg-white border border-stone-200 rounded-2xl p-8 text-center space-y-2">
        <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
        <h2 className="text-base font-bold text-stone-900">Profile Not Found</h2>
        <p className="text-xs text-stone-500">
          Please sign in with your registered mobile number to view your subscriber profile.
        </p>
      </div>
    );
  }

  const custStatus = (customer.status || "active").toLowerCase();

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Account &amp; Profile</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Your registered delivery details, active subscription plan, and login credentials.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Subscriber Details Card */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-stone-600 flex items-center gap-1.5">
              <User className="w-4 h-4 text-amber-500" />
              <span>Subscriber Profile</span>
            </h2>
            <span
              className={cn(
                "text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full border",
                custStatus === "active"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : custStatus === "paused"
                    ? "bg-amber-50 text-amber-800 border-amber-200"
                    : "bg-stone-100 text-stone-600 border-stone-200"
              )}
            >
              {custStatus} subscriber
            </span>
          </div>

          <div className="space-y-3 text-xs text-stone-700">
            <div className="flex justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Customer Code</span>
              <span className="font-bold text-stone-900 font-mono">{customer?.customer_number}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Full Name</span>
              <span className="font-bold text-stone-900">{customer?.name}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Login User ID (Phone)</span>
              <span className="font-bold text-amber-800 font-mono">{customer?.phone}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Email</span>
              <span className="font-semibold">{customer?.email || "—"}</span>
            </div>
            <div className="py-1.5">
              <span className="text-stone-400 font-medium block mb-1">Delivery Address</span>
              <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-100 font-medium leading-relaxed">
                {customer?.address}
              </div>
            </div>
            {customer?.delivery_notes && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/70 text-amber-900 text-[11px]">
                <div className="font-bold uppercase tracking-wider mb-0.5">Special Dietary Notes:</div>
                <div>{customer.delivery_notes}</div>
              </div>
            )}
          </div>
        </div>

        {/* Meal Plan Card */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-2xs space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-600 flex items-center gap-1.5 border-b border-stone-100 pb-3">
            <ShieldCheck className="w-4 h-4 text-amber-500" />
            <span>Active Tiffin Plan</span>
          </h2>

          {subscription ? (
            <div className="space-y-3 text-xs text-stone-700">
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Plan Name</span>
                <span className="font-bold text-stone-900">{subscription.plan_name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Meals Offered</span>
                <span className="font-bold text-amber-700 uppercase">{subscription.meals}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Schedule</span>
                <span className="font-semibold capitalize">{subscription.schedule}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Lunch Unit Rate</span>
                <span className="font-bold text-stone-900">{formatCurrency(subscription.lunch_rate)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Dinner Unit Rate</span>
                <span className="font-bold text-stone-900">{formatCurrency(subscription.dinner_rate)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Extra Add-on Tiffin</span>
                <span className="font-bold text-stone-900">{formatCurrency(subscription.extra_meal_rate)}</span>
              </div>

              <div className="p-3 bg-stone-50 rounded-xl text-stone-500 text-[11px] leading-relaxed">
                Need to pause meals or update your address? Contact Thuso Kitchen on <strong>7875732006</strong> or WhatsApp.
              </div>
            </div>
          ) : (
            <p className="text-xs text-stone-400">No active subscription plan</p>
          )}
        </div>
      </div>

      {/* Security & Change Password Card */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between border-b border-stone-100 pb-3">
          <div className="space-y-0.5">
            <h2 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-amber-600" />
              <span>Change Portal Password</span>
            </h2>
            <p className="text-xs text-stone-500">
              Update your password to keep your personal tiffin account secure.
            </p>
          </div>
        </div>

        {passSuccess && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{passSuccess}</span>
          </div>
        )}

        {passError && (
          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{passError}</span>
          </div>
        )}

        <form onSubmit={handleChangePassword} className="space-y-4 max-w-lg text-xs">
          <div>
            <label className="block font-bold text-stone-700 mb-1">Current Password *</label>
            <input
              type={showPass ? "text" : "password"}
              required
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              placeholder="Enter current password (or your phone if default)"
              className="w-full px-3 py-2 rounded-xl border border-stone-200 font-medium focus:outline-none focus:border-amber-500 bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-stone-700 mb-1">New Password *</label>
              <input
                type={showPass ? "text" : "password"}
                required
                minLength={4}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 4 characters"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-medium focus:outline-none focus:border-amber-500 bg-white"
              />
            </div>

            <div>
              <label className="block font-bold text-stone-700 mb-1">Confirm New Password *</label>
              <input
                type={showPass ? "text" : "password"}
                required
                minLength={4}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-medium focus:outline-none focus:border-amber-500 bg-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setShowPass(!showPass)}
              className="text-stone-500 hover:text-stone-800 text-[11px] font-semibold flex items-center gap-1.5"
            >
              {showPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showPass ? "Hide Passwords" : "Show Passwords"}</span>
            </button>

            <button
              type="submit"
              disabled={savingPass}
              className="px-5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-sm transition-all disabled:opacity-50"
            >
              {savingPass ? "Saving..." : "Update Password"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
