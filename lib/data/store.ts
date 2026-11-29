import fs from "fs";
import path from "path";
import os from "os";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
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
  MealType,
  DeliveryStatus,
  DailyRegisterRow,
} from "@/types";
import {
  initialBusinessSettings,
  initialCustomers,
  initialSubscriptions,
  initialDeliveryRecords,
  initialInvoices,
  initialPayments,
  initialNotifications,
  initialAuditLogs,
  initialHolidays,
} from "./initialData";

export interface StoreData {
  settings: BusinessSettings;
  customers: Customer[];
  subscriptions: Subscription[];
  deliveryRecords: DeliveryRecord[];
  invoices: Invoice[];
  payments: Payment[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  holidays: Holiday[];
}

// Tier 1: Primary DB file path
const DB_FILE_PATH =
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join("/tmp", "store.json")
    : path.join(process.cwd(), "data", "store.json");

// Tier 2: Backup DB file path (workspace mirrored backup)
const BACKUP_FILE_PATH =
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join("/tmp", "store.backup.json")
    : path.join(process.cwd(), "data", "store.backup.json");

// Tier 3: Safe system temp folder outside OneDrive (immune to OneDrive sync locks)
const SAFE_DIR = path.join(os.tmpdir(), "thuso_tiffin");
const SAFE_FILE_PATH = path.join(SAFE_DIR, "store.json");

// Optional: Supabase cloud persistence client for Vercel & serverless deployments
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY;

let supabase: SupabaseClient | null = null;
if (supabaseUrl && supabaseKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseKey);
  } catch (e) {
    console.warn("Failed to initialize Supabase client:", e);
  }
}

// In-memory store cache
let memoryStore: StoreData | null = null;

/**
 * Safely reads and parses a JSON store file with retries to handle transient file locks
 * (such as Windows OneDrive sync or concurrent background operations).
 */
function readFileSafe(filePath: string, retries = 5, delayMs = 30): StoreData | null {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      if (fs.existsSync(filePath)) {
        const fileContent = fs.readFileSync(filePath, "utf-8");
        if (fileContent && fileContent.trim().length > 0) {
          const parsed = JSON.parse(fileContent);
          if (parsed && typeof parsed === "object" && Array.isArray(parsed.customers)) {
            return parsed;
          }
        }
      }
    } catch (err: any) {
      if (attempt < retries) {
        // Synchronous pause to allow file locks to release
        const start = Date.now();
        while (Date.now() - start < delayMs) {}
      }
    }
  }
  return null;
}

/**
 * Safely writes a JSON store file using atomic write (.tmp -> rename) with retries.
 */
function writeFileSafe(filePath: string, data: StoreData, retries = 5, delayMs = 40): boolean {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch {}

  const jsonString = JSON.stringify(data, null, 2);
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      // 1. Write to temporary file
      fs.writeFileSync(tmpPath, jsonString, "utf-8");

      // 2. Safely replace destination
      try {
        fs.renameSync(tmpPath, filePath);
      } catch (renameErr) {
        // Fallback on Windows if destination file is briefly held by OneDrive
        fs.copyFileSync(tmpPath, filePath);
        try {
          fs.unlinkSync(tmpPath);
        } catch {}
      }
      return true;
    } catch (err: any) {
      if (attempt === retries) {
        console.error(`Failed to write store to ${filePath} after ${retries} attempts:`, err?.message || err);
      } else {
        const start = Date.now();
        while (Date.now() - start < delayMs) {}
      }
    }
  }
  return false;
}

/**
 * Loads the current store data using a multi-tier fault-tolerant strategy:
 * Tier 1: Primary store.json (with retry for locks)
 * Tier 2: Mirrored backup store.backup.json
 * Tier 3: Safe local directory outside OneDrive (~/.thuso_tiffin/store.json)
 * Tier 4: Active in-memory cache
 * Tier 5: Clean initial seed data (NEVER overwrites an existing locked file!)
 */
function loadStore(): StoreData {
  // Tier 1: Primary DB file
  const primaryData = readFileSafe(DB_FILE_PATH);
  if (primaryData) {
    if (!memoryStore || primaryData.customers.length >= (memoryStore.customers?.length || 0)) {
      memoryStore = primaryData;
      return memoryStore;
    }
  }

  // Tier 2: Workspace Backup DB file
  const backupData = readFileSafe(BACKUP_FILE_PATH);
  if (backupData && (!memoryStore || backupData.customers.length >= (memoryStore.customers?.length || 0))) {
    memoryStore = backupData;
    writeFileSafe(DB_FILE_PATH, backupData); // self-heal primary
    return memoryStore;
  }

  // Tier 3: Safe local folder outside OneDrive
  const safeData = readFileSafe(SAFE_FILE_PATH);
  if (safeData && (!memoryStore || safeData.customers.length >= (memoryStore.customers?.length || 0))) {
    memoryStore = safeData;
    writeFileSafe(DB_FILE_PATH, safeData);
    writeFileSafe(BACKUP_FILE_PATH, safeData);
    return memoryStore;
  }

  // Tier 4: Existing in-memory cache
  if (memoryStore && Array.isArray(memoryStore.customers)) {
    return memoryStore;
  }

  // Tier 5: Clean seed initialization (only if NO database exists anywhere)
  memoryStore = {
    settings: initialBusinessSettings,
    customers: initialCustomers,
    subscriptions: initialSubscriptions,
    deliveryRecords: initialDeliveryRecords,
    invoices: initialInvoices,
    payments: initialPayments,
    notifications: initialNotifications,
    auditLogs: initialAuditLogs,
    holidays: initialHolidays,
  };

  // Only write seed if DB_FILE_PATH does NOT exist at all (never overwrite locked real files!)
  if (!fs.existsSync(DB_FILE_PATH)) {
    saveStore(memoryStore);
  }

  return memoryStore;
}

