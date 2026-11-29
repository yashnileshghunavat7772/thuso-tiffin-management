import {
  Customer,
  Subscription,
  DeliveryRecord,
  Invoice,
  Payment,
  Notification,
  AuditLog,
  BusinessSettings,
  Holiday,
} from "@/types";

export const initialBusinessSettings: BusinessSettings = {
  id: "setting-01",
  business_name: "Thuso – Rakhi's Kitchen",
  tagline: "Tiffin Service • Catering • Party Orders",
  phone: "7875732006",
  alternate_phone: "7385843281",
  email: "care@thusotiffin.com",
  address: "Green Park, Lohegaon Wagoli Road, Opposite Yojna Poultry Farm, Lohegaon, Pune – Maharashtra",
  gst_number: "27AABCU9603R1ZM",
  upi_id: "7875732006",
  account_name: "Rakhi",
  default_lunch_rate: 60,
  default_dinner_rate: 60,
  default_extra_rate: 70,
  billing_cycle_day: 1,
  due_days_after_issue: 7,
  timezone: "Asia/Kolkata",
  currency: "INR",
  date_format: "DD MMM YYYY",
  updated_at: new Date().toISOString(),
};

// Production Seed: 0 dummy/trial customers
export const initialCustomers: Customer[] = [];

export const initialSubscriptions: Subscription[] = [];

export const initialDeliveryRecords: DeliveryRecord[] = [];

export const initialInvoices: Invoice[] = [];

export const initialPayments: Payment[] = [];

export const initialNotifications: Notification[] = [];

export const initialAuditLogs: AuditLog[] = [];

export const initialHolidays: Holiday[] = [];
