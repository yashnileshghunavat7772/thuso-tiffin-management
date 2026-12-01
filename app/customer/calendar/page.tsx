"use client";

export const dynamic = "force-dynamic";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Sun,
  Moon,
  Info,
  CheckCircle2,
  XCircle,
  PlusCircle,
  Clock,
  AlertTriangle,
  MapPin,
  X,
} from "lucide-react";
import { formatCurrency, formatDate, getDeliveryStatusDetails, getTodayDateIST, cn } from "@/lib/utils";

export default function CustomerCalendarPage() {
  const searchParams = useSearchParams();
  const [customerId, setCustomerId] = useState<string>(searchParams.get("customer") || "");

  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [calendarData, setCalendarData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedDayDetail, setSelectedDayDetail] = useState<any>(null);

  useEffect(() => {
    const custParam = searchParams.get("customer");
    if (custParam) {
      setCustomerId(custParam);
      return;
    }
    try {
      const stored = localStorage.getItem("thuso_session");
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.customerId) {
          setCustomerId(parsed.customerId);
          return;
        }
      }
    } catch {}
    fetch("/api/customers")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCustomerId(data[0].id);
        } else {
          setLoading(false);
        }
      })
      .catch(() => setLoading(false));
  }, [searchParams]);

  const fetchCalendar = async (y: number, m: number) => {
    if (!customerId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/customers/${customerId}?calendar=true&year=${y}&month=${m}`);
      if (res.ok) {
        const data = await res.json();
        setCalendarData(data.calendar);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (customerId) {
      fetchCalendar(year, month);
    }
  }, [customerId, year, month]);

  const handleMonthChange = (delta: number) => {
    let newM = month + delta;
    let newY = year;
    if (newM > 12) {
      newM = 1;
      newY += 1;
    } else if (newM < 1) {
      newM = 12;
      newY -= 1;
    }
    setMonth(newM);
    setYear(newY);
  };

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  const daysOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  // Helper for status dot
  const renderStatusDot = (status: string | undefined, label: string) => {
    if (!status) return null;
    let bg = "bg-stone-300";
    if (status === "delivered") bg = "bg-emerald-500";
    else if (status === "ordered") bg = "bg-emerald-600";
    else if (status === "no_meal") bg = "bg-stone-300";
    else if (status === "pending") bg = "bg-amber-500";
    else if (status === "cancelled") bg = "bg-rose-500";
    else if (status === "extra") bg = "bg-sky-500";
    else if (status === "not_taken") bg = "bg-slate-500";

    return (
      <span
        title={`${label}: ${status}`}
        className={cn("w-2 h-2 rounded-full inline-block", bg)}
      />
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Month Navigator */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Delivery Calendar</h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Day-by-day record of your tiffin deliveries. Tap any date to view meal details.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white border border-stone-200/90 rounded-2xl p-1 shadow-2xs self-start sm:self-auto">
          <button
            onClick={() => handleMonthChange(-1)}
            className="p-2 rounded-xl hover:bg-stone-50 text-stone-600 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-xs sm:text-sm font-bold text-stone-800 px-3 min-w-[120px] text-center">
            {monthNames[month - 1]} {year}
          </span>
          <button
            onClick={() => handleMonthChange(1)}
            className="p-2 rounded-xl hover:bg-stone-50 text-stone-600 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Legend Bar */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-3.5 shadow-2xs flex flex-wrap items-center gap-4 text-xs text-stone-600">
        <span className="font-semibold text-stone-800 text-[11px] uppercase tracking-wider">
          Legend:
        </span>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
          <span>Delivered</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
          <span>Pending</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
          <span>Cancelled</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
          <span>Extra Tiffin</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-stone-300" />
          <span>Not Scheduled</span>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="bg-white border border-stone-200/90 rounded-2xl p-4 sm:p-6 shadow-2xs">
        {loading ? (
          <div className="py-24 text-center text-stone-400 text-xs">
            Loading {monthNames[month - 1]} calendar...
          </div>
        ) : (
          <div className="space-y-2">
            {/* Weekday Header */}
            <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-stone-400 py-1">
              {daysOfWeek.map((d) => (
                <div key={d} className="uppercase tracking-wider text-[11px]">
                  {d}
                </div>
              ))}
            </div>

            {/* Calendar Days */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {/* Leading empty spaces for first day of month */}
              {calendarData?.days?.[0] &&
                Array.from({ length: calendarData.days[0].dayOfWeek }).map((_, i) => (
                  <div key={`empty-${i}`} className="min-h-[60px] sm:min-h-[75px] rounded-xl bg-stone-50/50" />
                ))}

              {/* Month Day Cells */}
              {calendarData?.days?.map((day: any) => {
                const todayStr = getTodayDateIST();
                const isSelected = selectedDayDetail?.date === day.date;
                const isToday = day.date === todayStr;
                const isFuture = day.date > todayStr;

                return (
                  <button
                    key={day.date}
                    onClick={() => setSelectedDayDetail(day)}
                    className={cn(
                      "min-h-[60px] sm:min-h-[75px] p-2 rounded-xl border text-left flex flex-col justify-between transition-all",
                      isSelected
                        ? "border-thuso-600 bg-thuso-50/70 ring-2 ring-thuso-600/30"
                        : isToday
                        ? "border-emerald-500 bg-emerald-50/30"
                        : "border-stone-200/80 bg-white hover:border-stone-300 hover:bg-stone-50/50"
                    )}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span
                        className={cn(
                          "text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center",
                          isToday ? "bg-emerald-600 text-white" : "text-stone-800"
                        )}
                      >
                        {day.day}
                      </span>

                      {isToday && (
                        <span className="hidden sm:inline text-[9px] font-extrabold uppercase text-emerald-700 bg-emerald-100 px-1 rounded">
                          Today
                        </span>
                      )}
                    </div>

                    {/* Meal Indicators on the day */}
                    {!isFuture ? (
                      <div className="space-y-1 w-full pt-1">
                        {day.lunch && (
                          <div className="flex items-center gap-1 text-[10px] text-stone-600 truncate">
                            {renderStatusDot(day.lunch.status, "Lunch")}
                            <span className="hidden sm:inline capitalize truncate text-[10px]">
                              L: {day.lunch.status}
                            </span>
                          </div>
                        )}
                        {day.dinner && (
                          <div className="flex items-center gap-1 text-[10px] text-stone-600 truncate">
                            {renderStatusDot(day.dinner.status, "Dinner")}
                            <span className="hidden sm:inline capitalize truncate text-[10px]">
                              D: {day.dinner.status}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-[10px] text-stone-300 italic pt-2">Upcoming</div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Date Detail Popover / Modal */}
      {selectedDayDetail && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                  Meal Handover Details
                </span>
                <h3 className="font-extrabold text-stone-900 text-base">
                  {formatDate(selectedDayDetail.date)}
                </h3>
              </div>
              <button
                onClick={() => setSelectedDayDetail(null)}
                className="text-stone-400 hover:text-stone-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Lunch */}
              <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/90 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sun className="w-4 h-4 text-amber-500" />
                    <span className="font-bold text-stone-800 text-xs">Afternoon Lunch</span>
                  </div>
                  {selectedDayDetail.lunch ? (
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                        getDeliveryStatusDetails(selectedDayDetail.lunch.status).color
                      )}
                    >
                      {getDeliveryStatusDetails(selectedDayDetail.lunch.status).label}
                    </span>
                  ) : (
                    <span className="text-[10px] text-stone-400">Not Subscribed</span>
                  )}
                </div>

                {selectedDayDetail.lunch && (
                  <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-200/60 flex justify-between">
                    <span>
                      Qty: {selectedDayDetail.lunch.quantity || 1} • Rate: {formatCurrency(selectedDayDetail.lunch.price)}
                    </span>
                    {selectedDayDetail.lunch.notes && (
                      <span className="text-amber-800 font-medium">📌 {selectedDayDetail.lunch.notes}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Dinner */}
              <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200/90 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Moon className="w-4 h-4 text-blue-500" />
                    <span className="font-bold text-stone-800 text-xs">Evening Dinner</span>
                  </div>
                  {selectedDayDetail.dinner ? (
                    <span
                      className={cn(
                        "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border",
                        getDeliveryStatusDetails(selectedDayDetail.dinner.status).color
                      )}
                    >
                      {getDeliveryStatusDetails(selectedDayDetail.dinner.status).label}
                    </span>
                  ) : (
                    <span className="text-[10px] text-stone-400">Not Subscribed</span>
                  )}
                </div>

                {selectedDayDetail.dinner && (
                  <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-200/60 flex justify-between">
                    <span>
                      Qty: {selectedDayDetail.dinner.quantity || 1} • Rate: {formatCurrency(selectedDayDetail.dinner.price)}
                    </span>
                    {selectedDayDetail.dinner.notes && (
                      <span className="text-blue-800 font-medium">📌 {selectedDayDetail.dinner.notes}</span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setSelectedDayDetail(null)}
                className="px-4 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