/**
 * Persists store data across all tiers atomically.
 */
function saveStore(data: StoreData) {
  memoryStore = data;

  // 1. Primary DB file
  writeFileSafe(DB_FILE_PATH, data);

  // 2. Backup file inside workspace (self-healing)
  writeFileSafe(BACKUP_FILE_PATH, data);

  // 3. Safe local directory outside OneDrive (immune to OneDrive sync locks)
  try {
    writeFileSafe(SAFE_FILE_PATH, data);
  } catch {}

  // 4. Cloud sync to Supabase if configured (for Vercel & serverless)
  if (supabase) {
    Promise.resolve(
      supabase
        .from("thuso_store")
        .upsert({ id: "main", data, updated_at: new Date().toISOString() })
    )
      .then((res: any) => {
        if (res?.error) console.warn("Supabase cloud sync warning:", res.error.message);
      })
      .catch((err: any) => console.warn("Supabase cloud sync failed:", err));
  }
}

/**
 * Retrieves the raw store data for full backup export.
 */
export function getRawStoreData(): StoreData {
  return loadStore();
}

/**
 * Restores the database from an imported backup file.
 */
export function restoreStoreData(data: StoreData): StoreData {
  saveStore(data);
  return data;
}

/**
 * Returns database health and persistence metrics for the Admin Settings UI.
 */
export function getDatabaseHealth() {
  const store = loadStore();
  return {
    isCloudSyncActive: !!supabase,
    primaryPath: DB_FILE_PATH,
    backupPath: BACKUP_FILE_PATH,
    safeLocalPath: SAFE_FILE_PATH,
    counts: {
      customers: store.customers.length,
      subscriptions: store.subscriptions.length,
      deliveries: store.deliveryRecords.length,
      invoices: store.invoices.length,
      payments: store.payments.length,
    },
    lastUpdated: store.settings.updated_at,
  };
}

// ----------------------------------------------------------------------
// BUSINESS SETTINGS
// ----------------------------------------------------------------------
export function getBusinessSettings(): BusinessSettings {
  const store = loadStore();
  return store.settings;
}

export function updateBusinessSettings(updates: Partial<BusinessSettings>): BusinessSettings {
  const store = loadStore();
  store.settings = {
    ...store.settings,
    ...updates,
    updated_at: new Date().toISOString(),
  };
  saveStore(store);
  return store.settings;
}

// ----------------------------------------------------------------------
// CUSTOMERS
// ----------------------------------------------------------------------
export function getCustomers(filter?: { status?: string; query?: string }): Customer[] {
  const store = loadStore();
  let list = [...store.customers];

  if (filter?.status && filter.status !== "all") {
    list = list.filter((c) => c.status === filter.status);
  }

  if (filter?.query && filter.query.trim()) {
    const q = filter.query.toLowerCase().trim();
    list = list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.customer_number.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.company && c.company.toLowerCase().includes(q))
    );
  }

  return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getCustomerById(id: string): Customer | null {
  const store = loadStore();
  return store.customers.find((c) => c.id === id) || null;
}

export function createCustomer(data: {
  name: string;
  phone: string;
  email?: string;
  address: string;
  company?: string;
  delivery_notes?: string;
  plan_name?: string;
  meals?: "lunch" | "dinner" | "both";
  schedule?: "daily" | "weekdays" | "custom";
  lunch_rate?: number;
  dinner_rate?: number;
  extra_meal_rate?: number;
}): { customer: Customer; subscription: Subscription } {
  const store = loadStore();
  const maxNumber = store.customers.reduce((max, c) => {
    const match = c.customer_number?.match(/THU-(\d+)/);
    if (match) {
      const num = parseInt(match[1], 10);
      return num > max ? num : max;
    }
    return max;
  }, 0);
  const nextNum = maxNumber + 1;
  const custNumber = `THU-${nextNum.toString().padStart(3, "0")}`;
  const now = new Date().toISOString();
  const todayStr = now.slice(0, 10);

  const customerId = `cust-${Date.now()}`;
  const customer: Customer = {
    id: customerId,
    customer_number: custNumber,
    name: data.name,
    phone: data.phone,
    password: (data as any).password || data.phone.replace(/[^0-9]/g, "") || "123456",
    email: data.email || "",
    address: data.address,
    company: data.company || "",
    delivery_notes: data.delivery_notes || "",
    status: "active",
    join_date: todayStr,
    created_at: now,
    updated_at: now,
  };

  const settings = store.settings;
  const subscriptionId = `sub-${Date.now()}`;
  const subscription: Subscription = {
    id: subscriptionId,
    customer_id: customerId,
    plan_name: data.plan_name || "Standard Meal Plan",
    meals: data.meals || "both",
    schedule: data.schedule || "daily",
    billing_type: "per_tiffin",
    monthly_rate: 0,
    lunch_rate: data.lunch_rate ?? settings.default_lunch_rate,
    dinner_rate: data.dinner_rate ?? settings.default_dinner_rate,
    extra_meal_rate: data.extra_meal_rate ?? settings.default_extra_rate,
    start_date: todayStr,
    status: "active",
    notes: "Auto-created subscription on registration",
    created_at: now,
    updated_at: now,
  };

  store.customers.push(customer);
  store.subscriptions.push(subscription);

  // Audit log
  logAudit({
    actor_email: "admin@thusotiffin.com",
    action: "create_customer",
    record_type: "customer",
    record_id: customer.id,
    new_values: customer,
  });

  saveStore(store);
  return { customer, subscription };
}

