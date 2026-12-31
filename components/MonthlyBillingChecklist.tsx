"use client";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  RefreshCw,
  ClipboardCheck,
  ExternalLink,
  Building2,
  Loader2,
  AlertCircle,
  Zap,
  MessageSquare,
} from "lucide-react";
import { Customer, Invoice } from "@/types";
import { formatCurrency, formatDate, getTodayDateIST, cn } from "@/lib/utils";
import { computeBillingPeriod, formatBillingCycleLabel } from "@/lib/billingCycle";
import SearchInput from "@/components/ui/SearchInput";
import { TableRowsSkeleton } from "@/components/ui/Skeleton";

type ChecklistFilter = "all" | "not_billed" | "unpaid" | "partial" | "paid";

function formatMonthTitle(monthKey: string): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const [y, m] = monthKey.split("-").map((v) => parseInt(v, 10));
  const d = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(d);
}

export default function MonthlyBillingChecklist({
  customers,
  billingMonth,
  selectedCustomerId,
  refreshKey,
  onSelectCustomerToBill,
  onQuickBillCustomer,
  onShareInvoice,
  onNotify,
}: {
  customers: Customer[];
  billingMonth: string;
  selectedCustomerId: string;
  refreshKey?: string;
  onSelectCustomerToBill: (customerId: string) => void;
  onQuickBillCustomer: (customerId: string) => void;
  onShareInvoice: (invoice: Invoice) => void;
  onNotify: (msg: string) => void;
}) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedRef = useRef<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [filter, setFilter] = useState<ChecklistFilter>("all");
  const [confirmPayRowId, setConfirmPayRowId] = useState<string | null>(null);
  const [confirmRevertRowId, setConfirmRevertRowId] = useState<string | null>(null);
  const [busyInvoiceId, setBusyInvoiceId] = useState<string | null>(null);
  const [generatingCustomerId, setGeneratingCustomerId] = useState<string | null>(null);

  const loadInvoices = useCallback(async (opts?: { silent?: boolean }) => {
    const isSilent = Boolean(opts?.silent && hasLoadedRef.current);
    if (isSilent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch("/api/invoices?status=all", { cache: "no-store" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load invoices");
      }
      const data = await res.json();
      setInvoices(Array.isArray(data) ? data : []);
      hasLoadedRef.current = true;
    } catch (err: any) {
      setError(err.message || "Could not load billing checklist");
    } finally {
      if (isSilent) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadInvoices({ silent: hasLoadedRef.current });
  }, [loadInvoices, refreshKey, billingMonth]);

  // Exclude catering-only / walk-in anchor accounts from subscriber checklist
  const subscribers = useMemo(
    () =>
      customers.filter(
        (c) =>
          c.company !== "Catering Client" &&
          c.company !== "__SYSTEM_WALKIN__" &&
          !String(c.customer_number || "").startsWith("CAT-") &&
          !String(c.customer_number || "").startsWith("WALKIN-CAT")
      ),
    [customers]
  );

  // Map non-cancelled invoices for the selected billingMonth per customer,
  // plus track each customer's latest overall bill generation date across all months
  const rows = useMemo(() => {
    const invByCustomer = new Map<string, Invoice[]>();
    const latestOverallByCustomer = new Map<string, string>();
    const getBillDateKey = (inv: Invoice) =>
      String(inv.invoice_date || inv.created_at || "").slice(0, 10);

    for (const inv of invoices) {
      if (inv.status === "cancelled") continue;
      const billDateKey = getBillDateKey(inv);
      if (billDateKey) {
        const prev = latestOverallByCustomer.get(inv.customer_id);
        if (!prev || billDateKey > prev) {
          latestOverallByCustomer.set(inv.customer_id, billDateKey);
        }
      }
      if (String(inv.billing_month || "").slice(0, 7) !== billingMonth) continue;
      const list = invByCustomer.get(inv.customer_id) || [];
      list.push(inv);
      invByCustomer.set(inv.customer_id, list);
    }

    return subscribers.map((c) => {
      const custInvs = (invByCustomer.get(c.id) || []).sort((a, b) =>
        (b.invoice_date || b.created_at || "").localeCompare(
          a.invoice_date || a.created_at || ""
        )
      );
      const isGenerated = custInvs.length > 0;
      const latestInvoice = custInvs[0] || null;
      const latestBillDate = latestInvoice ? getBillDateKey(latestInvoice) : null;
      const latestOverallBillDate = latestOverallByCustomer.get(c.id) || null;
      const totalBilled = custInvs.reduce((s, i) => s + Number(i.total_amount || 0), 0);
      const totalPaid = custInvs.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
      const totalDue = custInvs.reduce((s, i) => s + Number(i.balance_due || 0), 0);

      const isPaid =
        isGenerated &&
        custInvs.every((i) => i.status === "paid" || Number(i.balance_due || 0) <= 0);
      const isPartial =
        isGenerated &&
        !isPaid &&
        (custInvs.some((i) => i.status === "partially_paid") || totalPaid > 0);
      const isUnpaid = isGenerated && !isPaid && !isPartial;

      return {
        customer: c,
        invoices: custInvs,
        latestInvoice,
        latestBillDate,
        latestOverallBillDate,
        isGenerated,
        isPaid,
        isPartial,
        isUnpaid,
        totalBilled,
        totalPaid,
        totalDue,
      };
    });
  }, [subscribers, invoices, billingMonth]);

  const summary = useMemo(() => {
    const total = rows.length;
    const generated = rows.filter((r) => r.isGenerated).length;
    const notBilled = total - generated;
    const paid = rows.filter((r) => r.isPaid).length;
    const partial = rows.filter((r) => r.isPartial).length;
    const unpaid = rows.filter((r) => r.isUnpaid).length;
    const collectedAmt = rows.reduce((s, r) => s + r.totalPaid, 0);
    const pendingAmt = rows.reduce((s, r) => s + r.totalDue, 0);
    const genPct = total > 0 ? Math.round((generated / total) * 100) : 0;
    const paidPct = total > 0 ? Math.round((paid / total) * 100) : 0;
    return {
      total,
      generated,
      notBilled,
      paid,
      partial,
      unpaid,
      collectedAmt,
      pendingAmt,
      genPct,
      paidPct,
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "not_billed" && r.isGenerated) return false;
      if (filter === "unpaid" && !r.isUnpaid) return false;
      if (filter === "partial" && !r.isPartial) return false;
      if (filter === "paid" && !r.isPaid) return false;
      if (!q) return true;
      return (
        r.customer.name.toLowerCase().includes(q) ||
        String(r.customer.customer_number || "").toLowerCase().includes(q) ||
        String(r.customer.phone || "").toLowerCase().includes(q) ||
        String(r.latestInvoice?.invoice_number || "").toLowerCase().includes(q)
      );
    });
  }, [rows, filter, search]);

  const handleDirectGenerateMonthlyBill = async (customer: Customer) => {
    setGeneratingCustomerId(customer.id);
    setError(null);
    try {
      const isCorp = customer.customer_type === "corporate";
      const todayIso = getTodayDateIST();
      const computed = isCorp
        ? computeBillingPeriod({
            billingCycle: customer.billing_cycle || "monthly",
            billingCycleDay: customer.billing_cycle_day || 1,
            billingMonth:
              customer.billing_cycle === "weekly" ? undefined : billingMonth,
            referenceDate: todayIso,
          })
        : computeBillingPeriod({
            billingCycle: "monthly",
            billingMonth,
          });

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: customer.id,
          billingMonth: computed.billingMonth,
          periodStart: computed.periodStart,
          periodEnd: computed.periodEnd,
          invoiceDate: todayIso,
          mode: "auto",
          orderType: "Daily Tiffin",
          discount: 0,
          deliveryCharges: 0,
          gstPercent: 0,
          advancePaid: 0,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Failed to generate bill for ${customer.name}`);
      }

      if (data?.id) {
        setInvoices((prev) => [data as Invoice, ...prev.filter((i) => i.id !== data.id)]);
      }
      await loadInvoices({ silent: true });
      onNotify(
        `Generated ${data.invoice_number} for ${customer.name} (${formatCurrency(data.total_amount || 0)})!`
      );
    } catch (err: any) {
      setError(err.message || `Could not generate bill for ${customer.name}`);
    } finally {
      setGeneratingCustomerId(null);
    }
  };

  const handleMarkPaid = async (
    targetInvs: Invoice[],
    customerName: string,
    method: "upi" | "cash" | "bank_transfer"
  ) => {
    const unpaidList = targetInvs.filter(
      (i) => i.status !== "paid" && Number(i.balance_due || 0) > 0
    );
    if (unpaidList.length === 0) return;

    setBusyInvoiceId(unpaidList[0].id);
    try {
      for (const inv of unpaidList) {
        const res = await fetch(`/api/invoices/${inv.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "paid",
            amount: Number(inv.balance_due || 0),
            paymentMethod: method,
            notes: `Marked paid from Monthly Billing Checklist (${method.toUpperCase()})`,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `Failed to mark ${inv.invoice_number} paid`);
        }
      }
      setConfirmPayRowId(null);
      await loadInvoices({ silent: true });
      onNotify(`${customerName} marked PAID (${method.toUpperCase()}) for ${formatMonthTitle(billingMonth)}!`);
    } catch (err: any) {
      setError(err.message || "Could not mark payment as paid");
    } finally {
      setBusyInvoiceId(null);
    }
  };

  const handleRevertUnpaid = async (targetInvs: Invoice[], customerName: string) => {
    if (targetInvs.length === 0) return;
    setBusyInvoiceId(targetInvs[0].id);
    try {
      for (const inv of targetInvs) {
        const res = await fetch(`/api/invoices/${inv.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: "issued",
            paidAmount: 0,
            notes: "Reverted to unpaid from Monthly Billing Checklist",
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || `Failed to revert ${inv.invoice_number}`);
        }
      }
      setConfirmRevertRowId(null);
      await loadInvoices({ silent: true });
      onNotify(`${customerName} marked unpaid for ${formatMonthTitle(billingMonth)}.`);
    } catch (err: any) {
      setError(err.message || "Could not update invoice status");
    } finally {
      setBusyInvoiceId(null);
    }
  };

  return (
    <section className="bg-white border border-stone-200/70 rounded-2xl card-elevated overflow-hidden">
      {/* Header & Progress Overview */}
      <div className="p-4 sm:p-5 border-b border-stone-100 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-stone-900">
                Subscriber Billing Checklist — {formatMonthTitle(billingMonth)}
              </h2>
              <p className="text-[11px] sm:text-xs text-stone-500 mt-0.5">
                Track two checks for every subscriber: <strong className="text-stone-700">1. Bill Generated</strong> and{" "}
                <strong className="text-emerald-700">2. Payment Paid</strong> (turns green when marked paid).
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadInvoices({ silent: true })}
            disabled={loading || refreshing}
            className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 text-xs font-semibold text-stone-700 transition-colors"
          >
            <RefreshCw className={cn("w-3.5 h-3.5", (loading || refreshing) && "animate-spin")} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Dual Progress Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/70 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-amber-950">1. Bills Generated</span>
              <span className="font-extrabold text-amber-900 tabular-nums">
                {summary.generated} / {summary.total} ({summary.genPct}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-amber-500 transition-all duration-300"
                style={{ width: `${summary.genPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-amber-800/90 tabular-nums">
              <span>{summary.notBilled} pending to generate</span>
              <span>Pending Due: {formatCurrency(summary.pendingAmt)}</span>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/70 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-950">2. Payments Paid</span>
              <span className="font-extrabold text-emerald-800 tabular-nums">
                {summary.paid} / {summary.total} ({summary.paidPct}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-white/90 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                style={{ width: `${summary.paidPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-emerald-800/90 tabular-nums">
              <span>
                {summary.unpaid} unpaid{summary.partial > 0 ? ` • ${summary.partial} partial` : ""}
              </span>
              <span>Collected: {formatCurrency(summary.collectedAmt)}</span>
            </div>
          </div>
        </div>

        {/* Search & Filter Chips */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            size="sm"
            placeholder="Search subscriber, ID, phone or invoice #..."
            className="flex-1 lg:max-w-sm"
          />

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[11px] font-bold">
            {(
              [
                { id: "all", label: `All (${summary.total})` },
                { id: "not_billed", label: `Not Billed (${summary.notBilled})` },
                { id: "unpaid", label: `Unpaid (${summary.unpaid})` },
                { id: "partial", label: `Partial (${summary.partial})` },
                { id: "paid", label: `Paid (${summary.paid})` },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilter(chip.id)}
                className={cn(
                  "px-2.5 py-1.5 rounded-lg border transition-all whitespace-nowrap tabular-nums",
                  filter === chip.id
                    ? chip.id === "paid"
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : chip.id === "not_billed" && summary.notBilled > 0
                      ? "bg-amber-500 text-stone-950 border-amber-500"
                      : "bg-stone-900 text-white border-stone-900"
                    : chip.id === "paid" && summary.paid > 0
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100"
                    : "bg-stone-50 text-stone-600 border-stone-200 hover:bg-stone-100"
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Checklist Header (Desktop) */}
      <div className="hidden md:grid md:grid-cols-12 gap-4 px-5 py-2.5 bg-stone-50/90 border-b border-stone-200/70 text-[11px] font-bold uppercase tracking-wider text-stone-500">
        <div className="col-span-4">Subscriber</div>
        <div className="col-span-4 text-center">Check 1 · Bill Generated</div>
        <div className="col-span-4 text-center">Check 2 · Payment Paid</div>
      </div>

      {/* Checklist Body */}
      {loading ? (
        <div className="p-4">
          <TableRowsSkeleton rows={5} cols={3} />
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="py-12 text-center text-xs text-stone-400">
          {subscribers.length === 0
            ? "No subscribers found yet."
            : "No subscribers match your search or filter."}
        </div>
      ) : (
        <div className="divide-y divide-stone-100">
          {filteredRows.map((row) => {
            const isCorp = row.customer.customer_type === "corporate";
            const isSelected = row.customer.id === selectedCustomerId;
            const isBusy =
              busyInvoiceId !== null &&
              row.invoices.some((i) => i.id === busyInvoiceId);
            const isGenerating = generatingCustomerId === row.customer.id;
            const showPayConfirm = confirmPayRowId === row.customer.id;
            const showRevertConfirm = confirmRevertRowId === row.customer.id;

            return (
              <div
                key={row.customer.id}
                className={cn(
                  "px-4 sm:px-5 py-3.5 transition-colors",
                  row.isPaid
                    ? "bg-emerald-50/25 hover:bg-emerald-50/45"
                    : isSelected
                    ? "bg-amber-50/40"
                    : "hover:bg-stone-50/70"
                )}
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center">
                  {/* Subscriber Info */}
                  <div className="md:col-span-4 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-sm text-stone-900 truncate">
                        {row.customer.name}
                      </span>
                      {isCorp && (
                        <span className="inline-flex items-center gap-0.5 text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 uppercase shrink-0">
                          <Building2 className="w-2.5 h-2.5" />
                          Corp
                        </span>
                      )}
                      {isSelected && (
                        <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 uppercase shrink-0">
                          Selected
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-stone-400 font-mono flex items-center flex-wrap gap-1.5 mt-0.5">
                      <span>{row.customer.customer_number}</span>
                      {isCorp && (
                        <span className="font-sans text-indigo-700/80 font-medium">
                          • {formatBillingCycleLabel(row.customer.billing_cycle, row.customer.billing_cycle_day)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Check 1 & Check 2 side-by-side on mobile too */}
                  <div className="md:col-span-8 grid grid-cols-2 gap-2.5 md:gap-4 items-center">
                    {/* CHECK 1: Bill Generated */}
                    <div className="flex flex-col items-start md:items-center gap-1">
                      <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-stone-400">
                        Bill Generated
                      </span>
                      {row.isGenerated && row.latestInvoice ? (
                        <div className="flex flex-col items-start md:items-center gap-1">
                          <div className="flex flex-wrap items-center md:justify-center gap-1.5">
                            <Link
                              href={`/admin/invoices/${row.latestInvoice.id}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold transition-colors"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>Generated</span>
                              <ExternalLink className="w-3 h-3 text-emerald-600/80 shrink-0" />
                            </Link>
                            <button
                              type="button"
                              onClick={() => onShareInvoice(row.latestInvoice!)}
                              title={`Share ${row.latestInvoice.invoice_number} on WhatsApp`}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#181C24] hover:bg-black text-[#E5A93C] border border-stone-800 text-[11px] font-bold transition-all active:scale-95"
                            >
                              <MessageSquare className="w-3 h-3 shrink-0" />
                              <span>Share</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onQuickBillCustomer(row.customer.id)}
                              title="Create a Quick Tiffin Bill for this subscriber"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-bold transition-colors"
                            >
                              <Zap className="w-3 h-3 shrink-0" />
                              <span className="hidden sm:inline">Quick Bill</span>
                            </button>
                          </div>
                          <span className="text-[10px] text-stone-500 font-mono tabular-nums">
                            {row.invoices.length > 1
                              ? `${row.invoices.length} bills`
                              : row.latestInvoice.invoice_number}{" "}
                            • {formatCurrency(row.totalBilled)}
                          </span>
                          {row.latestBillDate && (
                            <span className="text-[10px] text-stone-500 font-medium tabular-nums">
                              Latest bill: {formatDate(row.latestBillDate)}
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-col items-start md:items-center gap-1">
                          <div className="flex flex-wrap items-center md:justify-center gap-1.5">
                            <button
                              type="button"
                              disabled={isGenerating}
                              onClick={() => handleDirectGenerateMonthlyBill(row.customer)}
                              title="Directly generate monthly bill (no discount or delivery charges)"
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/25 text-[11px] font-bold transition-all active:scale-95 disabled:opacity-60"
                            >
                              {isGenerating ? (
                                <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                              ) : (
                                <Zap className="w-3 h-3 shrink-0" />
                              )}
                              <span>{isGenerating ? "Generating..." : "Generate Bill"}</span>
                            </button>
                            <button
                              type="button"
                              disabled={isGenerating}
                              onClick={() => onQuickBillCustomer(row.customer.id)}
                              title="Open Quick Tiffin Bill form at top (for manual count, discount or delivery)"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[11px] font-semibold transition-all disabled:opacity-60"
                            >
                              <span>Quick Bill</span>
                            </button>
                            <button
                              type="button"
                              disabled={isGenerating}
                              onClick={() => onSelectCustomerToBill(row.customer.id)}
                              title="Open Auto Bill form at top (to add discount, delivery or GST)"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-white hover:bg-stone-50 text-stone-500 hover:text-stone-900 border border-stone-200 text-[10px] font-semibold transition-all disabled:opacity-60"
                            >
                              <span>Options</span>
                            </button>
                          </div>
                          {row.latestOverallBillDate && (
                            <span className="text-[10px] text-stone-400 font-medium tabular-nums">
                              Last billed: {formatDate(row.latestOverallBillDate)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* CHECK 2: Payment Paid (Turns bright GREEN when marked paid) */}
                    <div className="flex flex-col items-start md:items-center gap-1">
                      <span className="md:hidden text-[10px] font-bold uppercase tracking-wider text-stone-400">
                        Paid
                      </span>
                      {!row.isGenerated ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-50 text-stone-400 border border-dashed border-stone-200 text-[11px] font-medium">
                          <Circle className="w-3.5 h-3.5 text-stone-300 shrink-0" />
                          <span>No bill yet</span>
                        </span>
                      ) : row.isPaid ? (
                        <div className="flex flex-col items-start md:items-center gap-0.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmPayRowId(null);
                              setConfirmRevertRowId(showRevertConfirm ? null : row.customer.id);
                            }}
                            title="Click to undo paid status if marked by mistake"
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/25 text-[11px] font-extrabold transition-all active:scale-95 disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span>Paid</span>
                          </button>
                          <span className="text-[10px] text-emerald-700 font-semibold tabular-nums">
                            {formatCurrency(row.totalPaid || row.totalBilled)}
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-start md:items-center gap-0.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setConfirmRevertRowId(null);
                              setConfirmPayRowId(showPayConfirm ? null : row.customer.id);
                            }}
                            className={cn(
                              "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold transition-all active:scale-95 disabled:opacity-60",
                              row.isPartial
                                ? "bg-amber-50 hover:bg-emerald-50 text-amber-800 hover:text-emerald-800 border-amber-300 hover:border-emerald-400"
                                : "bg-white hover:bg-emerald-50 text-stone-700 hover:text-emerald-800 border-stone-300 hover:border-emerald-400"
                            )}
                          >
                            {isBusy ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Circle className={cn("w-3.5 h-3.5 shrink-0", row.isPartial ? "text-amber-500" : "text-stone-300")} />
                            )}
                            <span>{row.isPartial ? "Partial · Mark Paid" : "Mark Paid"}</span>
                          </button>
                          <span className="text-[10px] text-rose-600 font-semibold tabular-nums">
                            Due {formatCurrency(row.totalDue)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick 1-tap payment method confirmation bar */}
                {showPayConfirm && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-emerald-50/90 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-emerald-950">
                      Mark <strong>{row.customer.name}</strong> paid ({formatCurrency(row.totalDue)}) via:
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: "upi", label: "UPI" },
                          { id: "cash", label: "Cash" },
                          { id: "bank_transfer", label: "Bank" },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleMarkPaid(row.invoices, row.customer.name, m.id)}
                          className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition-colors disabled:opacity-50"
                        >
                          {m.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setConfirmPayRowId(null)}
                        className="px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 font-semibold text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {/* Confirm undo paid status */}
                {showRevertConfirm && (
                  <div className="mt-2.5 p-2.5 rounded-xl bg-rose-50/80 border border-rose-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-rose-900">
                      Mark <strong>{row.customer.name}</strong> as unpaid again?
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleRevertUnpaid(row.invoices, row.customer.name)}
                        className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] disabled:opacity-50"
                      >
                        Yes, Mark Unpaid
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRevertRowId(null)}
                        className="px-2.5 py-1 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-stone-600 font-semibold text-[11px]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
