"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Calendar as CalendarIcon,
  Sun,
  Moon,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  PlusCircle,
  AlertTriangle,
  RefreshCw,
  Phone,
  MapPin,
  Check,
  ChevronLeft,
  ChevronRight,
  Filter,
  CheckSquare,
  Square,
  Save,
  Info,
  Utensils,
  MessageSquare,
  Truck,
  Sparkles,
} from "lucide-react";
import { MealType, DeliveryStatus, DailyRegisterRow } from "@/types";
import {
  getDeliveryStatusDetails,
  getTodayDateIST,
  formatShortDateIST,
  formatDate,
  formatCurrency,
  cn,
} from "@/lib/utils";

export default function DailyRegisterPage() {
  const todayDate = getTodayDateIST();
  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const [selectedMeal, setSelectedMeal] = useState<MealType>("lunch");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeTabMode, setActiveTabMode] = useState<"poll" | "delivery">("poll");

  const [registerData, setRegisterData] = useState<{
    rows: DailyRegisterRow[];
    counts: any;
  } | null>(null);

  const [loading, setLoading] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Fetch register data
  const fetchRegister = async (date: string, meal: MealType) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/daily-register?date=${date}&meal=${meal}`);
      if (res.ok) {
        const data = await res.json();
        setRegisterData(data);
      }
    } catch (err) {
      console.error("Failed to load daily register:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRegister(selectedDate, selectedMeal);
  }, [selectedDate, selectedMeal]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  // Change single customer status
  const handleUpdateStatus = async (
    customerId: string,
    newStatus: DeliveryStatus,
    quantity = 1,
    notes?: string
  ) => {
    try {
      const res = await fetch("/api/daily-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          dateStr: selectedDate,
          mealType: selectedMeal,
          status: newStatus,
          quantity: newStatus === "no_meal" || newStatus === "cancelled" ? 0 : quantity,
          notes,
          updatedBy: "admin@thusotiffin.com",
        }),
      });

      if (res.ok) {
        // Optimistically update
        setRegisterData((prev) => {
          if (!prev) return null;
          const updatedRows = prev.rows.map((row) => {
            if (row.customer.id === customerId) {
              return {
                ...row,
                effectiveStatus: newStatus,
                quantity: newStatus === "no_meal" ? 0 : quantity,
                notes: notes !== undefined ? notes : row.deliveryRecord?.notes,
              };
            }
            return row;
          });

          // Recalculate kitchen totals
          let kitchenTotal = 0;
          for (const r of updatedRows) {
            if (r.effectiveStatus === "ordered" || r.effectiveStatus === "delivered" || r.effectiveStatus === "extra") {
              kitchenTotal += (r.quantity || 1);
            }
          }

          return {
            ...prev,
            rows: updatedRows,
            counts: { ...prev.counts, kitchenTotal },
          };
        });

        const statusLabel =
          newStatus === "ordered" || newStatus === "delivered"
            ? "YES (Order Placed)"
            : newStatus === "no_meal"
            ? "NO (Opted Out)"
            : newStatus.toUpperCase();

        showToast(`Saved: ${statusLabel}`);
      }
    } catch (err) {
      console.error("Update failed:", err);
    }
  };

  // Mark all "Yes/Ordered" as "Delivered" once food is dispatched
  const handleMarkAllDelivered = async () => {
    if (!registerData) return;
    const orderedCusts = registerData.rows
      .filter((r) => r.effectiveStatus === "ordered")
      .map((r) => r.customer.id);

    if (orderedCusts.length === 0) {
      showToast("No active pending orders to mark as delivered.");
      return;
    }

    try {
      const res = await fetch("/api/daily-register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "bulk",
          customerIds: orderedCusts,
          dateStr: selectedDate,
          mealType: selectedMeal,
          status: "delivered",
          updatedBy: "admin@thusotiffin.com",
        }),
      });

      if (res.ok) {
        showToast(`Marked ${orderedCusts.length} meals as DELIVERED!`);
        fetchRegister(selectedDate, selectedMeal);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Date step helper
  const handleDateShift = (days: number) => {
    const cur = new Date(`${selectedDate}T00:00:00Z`);
    cur.setUTCDate(cur.getUTCDate() + days);
    const nextDate = cur.toISOString().slice(0, 10);
    setSelectedDate(nextDate);
  };

  // Filtered rows
  const filteredRows = (registerData?.rows || []).filter((row) => {
    return (
      row.customer.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      row.customer.phone.toLowerCase().includes(searchQuery.toLowerCase()) ||
      row.customer.customer_number.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  // Calculate live kitchen counts from current data
  const yesOrdersCount = (registerData?.rows || []).filter(
    (r) => r.effectiveStatus === "ordered" || r.effectiveStatus === "delivered" || r.effectiveStatus === "extra"
  ).length;

  const noVotesCount = (registerData?.rows || []).filter(
    (r) => r.effectiveStatus === "no_meal" || r.effectiveStatus === "cancelled"
  ).length;

  return (
    <div className="space-y-6">
      {/* Toast message banner */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-stone-900 text-white px-4 py-2.5 rounded-xl shadow-xl text-xs font-semibold flex items-center gap-2 border border-stone-700 animate-in fade-in slide-in-from-top-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header: Title & Info */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900">
              Daily Tiffin Entry (WhatsApp Poll Digitizer)
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              DAILY ORDERS
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Record daily WhatsApp group votes (Yes / No) and mark delivered meals. Automatic monthly billing calculation.
          </p>
        </div>

        <button
          onClick={() => fetchRegister(selectedDate, selectedMeal)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-50 text-xs font-medium text-stone-700 transition-colors self-start sm:self-auto shadow-2xs"
        >
          <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
          <span>Refresh</span>
        </button>
      </div>

      {/* PROMINENT KITCHEN PREPARATION TOTALS BANNER */}
      <div className="bg-gradient-to-r from-thuso-800 to-thuso-900 text-white rounded-3xl p-5 sm:p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold">
              <Utensils className="w-3.5 h-3.5" />
              <span>Today’s Kitchen Order Count — {formatDate(selectedDate)}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              {yesOrdersCount} {selectedMeal.toUpperCase()} Tiffins Ordered (Vote: YES)
            </h2>
            <p className="text-xs text-stone-300">
              {noVotesCount} customer(s) voted NO / opted out. Only YES orders are prepared and billed.
            </p>
          </div>

          {/* Quick Handover Button */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleMarkAllDelivered}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 font-bold text-xs sm:text-sm shadow-md transition-all"
            >
              <Truck className="w-4 h-4" />
              <span>Mark All YES as Delivered</span>
            </button>
          </div>
        </div>
      </div>

      {/* Date & Meal Selector Controls */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-5 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Date Navigator */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleDateShift(-1)}
            className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
            title="Previous Day"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-stone-200 bg-stone-50">
            <CalendarIcon className="w-4 h-4 text-thuso-600" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-transparent text-xs sm:text-sm font-bold text-stone-800 outline-none cursor-pointer"
            />
          </div>

          <button
            onClick={() => handleDateShift(1)}
            className="p-2 rounded-xl border border-stone-200 hover:bg-stone-50 text-stone-600 transition-colors"
            title="Next Day"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            onClick={() => setSelectedDate(todayDate)}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors border",
              selectedDate === todayDate
                ? "bg-thuso-600 text-white border-thuso-600"
                : "border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
            )}
          >
            Today ({formatShortDateIST(todayDate)})
          </button>
        </div>

        {/* Meal Selector Tabs (Lunch vs Dinner) */}
        <div className="flex items-center p-1 rounded-xl bg-stone-100 border border-stone-200 self-start md:self-auto">
          <button
            onClick={() => setSelectedMeal("lunch")}
            className={cn(
              "flex items-center gap-2 px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all",
              selectedMeal === "lunch"
                ? "bg-white text-amber-700 shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            )}
          >
            <Sun className={cn("w-4 h-4", selectedMeal === "lunch" ? "text-amber-500" : "text-stone-400")} />
            <span>Lunch Orders</span>
          </button>

          <button
            onClick={() => setSelectedMeal("dinner")}
            className={cn(
              "flex items-center gap-2 px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all",
              selectedMeal === "dinner"
                ? "bg-white text-blue-700 shadow-sm"
                : "text-stone-600 hover:text-stone-900"
            )}
          >
            <Moon className={cn("w-4 h-4", selectedMeal === "dinner" ? "text-blue-500" : "text-stone-400")} />
            <span>Dinner Orders</span>
          </button>
        </div>
      </div>

      {/* Mode Switcher & Search Bar */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search customer by name (e.g. Rahul, Amit, Sneha)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:border-thuso-600"
          />
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="text-stone-500">Quick Mode:</span>
          <button
            onClick={() => setActiveTabMode("poll")}
            className={cn(
              "px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1.5",
              activeTabMode === "poll"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
            )}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp Poll (Yes / No)</span>
          </button>

          <button
            onClick={() => setActiveTabMode("delivery")}
            className={cn(
              "px-3 py-1.5 rounded-xl border transition-all flex items-center gap-1.5",
              activeTabMode === "delivery"
                ? "bg-thuso-600 text-white border-thuso-600 shadow-2xs"
                : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
            )}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Delivery Handover</span>
          </button>
        </div>
      </div>

      {/* Customer Entry Table */}
      <div className="bg-white border border-stone-200/90 rounded-2xl overflow-hidden shadow-2xs">
        {loading ? (
          <div className="py-16 text-center text-stone-400 flex flex-col items-center justify-center gap-2">
            <RefreshCw className="w-6 h-6 animate-spin text-thuso-600" />
            <span className="text-xs">Loading {selectedMeal} orders...</span>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-16 text-center text-stone-500">
            <Info className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-stone-800">No customers registered yet</p>
            <p className="text-xs text-stone-400 mt-1">Add your customers to start tracking daily lunch & dinner orders.</p>
            <Link
              href="/admin/customers/new"
              className="inline-flex items-center gap-1.5 mt-4 px-4 py-2 bg-thuso-600 hover:bg-thuso-700 text-white rounded-xl text-xs font-bold shadow-sm transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Add First Customer</span>
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {/* Table Header */}
            <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-6 py-3 bg-stone-50/90 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
              <div className="col-span-4">Customer Name</div>
              <div className="col-span-3">Delivery Notes / Area</div>
              <div className="col-span-5 text-center">
                {activeTabMode === "poll" ? "Daily WhatsApp Vote" : "Handover Status"}
              </div>
            </div>

            {/* Customer Rows */}
            {filteredRows.map((row) => {
              const status = getDeliveryStatusDetails(row.effectiveStatus);
              const isYes =
                row.effectiveStatus === "ordered" ||
                row.effectiveStatus === "delivered" ||
                row.effectiveStatus === "extra";
              const isNo =
                row.effectiveStatus === "no_meal" || row.effectiveStatus === "cancelled";

              return (
                <div
                  key={row.customer.id}
                  className={cn(
                    "p-4 sm:px-6 sm:py-3.5 sm:grid sm:grid-cols-12 gap-4 items-center transition-colors",
                    isYes ? "bg-emerald-50/30" : isNo ? "bg-stone-50/50" : "bg-white"
                  )}
                >
                  {/* Customer Info */}
                  <div className="sm:col-span-4 flex items-center justify-between sm:justify-start gap-3">
                    <div>
                      <div className="font-extrabold text-stone-900 text-sm">
                        {row.customer.name}
                      </div>
                      <div className="text-[11px] text-stone-400 font-medium flex items-center gap-1.5 mt-0.5">
                        <span>{row.customer.customer_number}</span>
                        <span>•</span>
                        <span>Rate: {formatCurrency(row.effectivePrice || 60)}</span>
                      </div>
                    </div>

                    {/* Mobile Badge */}
                    <span
                      className={cn(
                        "sm:hidden px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                        status.color
                      )}
                    >
                      {status.shortLabel}
                    </span>
                  </div>

                  {/* Delivery Notes & Address */}
                  <div className="sm:col-span-3 text-xs text-stone-500 mt-2 sm:mt-0 truncate">
                    <div className="truncate">{row.customer.address}</div>
                    {row.customer.delivery_notes && (
                      <div className="text-[11px] text-amber-800 font-medium truncate mt-0.5">
                        📌 {row.customer.delivery_notes}
                      </div>
                    )}
                  </div>

                  {/* Action Controls */}
                  <div className="sm:col-span-5 flex items-center justify-end sm:justify-center gap-2 mt-3 sm:mt-0">
                    {activeTabMode === "poll" ? (
                      /* FAST YES / NO TOGGLE MODE */
                      <div className="flex items-center gap-1.5 w-full sm:w-auto">
                        {/* YES Button */}
                        <button
                          onClick={() => handleUpdateStatus(row.customer.id, "ordered", 1, "Voted YES in WhatsApp")}
                          className={cn(
                            "flex-1 sm:flex-initial px-4 py-2 sm:py-1.5 rounded-xl text-xs font-extrabold transition-all border flex items-center justify-center gap-1.5",
                            isYes
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-white border-stone-200 text-stone-600 hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-800"
                          )}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>YES (Order)</span>
                        </button>

                        {/* NO Button */}
                        <button
                          onClick={() => handleUpdateStatus(row.customer.id, "no_meal", 0, "Voted NO")}
                          className={cn(
                            "flex-1 sm:flex-initial px-4 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1.5",
                            isNo
                              ? "bg-stone-700 text-white border-stone-700 shadow-sm"
                              : "bg-white border-stone-200 text-stone-500 hover:border-stone-400 hover:bg-stone-100 hover:text-stone-800"
                          )}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>NO</span>
                        </button>

                        {/* Extra (+1) Button */}
                        <button
                          onClick={() => handleUpdateStatus(row.customer.id, "extra", 2, "Extra guest tiffin requested")}
                          className={cn(
                            "px-3 py-2 sm:py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center justify-center gap-1",
                            row.effectiveStatus === "extra"
                              ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                              : "bg-white border-stone-200 text-sky-700 hover:border-sky-500 hover:bg-sky-50"
                          )}
                          title="Add Extra Tiffin"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>+Extra</span>
                        </button>
                      </div>
                    ) : (
                      /* DELIVERY HANDOVER MODE */
                      <div className="flex items-center gap-1.5 w-full sm:w-auto">
                        <button
                          onClick={() => handleUpdateStatus(row.customer.id, "delivered", 1)}
                          className={cn(
                            "flex-1 sm:flex-initial px-3 py-1.5 rounded-xl text-xs font-bold transition-all border",
                            row.effectiveStatus === "delivered"
                              ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                              : "bg-white border-stone-200 text-stone-700 hover:bg-emerald-50 hover:border-emerald-500"
                          )}
                        >
                          Delivered
                        </button>

                        <button
                          onClick={() => handleUpdateStatus(row.customer.id, "cancelled", 0)}
                          className={cn(
                            "flex-1 sm:flex-initial px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border",
                            row.effectiveStatus === "cancelled"
                              ? "bg-rose-600 text-white border-rose-600 shadow-sm"
                              : "bg-white border-stone-200 text-stone-600 hover:bg-rose-50 hover:border-rose-500"
                          )}
                        >
                          Cancelled
                        </button>

                        <button
                          onClick={() => handleUpdateStatus(row.customer.id, "pending", 1)}
                          className="px-2.5 py-1.5 rounded-xl text-xs font-medium border border-stone-200 bg-white hover:bg-stone-50 text-stone-500"
                          title="Reset to Pending"
                        >
                          Reset
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