export function updateCustomer(
  id: string,
  updates: Partial<Customer>
): Customer | null {
  const store = loadStore();
  const index = store.customers.findIndex((c) => c.id === id);
  if (index === -1) return null;

  const previous = { ...store.customers[index] };
  store.customers[index] = {
    ...store.customers[index],
    ...updates,
    updated_at: new Date().toISOString(),
  };

  logAudit({
    actor_email: "admin@thusotiffin.com",
    action: "update_customer",
    record_type: "customer",
    record_id: id,
    previous_values: previous,
    new_values: store.customers[index],
  });

  saveStore(store);
  return store.customers[index];
}

export function deleteCustomer(id: string): boolean {
  const store = loadStore();
  const index = store.customers.findIndex((c) => c.id === id);
  if (index === -1) return false;

  const deletedCustomer = store.customers[index];
  store.customers.splice(index, 1);

  // 1. Clean up associated subscriptions
  store.subscriptions = store.subscriptions.filter((s) => s.customer_id !== id);

  // 2. Clean up associated deliveries
  store.deliveryRecords = store.deliveryRecords.filter((d) => d.customer_id !== id);

  // 3. Clean up associated invoices
  store.invoices = store.invoices.filter((inv) => inv.customer_id !== id);

  // 4. Clean up associated payments
  store.payments = store.payments.filter((p) => p.customer_id !== id);

  // 5. Clean up associated notifications
  store.notifications = store.notifications.filter((n) => n.customer_id !== id);

  logAudit({
    actor_email: "admin@thusotiffin.com",
    action: "delete_customer",
    record_type: "customer",
    record_id: id,
    previous_values: deletedCustomer,
    new_values: undefined,
  });

  saveStore(store);
  return true;
}

// ----------------------------------------------------------------------
// SUBSCRIPTIONS
// ----------------------------------------------------------------------
export function getSubscriptionByCustomerId(customerId: string): Subscription | null {
  const store = loadStore();
  return store.subscriptions.find((s) => s.customer_id === customerId && s.status === "active") ||
    store.subscriptions.find((s) => s.customer_id === customerId) ||
    null;
}

export function updateSubscription(
  id: string,
  updates: Partial<Subscription>
): Subscription | null {
  const store = loadStore();
  const index = store.subscriptions.findIndex((s) => s.id === id);
  if (index === -1) return null;

  const previous = { ...store.subscriptions[index] };
  store.subscriptions[index] = {
    ...store.subscriptions[index],
    ...updates,
    updated_at: new Date().toISOString(),
  };

  logAudit({
    actor_email: "admin@thusotiffin.com",
    action: "update_subscription",
    record_type: "subscription",
    record_id: id,
    previous_values: previous,
    new_values: store.subscriptions[index],
  });

  saveStore(store);
  return store.subscriptions[index];
}

// ----------------------------------------------------------------------
// DAILY REGISTER (HIGHEST OPERATIONAL PRIORITY)
// ----------------------------------------------------------------------
export function getDailyRegister(
  dateStr: string,
  mealType: MealType
): {
  rows: DailyRegisterRow[];
  counts: Record<DeliveryStatus | "total" | "kitchenTotal", number>;
  mealDate: string;
  mealType: MealType;
} {
  const store = loadStore();
  const activeCustomers = store.customers.filter((c) => c.status === "active");

  const counts: Record<DeliveryStatus | "total" | "kitchenTotal", number> = {
    scheduled: 0,
    delivered: 0,
    not_taken: 0,
    cancelled: 0,
    extra: 0,
    pending: 0,
    ordered: 0,
    no_meal: 0,
    total: 0,
    kitchenTotal: 0,
  };

  const rows: DailyRegisterRow[] = [];

  for (const customer of activeCustomers) {
    const sub = store.subscriptions.find(
      (s) => s.customer_id === customer.id && s.status === "active"
    ) || {
      id: `sub-default-${customer.id}`,
      customer_id: customer.id,
      plan_name: "Daily Flexible Tiffin",
      meals: "both",
      schedule: "daily",
      billing_type: "per_tiffin",
      monthly_rate: 0,
      lunch_rate: 60,
      dinner_rate: 60,
      extra_meal_rate: 70,
      start_date: customer.join_date,
      status: "active",
      created_at: customer.created_at,
      updated_at: customer.updated_at,
    } as Subscription;

    // Existing delivery record for this customer/date/meal
    const record = store.deliveryRecords.find(
      (r) =>
        r.customer_id === customer.id &&
        r.delivery_date === dateStr &&
        r.meal_type === mealType
    );

    let effectiveStatus: DeliveryStatus = "pending";
    let quantity = 1;
    let price = mealType === "lunch" ? sub.lunch_rate : sub.dinner_rate;

    if (record) {
      effectiveStatus = record.status;
      quantity = record.quantity;
      price = record.price;
    }

    counts[effectiveStatus] = (counts[effectiveStatus] || 0) + 1;
    counts.total += 1;

    // If ordered, delivered, or extra: count toward kitchen cooking total
    if (effectiveStatus === "ordered" || effectiveStatus === "delivered" || effectiveStatus === "extra") {
      counts.kitchenTotal += (quantity || 1);
    }

    rows.push({
      customer,
      subscription: sub,
      deliveryRecord: record,
      effectiveStatus,
      effectivePrice: price,
      quantity,
    });
  }

  return {
    rows,
    counts,
    mealDate: dateStr,
    mealType,
  };
}

