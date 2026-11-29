"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Receipt,
  CreditCard,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  Clock,
  AlertCircle,
  Edit,
  ExternalLink,
} from "lucide-react";
import { Customer, Subscription } from "@/types";
import { formatDate, formatCurrency, cn } from "@/lib/utils";

export default function CustomerProfilePage() {
  const params = useParams();
  const customerId = params.id as string;

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fetchProfile = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/${customerId}`);
      if (res.ok) {
        const data = await res.json();
        setCustomer(data.customer);
        setSubscription(data.subscription);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (customerId) fetchProfile();
  }, [customerId]);

  const toggleCustomerStatus = async () => {
    if (!customer) return;
    setUpdating(true);
    const newStatus = customer.status === "active" ? "paused" : "active";

    try {
      const res = await fetch(`/api/customers/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });

      if (res.ok) {
        const updated = await res.json();
        setCustomer(updated);
        setToast(`Customer subscription marked as ${newStatus.toUpperCase()}`);
        setTimeout(() => setToast(null), 3000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-xs text-stone-400">
        Loading customer profile...
      </div>
    );
  }

  if (!customer) {
    return (
      <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center text-stone-500">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h2 className="text-base font-bold text-stone-900">Customer not found</h2>
        <Link
          href="/admin/customers"
          className="mt-4 inline-block text-xs font-semibold text-thuso-600 hover:underline"
        >
          ← Return to roster
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 border border-stone-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast}</span>
        </div>
      )}

      {/* Top Breadcrumb */}
      <div>
        <Link
          href="/admin/customers"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-thuso-600 transition-colors mb-2"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Customer Roster</span>
        </Link>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-stone-900">{customer.name}</h1>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-thuso-100 text-thuso-800">
                {customer.customer_number}
              </span>
              <span
                className={cn(
                  "text-xs font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border",
                  customer.status === "active"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-amber-50 text-amber-700 border-amber-200"
                )}
              >
                {customer.status}
              </span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              Member since {formatDate(customer.join_date)}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleCustomerStatus}
              disabled={updating}
              className={cn(
                "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors border shadow-2xs",
                customer.status === "active"
                  ? "border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800"
              )}
            >
              {customer.status === "active" ? (
                <>
                  <PauseCircle className="w-4 h-4" />
                  <span>Pause Delivery</span>
                </>
              ) : (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>Resume Delivery</span>
                </>
              )}
            </button>

            <Link
              href={`/customer/dashboard?customer=${customer.id}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 text-xs font-semibold transition-colors"
            >
              <span>View As Customer</span>
              <ExternalLink className="w-3.5 h-3.5 text-stone-400" />
            </Link>
          </div>
        </div>
      </div>

      {/* Profile Details Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Contact & Delivery Details */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
            Contact & Address Information
          </h2>

          <div className="space-y-3 text-xs text-stone-700">
            <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Phone</span>
              <a href={`tel:${customer.phone}`} className="font-semibold text-thuso-700">
                {customer.phone}
              </a>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Email</span>
              <span className="font-semibold">{customer.email || "Not provided"}</span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Company</span>
              <span className="font-semibold">{customer.company || "Individual / Home"}</span>
            </div>

            <div className="py-1.5 border-b border-stone-100">
              <div className="text-stone-400 font-medium mb-1">Delivery Address</div>
              <div className="font-medium text-stone-800 leading-relaxed bg-stone-50 p-2.5 rounded-xl border border-stone-100">
                {customer.address}
              </div>
            </div>

            {customer.delivery_notes && (
              <div className="p-3 bg-amber-50 border border-amber-200/80 rounded-xl text-amber-900">
                <div className="font-bold text-[11px] uppercase tracking-wider mb-0.5">
                  Dietary / Delivery Notes:
                </div>
                <div>{customer.delivery_notes}</div>
              </div>
            )}
          </div>
        </div>

        {/* Subscription Plan Card */}
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
              Active Meal Subscription
            </h2>
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              {subscription?.status.toUpperCase() || "ACTIVE"}
            </span>
          </div>

          {subscription ? (
            <div className="space-y-3 text-xs text-stone-700">
              <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Plan Name</span>
                <span className="font-bold text-stone-900">{subscription.plan_name}</span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Meals Covered</span>
                <span className="font-semibold uppercase text-thuso-700">{subscription.meals}</span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Schedule</span>
                <span className="font-semibold capitalize">{subscription.schedule}</span>
              </div>

              <div className="flex items-center justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Billing Type</span>
                <span className="font-semibold capitalize">{subscription.billing_type.replace("_", " ")}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                  <div className="text-[10px] text-stone-500 uppercase font-medium">Lunch Rate</div>
                  <div className="text-sm font-bold text-stone-900 mt-0.5">
                    {formatCurrency(subscription.lunch_rate)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                  <div className="text-[10px] text-stone-500 uppercase font-medium">Dinner Rate</div>
                  <div className="text-sm font-bold text-stone-900 mt-0.5">
                    {formatCurrency(subscription.dinner_rate)}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200">
                  <div className="text-[10px] text-stone-500 uppercase font-medium">Extra Meal</div>
                  <div className="text-sm font-bold text-stone-900 mt-0.5">
                    {formatCurrency(subscription.extra_meal_rate)}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-stone-500">No active subscription found.</p>
          )}

          <div className="pt-3 flex items-center justify-between border-t border-stone-100">
            <Link
              href="/admin/daily-register"
              className="text-xs font-semibold text-thuso-600 hover:underline flex items-center gap-1"
            >
              <span>Record delivery for this customer →</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
