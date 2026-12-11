import Link from "next/link";
import { getCustomers, getSubscriptions, getBusinessSettings } from "@/lib/data/store";
import { formatCurrency, cn } from "@/lib/utils";
import { Subscription } from "@/types";

export const dynamic = "force-dynamic";

function formatMealsLabel(meals?: string): string {
  if (meals === "lunch") return "Lunch Only";
  if (meals === "dinner") return "Dinner Only";
  return "Both (Lunch & Dinner)";
}

function formatScheduleLabel(schedule?: string): string {
  if (schedule === "weekdays") return "Weekdays (Mon-Fri)";
  if (schedule === "daily") return "Daily (7 days)";
  return schedule ? schedule : "Daily (7 days)";
}

export default async function SubscriptionsPage() {
  const [allCustomers, subscriptions, settings] = await Promise.all([
    getCustomers(),
    getSubscriptions(),
    getBusinessSettings(),
  ]);
  const customers = allCustomers.filter(
    (c) => c.company !== "Catering Client" && !c.customer_number?.startsWith("CAT-")
  );

  // Match exact resolution logic of getSubscriptionByCustomerId: prefer active, else latest
  const subByCustomer = new Map<string, Subscription>();
  for (const sub of subscriptions) {
    const existing = subByCustomer.get(sub.customer_id);
    if (!existing || (existing.status !== "active" && sub.status === "active")) {
      subByCustomer.set(sub.customer_id, sub);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Subscription Plans</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Active meal plans, delivery frequency (daily vs weekdays), and customized tiffin pricing.
          </p>
        </div>
      </div>

      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Plan Name</th>
                <th className="py-3 px-4">Meals Covered</th>
                <th className="py-3 px-4">Schedule</th>
                <th className="py-3 px-4">Lunch Rate</th>
                <th className="py-3 px-4">Dinner Rate</th>
                <th className="py-3 px-4">Extra Meal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {customers.map((c) => {
                const sub = subByCustomer.get(c.id);
                const lunchRate = sub ? Number(sub.lunch_rate) : settings.default_lunch_rate;
                const dinnerRate = sub ? Number(sub.dinner_rate) : settings.default_dinner_rate;
                const extraRate = sub ? Number(sub.extra_meal_rate) : settings.default_extra_rate;
                const planStatus = sub?.status || c.status;

                return (
                  <tr key={c.id} className="hover:bg-stone-50/60">
                    <td className="py-3.5 px-4 font-bold text-stone-900">
                      <Link href={`/admin/customers/${c.id}`} className="hover:text-thuso-600">
                        {c.name}
                      </Link>
                      <div className="text-[11px] text-stone-400 font-normal">{c.customer_number}</div>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-stone-800">
                      {sub?.plan_name || "Standard Meal Plan"}
                      {sub?.billing_type === "fixed_monthly" && (
                        <div className="text-[10px] text-amber-700 font-semibold">
                          Fixed Monthly ({formatCurrency(sub.monthly_rate)}/mo)
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-4 uppercase font-semibold text-thuso-700">
                      {formatMealsLabel(sub?.meals)}
                    </td>
                    <td className="py-3.5 px-4 capitalize">
                      {formatScheduleLabel(sub?.schedule)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-stone-900">
                      {formatCurrency(lunchRate)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-stone-900">
                      {formatCurrency(dinnerRate)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-stone-700">
                      {formatCurrency(extraRate)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={cn(
                          "text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase",
                          planStatus === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : planStatus === "paused"
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-stone-100 text-stone-600 border-stone-200"
                        )}
                      >
                        {planStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <Link
                        href={`/admin/customers/${c.id}`}
                        className="font-semibold text-thuso-600 hover:underline"
                      >
                        Manage Plan
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
