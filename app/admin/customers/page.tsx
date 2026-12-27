"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Users,
  Search,
  UserPlus,
  Phone,
  Mail,
  MapPin,
  ChevronRight,
  Filter,
  CheckCircle2,
  PauseCircle,
  XCircle,
  Calendar,
  Building2,
} from "lucide-react";
import { Customer } from "@/types";
import { formatDate, cn } from "@/lib/utils";
import { CardsListSkeleton } from "@/components/ui/Skeleton";

export default function CustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(t);
  }, [search]);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/customers?status=${statusFilter}&type=${typeFilter}&q=${encodeURIComponent(debouncedSearch)}`,
        { cache: "no-store" }
      );
      if (res.ok) {
        const data = await res.json();
        setCustomers(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [statusFilter, typeFilter, debouncedSearch]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Customer Roster</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Manage subscriber details, addresses, dietary requirements, and active meal plans.
          </p>
        </div>

        <Link
          href="/admin/customers/new"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-semibold shadow-sm shadow-thuso-600/30 transition-all self-start sm:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>Add New Customer</span>
        </Link>
      </div>

      {/* Search and Filters */}
      <div className="bg-white border border-stone-200/60 rounded-2xl p-3.5 sm:p-4 card-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            inputMode="search"
            placeholder="Search by customer name, phone, code or company..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-stone-200/80 bg-stone-50/40 focus:bg-white text-xs sm:text-sm focus:outline-none focus:border-thuso-600 transition-colors"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400 hover:text-stone-700 px-1"
            >
              ×
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200 text-xs font-bold">
            {(
              [
                { id: "all", label: "All" },
                { id: "individual", label: "Individual" },
                { id: "corporate", label: "Corporate" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTypeFilter(t.id)}
                className={cn(
                  "px-3 py-1 rounded-lg transition-all",
                  typeFilter === t.id
                    ? "bg-white text-stone-900 shadow-2xs"
                    : "text-stone-500 hover:text-stone-900"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 focus:outline-none focus:border-thuso-600 cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="paused">Paused Only</option>
            <option value="inactive">Inactive</option>
          </select>

          <span className="text-[11px] font-bold px-2.5 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-stone-600 tabular-nums">
            {customers.length} shown
          </span>
        </div>
      </div>

      {/* Customers List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full">
            <CardsListSkeleton count={6} />
          </div>
        ) : customers.length === 0 ? (
          <div className="col-span-full bg-white border border-stone-200 rounded-2xl p-12 text-center text-stone-500">
            <Users className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <p className="font-semibold text-stone-800">{search || statusFilter !== "all" ? "No matching customers found" : "No customers registered yet"}</p>
            <p className="text-xs text-stone-400 mt-1">{search || statusFilter !== "all" ? "Try adjusting your search criteria" : "Get started by adding your first tiffin subscriber."}</p>
            {!search && statusFilter === "all" && (
              <Link
                href="/admin/customers/new"
                className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs font-bold shadow-sm transition-all"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add First Customer</span>
              </Link>
            )}
          </div>
        ) : (
          customers.map((c) => {
            const isCorp = c.customer_type === "corporate";
            const initials = (c.name || "?")
              .split(/\s+/)
              .slice(0, 2)
              .map((w) => w[0]?.toUpperCase() || "")
              .join("");

            return (
            <Link
              key={c.id}
              href={`/admin/customers/${c.id}`}
              className={cn(
                "bg-white border border-stone-200/80 border-t-2 rounded-2xl p-5 card-elevated hover:shadow-lg hover:-translate-y-0.5 transition-all flex flex-col justify-between group",
                isCorp
                  ? "border-t-indigo-500 hover:border-indigo-300"
                  : "border-t-amber-400/90 hover:border-thuso-400"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center font-extrabold text-xs shrink-0 border",
                        isCorp
                          ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                          : "bg-amber-50 text-amber-800 border-amber-200"
                      )}
                    >
                      {isCorp ? <Building2 className="w-4 h-4" /> : initials}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-bold text-thuso-700 bg-thuso-50 px-2 py-0.5 rounded-full border border-thuso-200/60">
                          {c.customer_number}
                        </span>
                        {isCorp && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200 uppercase">
                            Corporate
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-stone-900 mt-1.5 truncate group-hover:text-thuso-700 transition-colors">
                        {c.name}
                      </h3>
                    </div>
                  </div>

                  <span
                    className={cn(
                      "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border shrink-0",
                      c.status === "active"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : c.status === "paused"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-stone-100 text-stone-600 border-stone-200"
                    )}
                  >
                    {c.status}
                  </span>
                </div>

                {c.customer_type === "corporate" ? (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-indigo-800 font-semibold">
                    {c.contact_person && <span>HR: {c.contact_person}</span>}
                    {c.contact_person && <span className="text-indigo-300">•</span>}
                    <span>
                      {[
                        Number(c.default_breakfast_qty || 0) > 0 && `${c.default_breakfast_qty} Breakfast`,
                        Number(c.default_lunch_qty || 0) > 0 && `${c.default_lunch_qty} Lunch`,
                        Number(c.default_refreshment_qty || 0) > 0 && `${c.default_refreshment_qty} Refreshment`,
                        Number(c.default_dinner_qty || 0) > 0 && `${c.default_dinner_qty} Dinner`,
                      ]
                        .filter(Boolean)
                        .join(" / ") || "Counts set in profile"}
                    </span>
                  </div>
                ) : c.company ? (
                  <div className="text-xs text-stone-500 font-medium mt-1">
                    🏢 {c.company}
                  </div>
                ) : null}

                <div className="mt-3 space-y-1.5 text-xs text-stone-600">
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-stone-400" />
                    <span>{c.phone}</span>
                  </div>
                  {c.email && (
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-stone-400" />
                      <span className="truncate">{c.email}</span>
                    </div>
                  )}
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-stone-400 flex-shrink-0 mt-0.5" />
                    <span className="truncate">{c.address}</span>
                  </div>
                </div>

                {c.delivery_notes && (
                  <div className="mt-3 p-2 bg-amber-50/70 border border-amber-200/60 rounded-xl text-[11px] text-amber-900 line-clamp-2">
                    📌 {c.delivery_notes}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
                <span>Joined {formatDate(c.join_date)}</span>
                <span className="font-semibold text-thuso-600 group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                  Profile <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
