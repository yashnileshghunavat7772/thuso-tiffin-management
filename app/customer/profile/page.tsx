"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { User, Phone, Mail, MapPin, Repeat, ShieldCheck, CheckCircle2 } from "lucide-react";
import { Customer, Subscription } from "@/types";
import { formatDate, formatCurrency } from "@/lib/utils";

export default function CustomerProfileViewPage() {
  const searchParams = useSearchParams();
  const customerId = searchParams.get("customer") || "cust-001";

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/customers/${customerId}`)
      .then((res) => res.json())
      .then((data) => {
        setCustomer(data.customer);
        setSubscription(data.subscription);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [customerId]);

  if (loading) {
    return <div className="py-20 text-center text-xs text-stone-400">Loading your profile...</div>;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Account & Profile</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Your registered delivery details and active subscription plan.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-2xs space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Subscriber Details
          </h2>

          <div className="space-y-3 text-xs text-stone-700">
            <div className="flex justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Customer ID</span>
              <span className="font-bold text-stone-900">{customer?.customer_number}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Full Name</span>
              <span className="font-bold text-stone-900">{customer?.name}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-stone-100">
              <span className="text-stone-400 font-medium">Contact Phone</span>
              <span className="font-semibold text-thuso-700">{customer?.phone}</span>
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

        <div className="bg-white border border-stone-200/90 rounded-2xl p-6 shadow-2xs space-y-4">
          <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">
            Your Meal Plan
          </h2>

          {subscription ? (
            <div className="space-y-3 text-xs text-stone-700">
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Plan</span>
                <span className="font-bold text-stone-900">{subscription.plan_name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Meals</span>
                <span className="font-bold text-thuso-700 uppercase">{subscription.meals}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Schedule</span>
                <span className="font-semibold capitalize">{subscription.schedule}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Lunch Rate</span>
                <span className="font-bold text-stone-900">{formatCurrency(subscription.lunch_rate)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Dinner Rate</span>
                <span className="font-bold text-stone-900">{formatCurrency(subscription.dinner_rate)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-stone-100">
                <span className="text-stone-400 font-medium">Extra Tiffin</span>
                <span className="font-bold text-stone-900">{formatCurrency(subscription.extra_meal_rate)}</span>
              </div>

              <div className="p-3 bg-stone-50 rounded-xl text-stone-500 text-[11px] leading-relaxed">
                Need to pause meals or update your address? Contact Thuso Support on <strong>+91 98765 43210</strong> or WhatsApp.
              </div>
            </div>
          ) : (
            <p className="text-xs text-stone-400">No active subscription plan</p>
          )}
        </div>
      </div>
    </div>
  );
}
