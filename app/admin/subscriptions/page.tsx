import Link from "next/link";
import { Repeat, Calendar, CheckCircle2, ChevronRight, User } from "lucide-react";
import { getCustomers } from "@/lib/data/store";
import { formatCurrency } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function SubscriptionsPage() {
  const customers = await getCustomers();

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
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-stone-50/60">
                  <td className="py-3.5 px-4 font-bold text-stone-900">
                    <Link href={`/admin/customers/${c.id}`} className="hover:text-thuso-600">
                      {c.name}
                    </Link>
                    <div className="text-[11px] text-stone-400 font-normal">{c.customer_number}</div>
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-stone-800">Standard Plan</td>
                  <td className="py-3.5 px-4 uppercase font-semibold text-thuso-700">Both (Lunch & Dinner)</td>
                  <td className="py-3.5 px-4 capitalize">Daily (7 days)</td>
                  <td className="py-3.5 px-4 font-bold text-stone-900">{formatCurrency(60)}</td>
                  <td className="py-3.5 px-4 font-bold text-stone-900">{formatCurrency(60)}</td>
                  <td className="py-3.5 px-4">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                      {c.status}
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
