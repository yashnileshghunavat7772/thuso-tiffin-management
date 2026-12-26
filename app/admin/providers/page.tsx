"use client";

import { useState, useEffect } from "react";
import {
  Building2,
  Plus,
  Search,
  Users,
  Utensils,
  FileText,
  IndianRupee,
  Edit3,
  PauseCircle,
  PlayCircle,
  Trash2,
  ShieldAlert,
  ShieldCheck,
  X,
  Phone,
  MapPin,
  Mail,
  Loader2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
} from "lucide-react";
import { ProviderWithStats, ProviderStatus, DEFAULT_PROVIDER_ID } from "@/types";
import { formatCurrency, formatDate, cn } from "@/lib/utils";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { CardsListSkeleton } from "@/components/ui/Skeleton";

function formatLocation(address?: string, city?: string): string {
  const cleanAddr = (address || "").trim();
  const cleanCity = (city || "").trim();
  if (!cleanAddr) return cleanCity;
  if (!cleanCity) return cleanAddr;
  if (cleanAddr.toLowerCase().includes(cleanCity.toLowerCase())) return cleanAddr;
  return `${cleanAddr}, ${cleanCity}`;
}

export default function ProvidersManagementPage() {
  const { toast, confirm } = useFeedback();
  const [providers, setProviders] = useState<ProviderWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | ProviderStatus>("all");

  // Modal state (Add / Edit provider)
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProviderWithStats | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    business_name: "",
    owner_name: "",
    phone: "",
    email: "",
    city: "",
    address: "",
    password: "",
  });

  // Reject Modal state
  const [rejectTarget, setRejectTarget] = useState<ProviderWithStats | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [actingId, setActingId] = useState<string | null>(null);

  const fetchProviders = async () => {
    setLoading(true);
    setForbidden(false);
    try {
      const res = await fetch("/api/providers", { cache: "no-store" });
      if (res.status === 403 || res.status === 401) {
        setForbidden(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setProviders(Array.isArray(data) ? data : []);
      } else {
        const err = await res.json().catch(() => ({}));
        toast(err.error || "Failed to load providers", "error");
      }
    } catch (err: any) {
      toast(err.message || "Error loading providers", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProviders();
  }, []);

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      business_name: "",
      owner_name: "",
      phone: "",
      email: "",
      city: "",
      address: "",
      password: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (p: ProviderWithStats) => {
    setEditing(p);
    setForm({
      business_name: p.business_name,
      owner_name: p.owner_name,
      phone: p.phone,
      email: p.email || "",
      city: p.city || "",
      address: p.address || "",
      password: "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/providers/${editing.id}` : "/api/providers";
      const method = editing ? "PATCH" : "POST";
      const payload = editing
        ? {
            business_name: form.business_name,
            owner_name: form.owner_name,
            phone: form.phone,
            email: form.email,
            city: form.city,
            address: form.address,
            ...(form.password.trim() ? { password: form.password.trim() } : {}),
          }
        : form;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Could not save provider", "error");
        return;
      }

      toast(
        editing
          ? `Updated ${form.business_name}`
          : `Created & activated provider ${form.business_name}`,
        "success"
      );
      setModalOpen(false);
      await fetchProviders();
    } catch (err: any) {
      toast(err.message || "Error saving provider", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateStatus = async (
    p: ProviderWithStats,
    nextStatus: ProviderStatus,
    rejection_reason?: string
  ) => {
    setActingId(p.id);
    try {
      const res = await fetch(`/api/providers/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          ...(nextStatus === "rejected" ? { rejection_reason: rejection_reason || "" } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Could not update provider status", "error");
        return;
      }
      const label =
        nextStatus === "active"
          ? `${p.business_name} approved and activated!`
          : nextStatus === "rejected"
          ? `${p.business_name} rejected.`
          : `${p.business_name} is now ${nextStatus.toUpperCase()}`;
      toast(label, "success");
      setRejectTarget(null);
      setRejectReason("");
      await fetchProviders();
    } catch (err: any) {
      toast(err.message || "Error updating status", "error");
    } finally {
      setActingId(null);
    }
  };

  const handleDelete = async (p: ProviderWithStats) => {
    const ok = await confirm({
      title: `Delete "${p.business_name}"?`,
      message: `This permanently deletes this provider account and ALL of its customers (${p.stats.totalCustomers}), daily deliveries, invoices, and payments.`,
      confirmText: "Delete Provider",
      variant: "danger",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/providers/${p.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(data.error || "Could not delete provider", "error");
        return;
      }
      toast(`Deleted provider ${p.business_name}`, "success");
      await fetchProviders();
    } catch (err: any) {
      toast(err.message || "Error deleting provider", "error");
    }
  };

  if (forbidden) {
    return (
      <div className="max-w-xl mx-auto bg-white border border-rose-200 rounded-2xl p-10 text-center space-y-3 mt-10">
        <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-bold text-stone-900">Super Admin Access Required</h1>
        <p className="text-xs text-stone-500">
          Only the primary Thuso Super Admin can view, approve, reject, or manage tiffin service providers.
        </p>
      </div>
    );
  }

  const counts = {
    all: providers.length,
    pending: providers.filter((p) => p.status === "pending").length,
    active: providers.filter((p) => p.status === "active").length,
    rejected: providers.filter((p) => p.status === "rejected").length,
    suspended: providers.filter((p) => p.status === "suspended").length,
  };

  const filtered = providers
    .filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        p.business_name.toLowerCase().includes(q) ||
        p.owner_name.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q) ||
        (p.city || "").toLowerCase().includes(q) ||
        (p.email || "").toLowerCase().includes(q)
      );
    })
    // Show pending approvals first so Super Admin immediately sees new requests
    .sort((a, b) => {
      const rank = (s: ProviderStatus) =>
        s === "pending" ? 0 : s === "active" ? 1 : s === "suspended" ? 2 : 3;
      return rank(a.status) - rank(b.status);
    });

  const totalCustomers = providers.reduce((s, p) => s + p.stats.totalCustomers, 0);
  const todayMeals = providers.reduce((s, p) => s + p.stats.todayMeals, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">
              Tiffin Service Providers
            </h1>
            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 uppercase">
              Super Admin
            </span>
          </div>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Approve or reject new provider signups, suspend accounts, and monitor isolated workspaces.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={fetchProviders}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-thuso-600/30"
          >
            <Plus className="w-4 h-4" />
            <span>Add Tiffin Provider</span>
          </button>
        </div>
      </div>

      {/* Platform KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter("pending")}
          className={cn(
            "text-left rounded-2xl p-4 card-elevated border border-t-2 transition-all hover:-translate-y-0.5",
            counts.pending > 0
              ? "bg-amber-50 border-amber-300 border-t-amber-500 ring-1 ring-amber-200"
              : "bg-white border-stone-200/80 border-t-amber-400"
          )}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>Pending Approval</span>
          </div>
          <div className="text-2xl font-black text-amber-900 mt-1">{counts.pending}</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter("active")}
          className="text-left bg-white border border-stone-200/80 border-t-2 border-t-emerald-500 rounded-2xl p-4 card-elevated hover:-translate-y-0.5 hover:border-emerald-300 transition-all"
        >
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
            Active Providers
          </div>
          <div className="text-2xl font-black text-emerald-700 mt-1">{counts.active}</div>
        </button>

        <div className="bg-white border border-stone-200/80 border-t-2 border-t-[#181C24] rounded-2xl p-4 card-elevated">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
            Total Customers
          </div>
          <div className="text-2xl font-black text-stone-900 mt-1 tabular-nums">{totalCustomers}</div>
        </div>

        <div className="bg-white border border-stone-200/80 border-t-2 border-t-sky-500 rounded-2xl p-4 card-elevated">
          <div className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
            Today&apos;s Meals (All)
          </div>
          <div className="text-2xl font-black text-amber-700 mt-1 tabular-nums">{todayMeals}</div>
        </div>
      </div>

      {/* Filter Tabs & Search */}
      <div className="bg-white border border-stone-200/80 rounded-2xl p-4 card-elevated flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "pending", label: `Pending (${counts.pending})` },
              { id: "active", label: `Active (${counts.active})` },
              { id: "rejected", label: `Rejected (${counts.rejected})` },
              { id: "suspended", label: `Suspended (${counts.suspended})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={cn(
                "px-3 py-1.5 rounded-xl border transition-all",
                statusFilter === tab.id
                  ? tab.id === "pending"
                    ? "bg-amber-500 text-stone-950 border-amber-500"
                    : "bg-stone-900 text-white border-stone-900"
                  : tab.id === "pending" && counts.pending > 0
                  ? "bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100"
                  : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search business, owner, phone, city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
          />
        </div>
      </div>

      {/* Providers List */}
      {loading ? (
        <CardsListSkeleton count={4} />
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-10 text-center text-xs text-stone-500">
          No providers match this filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((p) => {
            const isPrimary = p.id === DEFAULT_PROVIDER_ID || p.is_super_admin;
            const isPending = p.status === "pending";
            const isRejected = p.status === "rejected";
            const isSuspended = p.status === "suspended";
            const locationText = formatLocation(p.address, p.city);
            const busy = actingId === p.id;

            return (
              <div
                key={p.id}
                className={cn(
                  "bg-white rounded-2xl p-5 card-elevated space-y-4 border border-t-2 transition-all hover:-translate-y-0.5",
                  isPrimary
                    ? "border-stone-200/80 border-t-[#181C24]"
                    : isPending
                    ? "border-amber-300 border-t-amber-500 ring-1 ring-amber-200/80"
                    : isRejected
                    ? "border-rose-200/90 border-t-rose-500"
                    : "border-stone-200/80 border-t-indigo-500"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={cn(
                        "w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border",
                        isPrimary
                          ? "bg-[#181C24] text-amber-400 border-stone-800"
                          : isPending
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : isRejected
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-indigo-50 text-indigo-700 border-indigo-200"
                      )}
                    >
                      {isPrimary ? (
                        <ShieldCheck className="w-5 h-5" />
                      ) : isPending ? (
                        <Clock className="w-5 h-5" />
                      ) : (
                        <Building2 className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-base font-extrabold text-stone-900 truncate">
                          {p.business_name}
                        </h3>
                        {isPrimary && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 uppercase">
                            Primary / Owner
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">Owner: {p.owner_name}</p>
                    </div>
                  </div>

                  <span
                    className={cn(
                      "text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border whitespace-nowrap shrink-0",
                      p.status === "active"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : isPending
                        ? "bg-amber-100 text-amber-900 border-amber-300"
                        : "bg-rose-50 text-rose-700 border-rose-200"
                    )}
                  >
                    {isPending ? "Pending Approval" : p.status}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-stone-600">
                  <div className="flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-stone-400" />
                    <span className="font-mono font-semibold">{p.phone}</span>
                  </div>
                  {p.email && (
                    <div className="flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      <span className="truncate">{p.email}</span>
                    </div>
                  )}
                  {locationText && (
                    <div className="sm:col-span-2 flex items-center gap-1.5 truncate">
                      <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                      <span className="truncate">{locationText}</span>
                    </div>
                  )}
                </div>

                {isRejected && p.rejection_reason && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800">
                    <strong>Rejection Reason:</strong> {p.rejection_reason}
                  </div>
                )}

                {/* Live Provider Stats */}
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-stone-100 text-center">
                  <div className="p-2 rounded-xl bg-stone-50">
                    <div className="text-[10px] font-semibold text-stone-500 flex items-center justify-center gap-1">
                      <Users className="w-3 h-3" /> Cust.
                    </div>
                    <div className="text-sm font-black text-stone-900 mt-0.5">
                      {p.stats.activeCustomers}
                      <span className="text-[10px] text-stone-400 font-normal">/{p.stats.totalCustomers}</span>
                    </div>
                  </div>
                  <div className="p-2 rounded-xl bg-stone-50">
                    <div className="text-[10px] font-semibold text-stone-500 flex items-center justify-center gap-1">
                      <Utensils className="w-3 h-3" /> Today
                    </div>
                    <div className="text-sm font-black text-amber-700 mt-0.5">{p.stats.todayMeals}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-stone-50">
                    <div className="text-[10px] font-semibold text-stone-500 flex items-center justify-center gap-1">
                      <FileText className="w-3 h-3" /> Bills
                    </div>
                    <div className="text-sm font-black text-stone-900 mt-0.5">{p.stats.totalInvoices}</div>
                  </div>
                  <div className="p-2 rounded-xl bg-stone-50">
                    <div className="text-[10px] font-semibold text-stone-500 flex items-center justify-center gap-1">
                      <IndianRupee className="w-3 h-3" /> Rev.
                    </div>
                    <div className="text-xs font-black text-emerald-700 mt-1 truncate">
                      {formatCurrency(p.stats.totalRevenue)}
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-[11px] text-stone-400">
                    Joined {formatDate(p.created_at)}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {isPrimary ? (
                      <span className="text-[11px] font-semibold text-stone-400">
                        Protected Super Admin
                      </span>
                    ) : isPending ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleUpdateStatus(p, "active")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-2xs disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setRejectTarget(p);
                            setRejectReason("");
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-2xs disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-semibold"
                          title="Edit details"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : isRejected ? (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleUpdateStatus(p, "active")}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold"
                          title="Delete provider"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-semibold"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handleUpdateStatus(p, isSuspended ? "active" : "suspended")
                          }
                          className={cn(
                            "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold disabled:opacity-50",
                            isSuspended
                              ? "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800"
                              : "border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800"
                          )}
                        >
                          {isSuspended ? (
                            <>
                              <PlayCircle className="w-3.5 h-3.5" />
                              <span>Activate</span>
                            </>
                          ) : (
                            <>
                              <PauseCircle className="w-3.5 h-3.5" />
                              <span>Suspend</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold"
                          title="Delete provider"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          onClick={() => setRejectTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <XCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Reject &ldquo;{rejectTarget.business_name}&rdquo;?
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  This provider will not be able to sign in. You can optionally enter a reason they will see if they try to log in.
                </p>
              </div>
            </div>

            <div className="text-xs">
              <label className="block font-semibold text-stone-700 mb-1">
                Reason for Rejection (Optional)
              </label>
              <textarea
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Incomplete business details, please contact Thuso support."
                className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-rose-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="px-4 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actingId === rejectTarget.id}
                onClick={() => handleUpdateStatus(rejectTarget, "rejected", rejectReason)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
              >
                {actingId === rejectTarget.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Reject Provider</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Provider Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <h2 className="text-lg font-bold text-stone-900">
                  {editing ? "Edit Tiffin Provider" : "Add New Tiffin Provider"}
                </h2>
                <p className="text-xs text-stone-500">
                  {editing
                    ? "Update provider details or leave password blank to keep current password."
                    : "Accounts created by Super Admin are approved and active immediately."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Business Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Annapurna Tiffin Service"
                  value={form.business_name}
                  onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-thuso-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Owner Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sunita Patil"
                    value={form.owner_name}
                    onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-thuso-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Login Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="10-digit mobile"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-thuso-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="owner@business.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-thuso-600"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-stone-700 mb-1">
                    City / Area (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Kothrud, Pune"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-thuso-600"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  Kitchen / Business Address (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Printed on this provider's invoices"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-thuso-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-stone-700 mb-1">
                  {editing ? "Reset Password (Optional)" : "Password *"}
                </label>
                <input
                  type="text"
                  required={!editing}
                  minLength={4}
                  placeholder={editing ? "Leave blank to keep existing" : "Min. 4 characters"}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 focus:outline-none focus:border-thuso-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 font-semibold hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white font-bold disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editing ? "Save Changes" : "Create Provider Account"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
