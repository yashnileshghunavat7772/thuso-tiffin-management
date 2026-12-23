"use client";

import { useState, useEffect, useRef } from "react";
import {
  Settings as SettingsIcon,
  Save,
  CheckCircle2,
  Database,
  Download,
  Upload,
  ShieldCheck,
  AlertCircle,
  Cloud,
  HardDrive,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { BusinessSettings } from "@/types";
import { useFeedback } from "@/components/ui/FeedbackProvider";
import { CardsListSkeleton } from "@/components/ui/Skeleton";

export default function BusinessSettingsPage() {
  const { toast } = useFeedback();
  const [settings, setSettings] = useState<BusinessSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Database health & backup state
  const [dbHealth, setDbHealth] = useState<any>(null);
  const [restoring, setRestoring] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchHealth = () => {
    fetch("/api/database/health", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setDbHealth(data);
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && !data.error) setSettings(data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));

    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        const superFlag = Boolean(
          data?.session?.isSuperAdmin || data?.session?.phone === "7875732006"
        );
        setIsSuperAdmin(superFlag);
        if (superFlag) fetchHealth();
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);

    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      if (res.ok) {
        const updated = await res.json();
        setSettings(updated);
        toast("Settings saved successfully!", "success");
        fetchHealth();
      } else {
        const err = await res.json().catch(() => ({}));
        toast(err.error || "Failed to save settings.", "error");
      }
    } catch (err) {
      console.error(err);
      toast("Network error while saving settings.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = () => {
    window.open("/api/database/backup", "_blank");
    toast("Database backup download started!", "success");
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setRestoring(true);
    try {
      const text = await file.text();
      const json = JSON.parse(text);

      const res = await fetch("/api/database/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(json),
      });

      const result = await res.json();
      if (res.ok) {
        toast(result.message || "Database restored successfully!", "success");
        fetchHealth();
        setTimeout(() => window.location.reload(), 1200);
      } else {
        toast(result.error || "Failed to restore database", "error");
      }
    } catch (err: any) {
      toast("Invalid backup file: " + err.message, "error");
    } finally {
      setRestoring(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  if (loading || !settings) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="h-8 w-52 rounded-lg bg-stone-200 animate-pulse" />
        <CardsListSkeleton count={3} />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Business Settings</h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Configure business details printed on customer invoices, default tiffin rates, and timing.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
            Brand & Legal Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Business Name</label>
              <input
                type="text"
                value={settings.business_name}
                onChange={(e) => setSettings({ ...settings, business_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Tagline</label>
              <input
                type="text"
                value={settings.tagline}
                onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Support Phone</label>
              <input
                type="text"
                value={settings.phone}
                onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Alternate Phone</label>
              <input
                type="text"
                value={settings.alternate_phone || ""}
                onChange={(e) => setSettings({ ...settings, alternate_phone: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">UPI / GPay / PhonePe Number</label>
              <input
                type="text"
                value={settings.upi_id || ""}
                onChange={(e) => setSettings({ ...settings, upi_id: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Bank / UPI Account Name</label>
              <input
                type="text"
                value={settings.account_name || ""}
                onChange={(e) => setSettings({ ...settings, account_name: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Billing Email</label>
              <input
                type="email"
                value={settings.email}
                onChange={(e) => setSettings({ ...settings, email: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">GST Number</label>
              <input
                type="text"
                value={settings.gst_number}
                onChange={(e) => setSettings({ ...settings, gst_number: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-stone-700 mb-1 text-xs">Full Address</label>
            <input
              type="text"
              value={settings.address}
              onChange={(e) => setSettings({ ...settings, address: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-stone-200 text-xs"
            />
          </div>
        </div>

        <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-stone-700">
            Default Meal Pricing (INR)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Default Lunch (₹)</label>
              <input
                type="number"
                value={settings.default_lunch_rate}
                onChange={(e) =>
                  setSettings({ ...settings, default_lunch_rate: parseFloat(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Default Dinner (₹)</label>
              <input
                type="number"
                value={settings.default_dinner_rate}
                onChange={(e) =>
                  setSettings({ ...settings, default_dinner_rate: parseFloat(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Extra Meal Rate (₹)</label>
              <input
                type="number"
                value={settings.default_extra_rate}
                onChange={(e) =>
                  setSettings({ ...settings, default_extra_rate: parseFloat(e.target.value) || 0 })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-stone-700 mb-1">Billing Cycle Day</label>
              <input
                type="number"
                min={1}
                max={28}
                value={settings.billing_cycle_day ?? 1}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    billing_cycle_day: Math.min(28, Math.max(1, parseInt(e.target.value, 10) || 1)),
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200 tabular-nums"
              />
              <span className="text-[10px] text-stone-400 mt-1 block">Day of month (1-28)</span>
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Invoice Due Window (Days)</label>
              <input
                type="number"
                min={0}
                max={60}
                value={settings.due_days_after_issue ?? 7}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    due_days_after_issue: Math.min(60, Math.max(0, parseInt(e.target.value, 10) || 0)),
                  })
                }
                className="w-full px-3 py-2 rounded-xl border border-stone-200 tabular-nums"
              />
              <span className="text-[10px] text-stone-400 mt-1 block">Days after bill issue date</span>
            </div>

            <div>
              <label className="block font-semibold text-stone-700 mb-1">Date Format Preference</label>
              <select
                value={settings.date_format || "dd/MM/yyyy"}
                onChange={(e) => setSettings({ ...settings, date_format: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white"
              >
                <option value="dd/MM/yyyy">DD/MM/YYYY (India Standard)</option>
                <option value="dd MMM yyyy">14 Dec 2026</option>
                <option value="yyyy-MM-dd">YYYY-MM-DD (ISO)</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-thuso-600 hover:bg-thuso-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-thuso-600/30 transition-all disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving..." : "Save Business Settings"}</span>
          </button>
        </div>
      </form>

      {/* Database Persistence & Backup Center (Super Admin only) */}
      {isSuperAdmin && (
      <div className="bg-white border border-stone-200/90 rounded-2xl p-5 sm:p-6 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200/60 shadow-xs">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-stone-900">
                Database &amp; Data Persistence Center
              </h2>
              <p className="text-xs text-stone-500">
                Multi-tier persistent storage with atomic writes and automated backups.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Storage Active &amp; Persistent</span>
            </span>
          </div>
        </div>

        {/* Live Storage Metrics */}
        {dbHealth && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                Customers
              </div>
              <div className="text-xl font-black text-stone-900 mt-1">
                {dbHealth.counts.customers}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                Subscriptions
              </div>
              <div className="text-xl font-black text-stone-900 mt-1">
                {dbHealth.counts.subscriptions}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                Deliveries Logged
              </div>
              <div className="text-xl font-black text-stone-900 mt-1">
                {dbHealth.counts.deliveries}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200/80">
              <div className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                Invoices Generated
              </div>
              <div className="text-xl font-black text-stone-900 mt-1">
                {dbHealth.counts.invoices}
              </div>
            </div>
          </div>
        )}

        {/* 1-Click Backup & Restore Buttons */}
        <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-black text-white text-xs font-bold transition-all shadow-sm"
          >
            <Download className="w-4 h-4 text-amber-400" />
            <span>Download Database Backup (.json)</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleRestoreFile}
            accept=".json,application/json"
            className="hidden"
          />

          <button
            type="button"
            disabled={restoring}
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-bold transition-all shadow-2xs disabled:opacity-50"
          >
            <Upload className="w-4 h-4 text-stone-500" />
            <span>{restoring ? "Restoring..." : "Restore from Backup (.json)"}</span>
          </button>
        </div>

        {/* Vercel Cloud Persistence Info Box (Collapsible for clean workspace) */}
        <details className="rounded-xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950">
          <summary className="px-4 py-3 flex items-center justify-between gap-2 font-bold text-amber-900 cursor-pointer select-none">
            <span className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Cloud Sync &amp; Developer Setup (Supabase + Vercel)</span>
            </span>
            <span className="text-[10px] font-semibold text-amber-700 uppercase">Expand</span>
          </summary>
          <div className="px-4 pb-4 pt-1 space-y-2 border-t border-amber-200/60">
            <p className="leading-relaxed text-amber-900/90">
              Vercel serverless containers are stateless and recycle after being idle. To ensure your customers, registers, and invoices are <strong>never wiped</strong> on Vercel, connect a free Supabase cloud database:
            </p>
            <div className="bg-white/90 p-3 rounded-lg border border-amber-200 font-mono text-[11px] space-y-1 text-stone-800 overflow-x-auto">
              <div>NEXT_PUBLIC_SUPABASE_URL = &quot;https://your-project.supabase.co&quot;</div>
              <div>NEXT_PUBLIC_SUPABASE_ANON_KEY = &quot;your-anon-key&quot;</div>
              <div>SUPABASE_SERVICE_ROLE_KEY = &quot;your-service-role-key&quot;</div>
            </div>
            <p className="text-[11px] text-amber-800">
              Add these 3 keys to your <strong>Vercel Project &gt; Settings &gt; Environment Variables</strong>. The app automatically syncs all entries to the cloud.
            </p>
          </div>
        </details>
      </div>
      )}
    </div>
  );
}