export function updateDeliveryRecord(params: {
  customerId: string;
  dateStr: string;
  mealType: MealType;
  status: DeliveryStatus;
  quantity?: number;
  price?: number;
  notes?: string;
  updatedBy?: string;
}): DeliveryRecord {
  const store = loadStore();
  const { customerId, dateStr, mealType, status, quantity, price, notes } = params;

  const sub = store.subscriptions.find((s) => s.customer_id === customerId);
  const defaultPrice = mealType === "lunch" ? sub?.lunch_rate || 60 : sub?.dinner_rate || 60;
  
  const isNoMeal = status === "no_meal" || status === "cancelled";
  const finalQuantity = isNoMeal ? 0 : (quantity !== undefined ? quantity : 1);
  const finalPrice = isNoMeal ? 0 : (price !== undefined ? price : status === "extra" ? (sub?.extra_meal_rate || 70) : defaultPrice);

  const existingIndex = store.deliveryRecords.findIndex(
    (r) =>
      r.customer_id === customerId &&
      r.delivery_date === dateStr &&
      r.meal_type === mealType
  );

  const now = new Date().toISOString();
  let updatedRecord: DeliveryRecord;

  if (existingIndex >= 0) {
    const previous = { ...store.deliveryRecords[existingIndex] };
    store.deliveryRecords[existingIndex] = {
      ...store.deliveryRecords[existingIndex],
      status,
      quantity: finalQuantity,
      price: finalPrice,
      notes: notes !== undefined ? notes : store.deliveryRecords[existingIndex].notes,
      updated_by: params.updatedBy || "admin",
      updated_at: now,
    };
    updatedRecord = store.deliveryRecords[existingIndex];

    logAudit({
      actor_email: params.updatedBy || "admin@thusotiffin.com",
      action: "update_delivery_status",
      record_type: "delivery_record",
      record_id: updatedRecord.id,
      previous_values: previous,
      new_values: updatedRecord,
    });
  } else {
    updatedRecord = {
      id: `del-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      customer_id: customerId,
      subscription_id: sub?.id,
      delivery_date: dateStr,
      meal_type: mealType,
      status,
      quantity: finalQuantity,
      price: finalPrice,
      notes: notes || "",
      updated_by: params.updatedBy || "admin",
      created_at: now,
      updated_at: now,
    };
    store.deliveryRecords.push(updatedRecord);

    logAudit({
      actor_email: params.updatedBy || "admin@thusotiffin.com",
      action: "create_delivery_record",
      record_type: "delivery_record",
      record_id: updatedRecord.id,
      new_values: updatedRecord,
    });
  }

  // If marked delivered, send notification
  if (status === "delivered") {
    addNotification({
      customer_id: customerId,
      title: `${mealType === "lunch" ? "Lunch" : "Dinner"} Tiffin Delivered`,
      message: `Your ${mealType} meal has been marked delivered for ${dateStr}. Enjoy your meal!`,
      type: "delivery",
    });
  }

  saveStore(store);
  return updatedRecord;
}

export function bulkUpdateDeliveries(params: {
  dateStr: string;
  mealType: MealType;
  customerIds: string[];
  status: DeliveryStatus;
  updatedBy?: string;
}): number {
  for (const custId of params.customerIds) {
    updateDeliveryRecord({
      customerId: custId,
      dateStr: params.dateStr,
      mealType: params.mealType,
      status: params.status,
      updatedBy: params.updatedBy,
    });
  }
  return params.customerIds.length;
}

// ----------------------------------------------------------------------
// CUSTOMER CALENDAR & HISTORY
// ----------------------------------------------------------------------
export function getCustomerCalendar(
  customerId: string,
  year: number,
  month: number // 1-12
) {
  const store = loadStore();
  const sub = store.subscriptions.find((s) => s.customer_id === customerId);
  const customer = store.customers.find((c) => c.id === customerId);

  const monthStr = month < 10 ? `0${month}` : `${month}`;
  const prefix = `${year}-${monthStr}`;

  const records = store.deliveryRecords.filter(
    (r) => r.customer_id === customerId && r.delivery_date.startsWith(prefix)
  );

  const daysInMonth = new Date(year, month, 0).getDate();
  const days = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = d < 10 ? `0${d}` : `${d}`;
    const dateStr = `${year}-${monthStr}-${dStr}`;
    const dateObj = new Date(year, month - 1, d);
    const dayOfWeek = dateObj.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    const lunchRecord = records.find((r) => r.delivery_date === dateStr && r.meal_type === "lunch");
    const dinnerRecord = records.find((r) => r.delivery_date === dateStr && r.meal_type === "dinner");

    const isSubscribedLunch = sub && (sub.meals === "both" || sub.meals === "lunch") && !(sub.schedule === "weekdays" && isWeekend);
    const isSubscribedDinner = sub && (sub.meals === "both" || sub.meals === "dinner") && !(sub.schedule === "weekdays" && isWeekend);

    days.push({
      date: dateStr,
      day: d,
      dayOfWeek,
      lunch: lunchRecord || (isSubscribedLunch ? { status: "scheduled", price: sub?.lunch_rate || 60, quantity: 1 } : null),
      dinner: dinnerRecord || (isSubscribedDinner ? { status: "scheduled", price: sub?.dinner_rate || 60, quantity: 1 } : null),
    });
  }

  // Summary counts for this month
  const lunchDelivered = records.filter((r) => r.meal_type === "lunch" && (r.status === "delivered" || r.status === "ordered" || r.status === "extra")).length;
  const dinnerDelivered = records.filter((r) => r.meal_type === "dinner" && (r.status === "delivered" || r.status === "ordered" || r.status === "extra")).length;
  const extraCount = records.filter((r) => r.status === "extra").length;
  const cancelledCount = records.filter((r) => r.status === "cancelled" || r.status === "no_meal").length;
  const totalBillable = records
    .filter((r) => r.status === "delivered" || r.status === "ordered" || r.status === "extra")
    .reduce((sum, r) => sum + r.price * (r.quantity || 1), 0);

  return {
    customer,
    subscription: sub,
    year,
    month,
    days,
    summary: {
      lunchDelivered,
      dinnerDelivered,
      totalMeals: lunchDelivered + dinnerDelivered,
      extraCount,
      cancelledCount,
      totalBillable,
    },
  };
}

// ----------------------------------------------------------------------
// INVOICES & BILLING ENGINE
// ----------------------------------------------------------------------
export function getInvoices(filter?: { customerId?: string; status?: string }): Invoice[] {
  const store = loadStore();
  let list = [...store.invoices];

  if (filter?.customerId) {
    list = list.filter((inv) => inv.customer_id === filter.customerId);
  }
  if (filter?.status && filter.status !== "all") {
    list = list.filter((inv) => inv.status === filter.status);
  }

  return list
    .map((inv) => ({
      ...inv,
      customer: store.customers.find((c) => c.id === inv.customer_id),
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function getInvoiceById(id: string): Invoice | null {
  const store = loadStore();
  const invoice = store.invoices.find((inv) => inv.id === id);
  if (!invoice) return null;

  return {
    ...invoice,
    customer: store.customers.find((c) => c.id === invoice.customer_id),
  };
}

export function generateInvoice(params: {
  customerId: string;
  billingMonth: string; // "YYYY-MM"
  orderType?: string;
  discount?: number;
  deliveryCharges?: number;
  gstPercent?: number;
  advancePaid?: number;
  customItems?: Array<{ description: string; quantity: number; unit?: string; unit_price: number }>;
  notes?: string;
}): Invoice {
  const store = loadStore();
  const {
    customerId,
    billingMonth,
    orderType,
    discount = 0,
    deliveryCharges = 0,
    gstPercent = 0,
    advancePaid = 0,
    customItems = [],
    notes,
  } = params;

  const customer = store.customers.find((c) => c.id === customerId);
  if (!customer) throw new Error("Customer not found");

  const sub = store.subscriptions.find((s) => s.customer_id === customerId);
  const [yearStr, monthStr] = billingMonth.split("-");
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10);
  const daysInMonth = new Date(year, month, 0).getDate();

  const periodStart = `${billingMonth}-01`;
  const periodEnd = `${billingMonth}-${daysInMonth < 10 ? `0${daysInMonth}` : daysInMonth}`;

  // Find all billable delivery records for this month
  const records = store.deliveryRecords.filter(
    (r) =>
      r.customer_id === customerId &&
      r.delivery_date >= periodStart &&
      r.delivery_date <= periodEnd &&
      (r.status === "delivered" || r.status === "ordered" || r.status === "extra")
  );

  const invoiceId = `inv-${Date.now()}`;
  const invNumber = `INV-${billingMonth.replace("-", "")}-${Math.floor(100 + Math.random() * 900)}`;

  const items: any[] = [];
  let totalAmount = 0;

  if (sub?.billing_type === "fixed_monthly") {
    const fixedRate = sub.monthly_rate || 3500;
    items.push({
      id: `item-${Date.now()}-fix`,
      invoice_id: invoiceId,
      description: `Monthly Tiffin Subscription (${sub.plan_name})`,
      quantity: 1,
      unit: "month",
      unit_price: fixedRate,
      amount: fixedRate,
      meal_type: "monthly_fee",
      created_at: new Date().toISOString(),
    });
    totalAmount += fixedRate;

    // Add extra meals
    const extraMeals = records.filter((r) => r.status === "extra");
    if (extraMeals.length > 0) {
      const extraRate = sub.extra_meal_rate || 70;
      const extraTotal = extraMeals.length * extraRate;
      items.push({
        id: `item-${Date.now()}-extra`,
        invoice_id: invoiceId,
        description: `Extra Guest Tiffins (${extraMeals.length} tiffins @ ₹${extraRate})`,
        quantity: extraMeals.length,
        unit: "pcs",
        unit_price: extraRate,
        amount: extraTotal,
        meal_type: "extra",
        created_at: new Date().toISOString(),
      });
      totalAmount += extraTotal;
    }
  } else {
    // Per tiffin billing
    const lunchRecords = records.filter((r) => r.meal_type === "lunch" && r.status !== "extra");
    const dinnerRecords = records.filter((r) => r.meal_type === "dinner" && r.status !== "extra");
    const extraRecords = records.filter((r) => r.status === "extra");

    if (lunchRecords.length > 0) {
      const rate = sub?.lunch_rate || 60;
      const total = lunchRecords.reduce((sum, r) => sum + r.price * r.quantity, 0);
      items.push({
        id: `item-${Date.now()}-lunch`,
        invoice_id: invoiceId,
        description: `Monthly Tiffin – Veg Thali (Lunch)`,
        quantity: lunchRecords.length,
        unit: "days",
        unit_price: rate,
        amount: total,
        meal_type: "lunch",
        created_at: new Date().toISOString(),
      });
      totalAmount += total;
    }

    if (dinnerRecords.length > 0) {
      const rate = sub?.dinner_rate || 60;
      const total = dinnerRecords.reduce((sum, r) => sum + r.price * r.quantity, 0);
      items.push({
        id: `item-${Date.now()}-dinner`,
        invoice_id: invoiceId,
        description: `Monthly Tiffin – Dinner (Veg)`,
        quantity: dinnerRecords.length,
        unit: "days",
        unit_price: rate,
        amount: total,
        meal_type: "dinner",
        created_at: new Date().toISOString(),
      });
      totalAmount += total;
    }

    if (extraRecords.length > 0) {
      const rate = sub?.extra_meal_rate || 70;
      const total = extraRecords.reduce((sum, r) => sum + r.price * r.quantity, 0);
      items.push({
        id: `item-${Date.now()}-extra`,
        invoice_id: invoiceId,
        description: `Extra Roti / Chapati / Add-on Meals`,
        quantity: extraRecords.length,
        unit: "pcs",
        unit_price: rate,
        amount: total,
        meal_type: "extra",
        created_at: new Date().toISOString(),
      });
      totalAmount += total;
    }
  }

  // Add any custom items (e.g. catering, sweets, snacks)
  if (customItems && customItems.length > 0) {
    customItems.forEach((ci, idx) => {
      const amount = (ci.quantity || 1) * (ci.unit_price || 0);
      items.push({
        id: `item-${Date.now()}-c${idx}`,
        invoice_id: invoiceId,
        description: ci.description,
        quantity: ci.quantity,
        unit: ci.unit || "pcs",
        unit_price: ci.unit_price,
        amount,
        meal_type: "extra",
        created_at: new Date().toISOString(),
      });
      totalAmount += amount;
    });
  }

  const subtotal = totalAmount;
  let finalTotal = subtotal;

  if (discount > 0) {
    items.push({
      id: `item-${Date.now()}-disc`,
      invoice_id: invoiceId,
      description: "Discount / Loyalty Adjustment",
      quantity: 1,
      unit: "disc",
      unit_price: -discount,
      amount: -discount,
      meal_type: "discount",
      created_at: new Date().toISOString(),
    });
    finalTotal -= discount;
  }

  if (deliveryCharges > 0) {
    finalTotal += deliveryCharges;
  }

  const gstAmount = gstPercent > 0 ? (finalTotal * gstPercent) / 100 : 0;
  finalTotal += gstAmount;

  const totalAmountCalculated = Math.round(finalTotal * 100) / 100;
  const advancePaidAmount = Math.min(advancePaid, totalAmountCalculated);
  const balanceDue = Math.max(0, Math.round((totalAmountCalculated - advancePaidAmount) * 100) / 100);

  // Calculate due date (7 days after today)
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + 7);
  const dueDateStr = dueDate.toISOString().slice(0, 10);

  const determinedOrderType =
    orderType ||
    (customItems && customItems.length > 0
      ? "Tiffin + Catering"
      : sub?.billing_type === "fixed_monthly"
      ? "Monthly Subscription"
      : "Daily Tiffin");

  const invoice: Invoice = {
    id: invoiceId,
    customer_id: customerId,
    invoice_number: invNumber,
    billing_month: billingMonth,
    period_start: periodStart,
    period_end: periodEnd,
    order_type: determinedOrderType,
    subtotal: subtotal,
    discount_amount: discount > 0 ? discount : undefined,
    delivery_charges: deliveryCharges > 0 ? deliveryCharges : undefined,
    gst_amount: gstAmount > 0 ? Math.round(gstAmount * 100) / 100 : undefined,
    total_amount: totalAmountCalculated,
    paid_amount: advancePaidAmount,
    advance_paid: advancePaidAmount > 0 ? advancePaidAmount : undefined,
    balance_due: balanceDue,
    status: balanceDue === 0 ? "paid" : advancePaidAmount > 0 ? "partially_paid" : "issued",
    due_date: dueDateStr,
    notes: notes || `Invoice for ${customer.name} - ${billingMonth}`,
    items,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  store.invoices.push(invoice);

  // Notify customer
  addNotification({
    customer_id: customerId,
    title: `New Invoice Issued (${invNumber})`,
    message: `Your monthly meal bill for ${billingMonth} of ₹${invoice.total_amount} is ready. Due by ${invoice.due_date}.`,
    type: "invoice",
  });

  logAudit({
    actor_email: "admin@thusotiffin.com",
    action: "generate_invoice",
    record_type: "invoice",
    record_id: invoice.id,
    new_values: invoice,
  });

  saveStore(store);
  return { ...invoice, customer };
}

// ----------------------------------------------------------------------
// PAYMENTS
// ----------------------------------------------------------------------
export function getPayments(filter?: { customerId?: string }): Payment[] {
  const store = loadStore();
  let list = [...store.payments];

  if (filter?.customerId) {
    list = list.filter((p) => p.customer_id === filter.customerId);
  }

  return list
    .map((p) => ({
      ...p,
      customer: store.customers.find((c) => c.id === p.customer_id),
      invoice: store.invoices.find((inv) => inv.id === p.invoice_id),
    }))
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date));
}

export function recordPayment(params: {
  customerId: string;
  invoiceId?: string;
  amount: number;
  paymentMethod: any;
  transactionId?: string;
  notes?: string;
}): Payment {
  const store = loadStore();
  const { customerId, invoiceId, amount, paymentMethod, transactionId, notes } = params;

  const paymentId = `pay-${Date.now()}`;
  const receiptNum = `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();

  const payment: Payment = {
    id: paymentId,
    customer_id: customerId,
    invoice_id: invoiceId,
    amount,
    payment_method: paymentMethod,
    transaction_id: transactionId || `TXN-${Date.now()}`,
    status: "completed",
    payment_date: now,
    receipt_number: receiptNum,
    notes: notes || "",
    created_at: now,
  };

  store.payments.push(payment);

  // If tied to an invoice, update invoice paid amount and status
  if (invoiceId) {
    const invIndex = store.invoices.findIndex((inv) => inv.id === invoiceId);
    if (invIndex >= 0) {
      const inv = store.invoices[invIndex];
      const newPaid = inv.paid_amount + amount;
      const newBalance = Math.max(0, inv.total_amount - newPaid);
      const newStatus =
        newBalance === 0
          ? "paid"
          : newPaid > 0
          ? "partially_paid"
          : inv.status;

      store.invoices[invIndex] = {
        ...inv,
        paid_amount: newPaid,
        balance_due: newBalance,
        status: newStatus,
        updated_at: now,
      };
    }
  }

  // Add customer notification
  addNotification({
    customer_id: customerId,
    title: "Payment Received Successfully",
    message: `Payment of ₹${amount} received with receipt ${receiptNum}. Thank you!`,
    type: "payment",
  });

  logAudit({
    actor_email: "admin@thusotiffin.com",
    action: "record_payment",
    record_type: "payment",
    record_id: payment.id,
    new_values: payment,
  });

  saveStore(store);
  return {
    ...payment,
    customer: store.customers.find((c) => c.id === customerId),
  };
}

// ----------------------------------------------------------------------
// NOTIFICATIONS & AUDIT LOGS
// ----------------------------------------------------------------------
export function getNotifications(customerId?: string): Notification[] {
  const store = loadStore();
  let list = [...store.notifications];
  if (customerId) {
    list = list.filter((n) => n.customer_id === customerId);
  }
  return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export function addNotification(params: {
  customer_id: string;
  title: string;
  message: string;
  type: any;
}): Notification {
  const store = loadStore();
  const notif: Notification = {
    id: `notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    customer_id: params.customer_id,
    title: params.title,
    message: params.message,
    type: params.type,
    is_read: false,
    created_at: new Date().toISOString(),
  };
  store.notifications.push(notif);
  saveStore(store);
  return notif;
}

export function markNotificationAsRead(id: string) {
  const store = loadStore();
  const notif = store.notifications.find((n) => n.id === id);
  if (notif) {
    notif.is_read = true;
    saveStore(store);
  }
}

export function getAuditLogs(): AuditLog[] {
  const store = loadStore();
  return [...store.auditLogs].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function logAudit(params: {
  actor_email: string;
  action: string;
  record_type: string;
  record_id?: string;
  previous_values?: Record<string, any>;
  new_values?: Record<string, any>;
}) {
  const store = loadStore();
  const log: AuditLog = {
    id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    actor_email: params.actor_email,
    action: params.action,
    record_type: params.record_type,
    record_id: params.record_id,
    previous_values: params.previous_values,
    new_values: params.new_values,
    created_at: new Date().toISOString(),
  };
  store.auditLogs.push(log);
}

// ----------------------------------------------------------------------
// DASHBOARD & REPORTS AGGREGATION
// ----------------------------------------------------------------------
export function getAdminDashboardStats() {
  const store = loadStore();
  const todayStr = "2026-11-29"; // current local system date

  const totalCustomers = store.customers.length;
  const activeCustomers = store.customers.filter((c) => c.status === "active").length;
  const newCustomersThisMonth = store.customers.filter((c) => c.join_date && c.join_date.startsWith("2026-11")).length;

  const todayDeliveries = store.deliveryRecords.filter((r) => r.delivery_date === todayStr);
  const lunchDelivered = todayDeliveries.filter((r) => r.meal_type === "lunch" && (r.status === "delivered" || r.status === "ordered" || r.status === "extra")).length;
  const lunchPending = todayDeliveries.filter((r) => r.meal_type === "lunch" && (r.status === "pending" || r.status === "scheduled")).length;
  const lunchNoMeal = todayDeliveries.filter((r) => r.meal_type === "lunch" && r.status === "no_meal").length;

  const dinnerDelivered = todayDeliveries.filter((r) => r.meal_type === "dinner" && (r.status === "delivered" || r.status === "ordered" || r.status === "extra")).length;
  const dinnerPending = todayDeliveries.filter((r) => r.meal_type === "dinner" && (r.status === "pending" || r.status === "scheduled")).length;
  const dinnerNoMeal = todayDeliveries.filter((r) => r.meal_type === "dinner" && r.status === "no_meal").length;

  const totalMealsDeliveredToday = lunchDelivered + dinnerDelivered;

  // Monthly financials for November
  const novInvoices = store.invoices.filter((inv) => inv.billing_month === "2026-11");
  const monthlyRevenue = novInvoices.reduce((sum, inv) => sum + inv.total_amount, 0);
  const collectedPayments = novInvoices.reduce((sum, inv) => sum + inv.paid_amount, 0);
  const pendingDues = novInvoices.reduce((sum, inv) => sum + inv.balance_due, 0);

  // Recent payments
  const recentPayments = store.payments
    .slice(-5)
    .reverse()
    .map((p) => ({
      ...p,
      customer: store.customers.find((c) => c.id === p.customer_id),
    }));

  return {
    totalCustomers,
    activeCustomers,
    newCustomersThisMonth,
    lunchDelivered,
    lunchPending,
    dinnerDelivered,
    dinnerPending,
    totalMealsDeliveredToday,
    monthlyRevenue,
    collectedPayments,
    pendingDues,
    recentPayments,
  };
}

// ----------------------------------------------------------------------
// AUTHENTICATION & CREDENTIALS
// ----------------------------------------------------------------------
export function validateLogin(phone: string, password: string): {
  success: boolean;
  error?: string;
  session?: {
    userId: string;
    role: "admin" | "customer";
    phone: string;
    name: string;
    customerId?: string;
  };
} {
  const store = loadStore();
  const cleanPhone = phone.replace(/[^0-9]/g, "");

  // 1. Business / Admin Login check
  // User ID / Phone: 7875732006, Password: yasht007
  if (cleanPhone === "7875732006" && password === "yasht007") {
    return {
      success: true,
      session: {
        userId: "admin-01",
        role: "admin",
        phone: "7875732006",
        name: "Thuso Admin (Rakhi's Kitchen)",
      },
    };
  }

  // 2. Customer Login check
  const customer = store.customers.find((c) => {
    const cPhone = c.phone.replace(/[^0-9]/g, "");
    return (
      cPhone === cleanPhone ||
      (cleanPhone.length >= 10 && cPhone.slice(-10) === cleanPhone.slice(-10))
    );
  });

  if (!customer) {
    return {
      success: false,
      error: "No account found with this phone number. Please check or contact Thuso Kitchen.",
    };
  }

  // Check customer password (matches customer.password, or default to their phone number or initial seed)
  const expectedPassword =
    customer.password || customer.phone.replace(/[^0-9]/g, "").slice(-10) || "123456";

  if (password !== expectedPassword && password !== customer.phone.replace(/[^0-9]/g, "")) {
    return {
      success: false,
      error: "Incorrect password. If this is your first time, try your 10-digit mobile number.",
    };
  }

  return {
    success: true,
    session: {
      userId: customer.id,
      role: "customer",
      phone: customer.phone,
      name: customer.name,
      customerId: customer.id,
    },
  };
}

export function changeCustomerPassword(
  customerId: string,
  oldPass: string,
  newPass: string
): { success: boolean; error?: string } {
  const store = loadStore();
  const customer = store.customers.find((c) => c.id === customerId);
  if (!customer) {
    return { success: false, error: "Customer account not found" };
  }

  const currentPass =
    customer.password || customer.phone.replace(/[^0-9]/g, "").slice(-10) || "123456";

  if (oldPass && oldPass !== currentPass && oldPass !== customer.phone.replace(/[^0-9]/g, "")) {
    return { success: false, error: "Current password does not match" };
  }

  if (!newPass || newPass.trim().length < 4) {
    return { success: false, error: "New password must be at least 4 characters" };
  }

  customer.password = newPass.trim();
  customer.updated_at = new Date().toISOString();
  saveStore(store);

  return { success: true };
}

