"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, UserPlus, Building2, User, AlertCircle, CalendarRange } from "lucide-react";
import { CustomerType, BillingCycleType } from "@/types";
import {
  BILLING_CYCLE_OPTIONS,
  PAYMENT_TERMS_OPTIONS,
  formatOrdinal,
} from "@/lib/billingCycle";
import { cn, formatCurrency } from "@/lib/utils";

export default function NewCustomerPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    customer_type: "individual" as CustomerType,
    name: "",
    contact_person: "",
    phone: "",
    email: "",
    address: "",
    company: "",
    delivery_notes: "",
    plan_name: "Standard Meal Plan",
    meals: "both" as "lunch" | "dinner" | "both",
    schedule: "daily" as "daily" | "weekdays" | "custom",
    default_breakfast_qty: 0,
    default_lunch_qty: 1,
    default_refreshment_qty: 0,
    default_dinner_qty: 1,
    billing_cycle: "monthly" as BillingCycleType,
    billing_cycle_day: 1,
    payment_terms_days: "",
    lunch_rate: 60,
    dinner_rate: 60,
    extra_meal_rate: 70,
  });

  const isCorporate = formData.customer_type === "corporate";

  const handleCustomerTypeChange = (nextType: CustomerType) => {
    setFormData((prev) => ({
      ...prev,
      customer_type: nextType,
      plan_name:
        nextType === "corporate"
          ? prev.plan_name === "Standard Meal Plan"
            ? "Corporate Employee Meal Plan"
            : prev.plan_name
          : prev.plan_name === "Corporate Employee Meal Plan"
          ? "Standard Meal Plan"
          : prev.plan_name,
      schedule: nextType === "corporate" ? "weekdays" : "daily",
      default_breakfast_qty: nextType === "corporate" ? prev.default_breakfast_qty : 0,
      default_lunch_qty: nextType === "corporate" ? Math.max(10, prev.default_lunch_qty > 1 ? prev.default_lunch_qty : 10) : 1,
      default_refreshment_qty: nextType === "corporate" ? prev.default_refreshment_qty : 0,
      default_dinner_qty: nextType === "corporate" ? Math.max(10, prev.default_dinner_qty > 1 ? prev.default_dinner_qty : 10) : 1,
    }));
  };

  const dailyLunchCost =
    formData.meals === "lunch" || formData.meals === "both"
      ? (isCorporate ? Math.max(0, formData.default_lunch_qty) : 1) * formData.lunch_rate
      : 0;
  const dailyDinnerCost =
    formData.meals === "dinner" || formData.meals === "both"
      ? (isCorporate ? Math.max(0, formData.default_dinner_qty) : 1) * formData.dinner_rate
      : 0;
  const estimatedDailyTotal = dailyLunchCost + dailyDinnerCost;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.phone.trim() || !formData.address.trim()) {
      setError(
        isCorporate
          ? "Please fill in company name, contact phone, and office delivery address."
          : "Please fill in customer name, phone, and delivery address."
      );
      return;
    }

    if (isCorporate) {
      const totalDefaultMeals =
        Math.max(0, formData.default_breakfast_qty) +
        Math.max(0, formData.default_lunch_qty) +
        Math.max(0, formData.default_refreshment_qty) +
        Math.max(0, formData.default_dinner_qty);
      if (totalDefaultMeals < 1) {
        setError("Please enter a daily count (at least 1) for Breakfast, Lunch, Refreshment, or Dinner.");
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const payload = {
        ...formData,
        default_breakfast_qty: isCorporate ? Math.max(0, Math.round(formData.default_breakfast_qty)) : 0,
        default_lunch_qty:
          isCorporate && (formData.meals === "lunch" || formData.meals === "both")
            ? Math.max(0, Math.round(formData.default_lunch_qty))
            : isCorporate
            ? 0
            : 1,
        default_refreshment_qty: isCorporate ? Math.max(0, Math.round(formData.default_refreshment_qty)) : 0,
        default_dinner_qty:
          isCorporate && (formData.meals === "dinner" || formData.meals === "both")
            ? Math.max(0, Math.round(formData.default_dinner_qty))
            : isCorporate
            ? 0
            : 1,
        billing_cycle: isCorporate ? formData.billing_cycle : undefined,
        billing_cycle_day:
          isCorporate && formData.billing_cycle === "custom_day"
            ? Math.min(28, Math.max(1, Math.round(formData.billing_cycle_day || 1)))
            : undefined,
        payment_terms_days:
          isCorporate && formData.payment_terms_days
            ? parseInt(formData.payment_terms_days, 10)
            : undefined,
      };

      const res = await fetch("/api/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const result = await res.json();
        router.push(
          isCorporate
            ? `/admin/customers/${result.customer.id}?tab=menu`
            : `/admin/customers/${result.customer.id}`
        );
      } else {
        const err = await res.json();
        setError(err.error || "Failed to create customer");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Back button & Title */}
      <div>
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-thuso-600 transition-colors mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Customer Roster</span>
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          {isCorporate ? "Add Corporate Company" : "Add New Customer"}
        </h1>
        <p className="text-xs text-stone-500 mt-0.5">
          {isCorporate
            ? "Register a corporate company ordering bulk lunch or dinner tiffins for employees."
            : "Register subscriber details, assign meal plans, and setup delivery addresses."}
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Customer Type Switcher */}
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 sm:p-6 card-elevated space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
            Customer Type
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleCustomerTypeChange("individual")}
              className={cn(
                "text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3",
                !isCorporate
                  ? "border-thuso-600 bg-thuso-50/50 shadow-sm"
                  : "border-stone-200 bg-white hover:border-stone-300"
              )}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                  !isCorporate ? "bg-thuso-600 text-white" : "bg-stone-100 text-stone-500"
                )}
              >
                <User className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-stone-900">Individual Customer</div>
                <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                  Personal home or office subscriber ordering 1 tiffin per meal.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleCustomerTypeChange("corporate")}
              className={cn(
                "text-left p-4 rounded-2xl border-2 transition-all flex items-start gap-3",
                isCorporate
                  ? "border-indigo-600 bg-indigo-50/60 shadow-sm"
                  : "border-stone-200 bg-white hover:border-stone-300"
              )}
            >
              <div
                className={cn(
                  "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                  isCorporate ? "bg-indigo-600 text-white" : "bg-stone-100 text-stone-500"
                )}
              >
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-stone-900">Corporate Company</div>
                <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                  Company ordering bulk lunch or dinner meals daily for employees.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Section 1: Customer / Company Info */}
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 sm:p-6 card-elevated space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
            {isCorporate
              ? "1. Company & Contact Information"
              : "1. Personal & Contact Information"}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {isCorporate ? "Company Name *" : "Full Name *"}
              </label>
              <input
                type="text"
                required
                placeholder={isCorporate ? "e.g. Infosys Pune Pvt Ltd" : "e.g. Ramesh Sharma"}
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            {isCorporate && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  HR / Admin Contact Person (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Priya Kulkarni"
                  value={formData.contact_person}
                  onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {isCorporate ? "Contact Phone Number *" : "Phone Number *"}
              </label>
              <input
                type="tel"
                inputMode="tel"
                required
                placeholder="e.g. +91 98230 11223"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200/80 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {isCorporate ? "Official / Billing Email (Optional)" : "Email Address (Optional)"}
              </label>
              <input
                type="email"
                placeholder={isCorporate ? "e.g. hr@company.com" : "e.g. customer@example.com"}
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>

            <div className={isCorporate ? "sm:col-span-2" : ""}>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                {isCorporate
                  ? "Office Branch / Department / Tech Park (Optional)"
                  : "Company / Workplace (Optional)"}
              </label>
              <input
                type="text"
                placeholder={
                  isCorporate
                    ? "e.g. EON Free Zone Kharadi — Wing B"
                    : "e.g. Infosys / WeWork"
                }
                value={formData.company}
                onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              {isCorporate ? "Office / Delivery Address *" : "Complete Delivery Address *"}
            </label>
            <textarea
              required
              rows={2}
              placeholder={
                isCorporate
                  ? "Building, Floor, Cafeteria / Reception Desk, Tech Park, Area, City & Pincode"
                  : "Flat/House number, Apartment, Landmark, Area, City & Pincode"
              }
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Delivery Instructions / Dietary Notes (Optional)
            </label>
            <input
              type="text"
              placeholder={
                isCorporate
                  ? "e.g. Deliver to 3rd floor pantry by 12:45 PM, label Jain boxes separately"
                  : "e.g. Mild spice, leave with security, ring bell twice, Jain food"
              }
              value={formData.delivery_notes}
              onChange={(e) => setFormData({ ...formData, delivery_notes: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
            />
          </div>
        </div>

        {/* Section 2: Subscription & Meal Plan */}
        <div className="bg-white border border-stone-200/80 rounded-2xl p-5 sm:p-6 card-elevated space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
              {isCorporate
                ? "2. Corporate Employee Meal Plan & Daily Menu"
                : "2. Meal Subscription & Rates"}
            </h2>
            {isCorporate && (
              <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase tracking-wider">
                Custom Menu Rates
              </span>
            )}
          </div>

          <div className={cn("grid grid-cols-1 gap-4", isCorporate ? "sm:grid-cols-2" : "sm:grid-cols-3")}>
            {!isCorporate && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Meals Included
                </label>
                <select
                  value={formData.meals}
                  onChange={(e: any) => setFormData({ ...formData, meals: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600 cursor-pointer bg-white"
                >
                  <option value="both">Both Lunch & Dinner</option>
                  <option value="lunch">Lunch Only</option>
                  <option value="dinner">Dinner Only</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Delivery Schedule
              </label>
              <select
                value={formData.schedule}
                onChange={(e: any) => setFormData({ ...formData, schedule: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600 cursor-pointer bg-white"
              >
                <option value="daily">Daily (7 Days a Week)</option>
                <option value="weekdays">Weekdays Only (Mon-Fri)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Plan Name
              </label>
              <input
                type="text"
                value={formData.plan_name}
                onChange={(e) => setFormData({ ...formData, plan_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
              />
            </div>
          </div>

          {isCorporate && (
            <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-200/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-indigo-950">
                    Default Daily Employee Meal Count
                  </h3>
                  <p className="text-[11px] text-indigo-700/80">
                    Pre-filled in the Daily Register each day. You can still adjust any day&apos;s exact count before saving.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-indigo-900 mb-1">
                    Default Breakfast
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.default_breakfast_qty}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        default_breakfast_qty: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-sm font-bold text-stone-900 focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-indigo-900 mb-1">
                    Default Lunch
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.default_lunch_qty}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        default_lunch_qty: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-sm font-bold text-stone-900 focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-indigo-900 mb-1">
                    Default Refreshment
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.default_refreshment_qty}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        default_refreshment_qty: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-sm font-bold text-stone-900 focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-indigo-900 mb-1">
                    Default Dinner
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.default_dinner_qty}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        default_dinner_qty: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-sm font-bold text-stone-900 focus:outline-none focus:border-indigo-600"
                  />
                </div>
              </div>
            </div>
          )}

          {isCorporate && (
            <div className="p-4 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-3">
              <div className="flex items-start gap-2.5">
                <CalendarRange className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-stone-900">
                    Billing Cycle Configuration
                  </h3>
                  <p className="text-[11px] text-stone-600">
                    Automatically pre-fills the billing period and invoice due date when generating bills for this company.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Billing Cycle
                  </label>
                  <select
                    value={formData.billing_cycle}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        billing_cycle: e.target.value as BillingCycleType,
                        billing_cycle_day:
                          e.target.value === "custom_day" && formData.billing_cycle_day <= 1
                            ? 26
                            : formData.billing_cycle_day,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs sm:text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600 cursor-pointer"
                  >
                    {BILLING_CYCLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                {formData.billing_cycle === "custom_day" ? (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Cycle Start Day (1–28)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={28}
                        value={formData.billing_cycle_day}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            billing_cycle_day: Math.min(
                              28,
                              Math.max(1, parseInt(e.target.value, 10) || 1)
                            ),
                          })
                        }
                        className="w-20 px-3 py-2 rounded-xl border border-amber-200 bg-white text-center text-sm font-bold text-stone-900 tabular-nums focus:outline-none focus:border-amber-600"
                      />
                      <div className="flex flex-wrap items-center gap-1">
                        {[1, 5, 15, 20, 26].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() =>
                              setFormData({ ...formData, billing_cycle_day: preset })
                            }
                            className={cn(
                              "px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors tabular-nums",
                              formData.billing_cycle_day === preset
                                ? "bg-amber-600 text-white"
                                : "bg-white text-stone-600 hover:bg-amber-100 border border-amber-200/70"
                            )}
                          >
                            {formatOrdinal(preset)}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Payment Due Terms
                    </label>
                    <select
                      value={formData.payment_terms_days}
                      onChange={(e) =>
                        setFormData({ ...formData, payment_terms_days: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs sm:text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600 cursor-pointer"
                    >
                      {PAYMENT_TERMS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {formData.billing_cycle === "custom_day" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div className="text-[11px] text-amber-900 bg-white/80 border border-amber-200/80 rounded-lg px-3 py-2">
                    {formData.billing_cycle_day <= 1
                      ? "Starts on the 1st and ends on the last day of each month."
                      : `Bills from ${formatOrdinal(formData.billing_cycle_day)} of previous month to ${formatOrdinal(formData.billing_cycle_day - 1)} of the billing month.`}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Payment Due Terms
                    </label>
                    <select
                      value={formData.payment_terms_days}
                      onChange={(e) =>
                        setFormData({ ...formData, payment_terms_days: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white text-xs sm:text-sm font-semibold text-stone-900 focus:outline-none focus:border-amber-600 cursor-pointer"
                    >
                      {PAYMENT_TERMS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          )}

          {isCorporate ? (
            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" />
              </div>
              <div className="space-y-1 text-xs">
                <div className="font-bold text-indigo-950">
                  Menu &amp; Rates are managed in this company&apos;s Company Menu
                </div>
                <p className="text-indigo-800/80 leading-relaxed">
                  Fixed per-meal rates are not used for corporate companies. After saving, you&apos;ll be taken straight to the <strong>Company Menu</strong> tab where you can <strong>Import from Universal Menu</strong> (Breakfast, Lunch, Dinner &amp; Refreshment) and set custom negotiated rates for this company. Each day in the Daily Register you can choose that day&apos;s menu item.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Lunch Rate (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.lunch_rate}
                  onChange={(e) => setFormData({ ...formData, lunch_rate: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Dinner Rate (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.dinner_rate}
                  onChange={(e) => setFormData({ ...formData, dinner_rate: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Extra Meal Rate (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.extra_meal_rate}
                  onChange={(e) => setFormData({ ...formData, extra_meal_rate: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
                />
              </div>
            </div>
          )}
        </div>

        {/* Submit */}
        <div className="flex items-center justify-end gap-3">
          <Link
            href="/admin/customers"
            className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-xs sm:text-sm font-semibold hover:bg-stone-50 transition-colors"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-thuso-600/30 transition-all disabled:opacity-50"
          >
            {isCorporate ? <Building2 className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            <span>
              {loading
                ? "Registering..."
                : isCorporate
                ? "Save Corporate Company & Activate Plan"
                : "Save Customer & Activate Plan"}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
