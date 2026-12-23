import { cookies } from "next/headers";
import { getCustomers, getSubscriptions, getBusinessSettings } from "@/lib/data/store";
import { Subscription, DEFAULT_PROVIDER_ID } from "@/types";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";
import SubscriptionsTableClient, {
  SubscriptionRowItem,
} from "@/components/SubscriptionsTableClient";

export const dynamic = "force-dynamic";

export default async function SubscriptionsPage() {
  const token = cookies().get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);
  const providerId = session?.providerId || DEFAULT_PROVIDER_ID;

  const [allCustomers, subscriptions, settings] = await Promise.all([
    getCustomers({ status: "all" }, providerId),
    getSubscriptions(providerId),
    getBusinessSettings(providerId),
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

  const rows: SubscriptionRowItem[] = customers.map((c) => {
    const sub = subByCustomer.get(c.id);
    return {
      customerId: c.id,
      customerNumber: c.customer_number,
      customerName: c.name,
      customerType: c.customer_type || "individual",
      defaultLunchQty: c.default_lunch_qty ?? 1,
      defaultDinnerQty: c.default_dinner_qty ?? 1,
      phone: c.phone,
      planName: sub?.plan_name || "Standard Meal Plan",
      billingType: sub?.billing_type,
      monthlyRate: Number(sub?.monthly_rate ?? 0),
      meals: sub?.meals || "both",
      schedule: sub?.schedule || "daily",
      lunchRate: sub ? Number(sub.lunch_rate) : settings.default_lunch_rate,
      dinnerRate: sub ? Number(sub.dinner_rate) : settings.default_dinner_rate,
      extraRate: sub ? Number(sub.extra_meal_rate) : settings.default_extra_rate,
      planStatus: sub?.status || c.status,
    };
  });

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

      <SubscriptionsTableClient rows={rows} />
    </div>
  );
}
