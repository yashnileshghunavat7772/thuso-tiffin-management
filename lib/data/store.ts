import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  computeBillingPeriod,
  computeDueDateIso,
  formatBillingCycleLabel,
  normalizeBillingCycle,
  normalizeBillingCycleDay,
  normalizePaymentTermsDays,
} from "@/lib/billingCycle";
import {
  Customer,
  CustomerType,
  BillingCycleType,
  Provider,
  ProviderStatus,
  ProviderWithStats,
  DEFAULT_PROVIDER_ID,
  MenuCategory,
  UniversalMenuItem,
  CorporateMenuItem,
  DailyMenuOption,
  Subscription,
  DeliveryRecord,
  Invoice,
  InvoiceItem,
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
import { getTodayDateIST } from "@/lib/utils";

export interface StoreData {
  settings: BusinessSettings;
  providers?: Provider[];
  providerSettings?: Record<string, BusinessSettings>;
  customers: Customer[];
  subscriptions: Subscription[];
  deliveryRecords: DeliveryRecord[];
  invoices: Invoice[];
  payments: Payment[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  holidays: Holiday[];
  universalMenu?: UniversalMenuItem[];
  corporateMenu?: CorporateMenuItem[];
}

function hashProviderPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return `scrypt:${salt}:${hash}`;
}

function verifyProviderPassword(password: string, stored?: string | null): boolean {
  if (!stored || !password) return false;
  if (stored.startsWith("scrypt:")) {
    const parts = stored.split(":");
    if (parts.length !== 3) return false;
    const [, salt, hex] = parts;
    try {
      const derived = crypto.scryptSync(password, salt, 32);
      const expected = Buffer.from(hex, "hex");
      if (derived.length !== expected.length) return false;
      return crypto.timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }
  return password === stored;
}

function createDefaultThusoProvider(): Provider {
  const now = new Date().toISOString();
  return {
    id: DEFAULT_PROVIDER_ID,
    business_name: "Thuso – Rakhi's Kitchen",
    owner_name: "Chef Rakhi",
    phone: "7875732006",
    email: "care@thusotiffin.com",
    password: hashProviderPassword("yasht007"),
    address: "Green Park, Lohegaon Wagholi Rd, Opp. Yojna Poultry Farm, Lohegaon, Pune",
    city: "Pune",
    status: "active",
    is_super_admin: true,
    created_at: now,
    updated_at: now,
  };
}

function sanitizeProvider(p: Provider): Provider {
  const { password: _omitted, ...safe } = p;
  return safe;
}

function makeDefaultProviderSettings(
  providerId: string,
  provider?: Partial<Provider> | null
): BusinessSettings {
  const isDefault = providerId === DEFAULT_PROVIDER_ID;
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    provider_id: providerId,
    business_name: provider?.business_name || (isDefault ? "Thuso – Rakhi's Kitchen" : "Thuso Partner Kitchen"),
    tagline: isDefault
      ? "Fresh, Pure & Nutritious Homemade Meals Daily"
      : "Fresh Homemade Tiffins & Meals",
    phone: provider?.phone || (isDefault ? "7875732006" : ""),
    alternate_phone: isDefault ? "7385843281" : "",
    email: provider?.email || (isDefault ? "care@thusotiffin.com" : ""),
    address:
      provider?.address ||
      (isDefault
        ? "Green Park, Lohegaon Wagholi Rd, Opp. Yojna Poultry Farm, Lohegaon, Pune"
        : provider?.city || ""),
    gst_number: isDefault ? "27AABCU9603R1ZM" : "",
    upi_id: provider?.phone || (isDefault ? "7875732006" : ""),
    account_name: provider?.owner_name || provider?.business_name || (isDefault ? "Rakhi (Thuso Kitchen)" : ""),
    default_lunch_rate: 60.0,
    default_dinner_rate: 60.0,
    default_extra_rate: 70.0,
    billing_cycle_day: 1,
    due_days_after_issue: 7,
    timezone: "Asia/Kolkata",
    currency: "INR",
    date_format: "DD MMM YYYY",
    updated_at: now,
  };
}

function normalizeLocalStore(data: StoreData): StoreData {
  if (!Array.isArray(data.providers)) {
    data.providers = [];
  }
  const hasDefault = data.providers.some((p) => p.id === DEFAULT_PROVIDER_ID);
  if (!hasDefault) {
    data.providers.unshift(createDefaultThusoProvider());
  }
  if (!data.providerSettings || typeof data.providerSettings !== "object") {
    data.providerSettings = {};
  }
  if (!data.providerSettings[DEFAULT_PROVIDER_ID]) {
    data.providerSettings[DEFAULT_PROVIDER_ID] = {
      ...data.settings,
      provider_id: DEFAULT_PROVIDER_ID,
    };
  }
  if (Array.isArray(data.customers)) {
    for (const c of data.customers) {
      if (!c.provider_id) c.provider_id = DEFAULT_PROVIDER_ID;
    }
  }
  if (!Array.isArray(data.universalMenu)) {
    data.universalMenu = [];
  }
  if (!Array.isArray(data.corporateMenu)) {
    data.corporateMenu = [];
  }
  return data;
}

// Local File Store Paths (Fallback exclusively for local offline development)
const DB_FILE_PATH =
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join("/tmp", "store.json")
    : path.join(process.cwd(), "data", "store.json");

const BACKUP_FILE_PATH =
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
    ? path.join("/tmp", "store.backup.json")
    : path.join(process.cwd(), "data", "store.backup.json");

const SAFE_DIR = path.join(os.tmpdir(), "thuso_tiffin");
const SAFE_FILE_PATH = path.join(SAFE_DIR, "store.json");

let localMemoryStore: StoreData | null = null;

function isValidUUID(str: string): boolean {
  if (!str || typeof str !== "string") return false;
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(str);
}

function ensureUUID(id?: string): string {
  if (id && isValidUUID(id)) return id;
  return crypto.randomUUID();
}

/**
 * Local file read fallback (for local dev only).
 */
function readLocalFileSafe(filePath: string): StoreData | null {
  try {
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, "utf-8");
      if (content && content.trim().length > 0) {
        const parsed = JSON.parse(content);
        if (parsed && typeof parsed === "object" && Array.isArray(parsed.customers)) {
          return parsed;
        }
      }
    }
  } catch { }
  return null;
}

/**
 * Local file write fallback (for local dev only).
 */
function writeLocalFileSafe(filePath: string, data: StoreData): boolean {
  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
    return true;
  } catch {
    return false;
  }
}

function loadLocalStore(): StoreData {
  const primary = readLocalFileSafe(DB_FILE_PATH);
  if (primary) {
    localMemoryStore = normalizeLocalStore(primary);
    return localMemoryStore;
  }
  const backup = readLocalFileSafe(BACKUP_FILE_PATH);
  if (backup) {
    localMemoryStore = normalizeLocalStore(backup);
    return localMemoryStore;
  }
  const safe = readLocalFileSafe(SAFE_FILE_PATH);
  if (safe) {
    localMemoryStore = normalizeLocalStore(safe);
    return localMemoryStore;
  }
  if (localMemoryStore) return normalizeLocalStore(localMemoryStore);

  localMemoryStore = normalizeLocalStore({
    settings: initialBusinessSettings,
    providers: [createDefaultThusoProvider()],
    providerSettings: {
      [DEFAULT_PROVIDER_ID]: {
        ...initialBusinessSettings,
        provider_id: DEFAULT_PROVIDER_ID,
      },
    },
    customers: initialCustomers.map((c) => ({ ...c, provider_id: DEFAULT_PROVIDER_ID })),
    subscriptions: initialSubscriptions,
    deliveryRecords: initialDeliveryRecords,
    invoices: initialInvoices,
    payments: initialPayments,
    notifications: initialNotifications,
    auditLogs: initialAuditLogs,
    holidays: initialHolidays,
  });
  return localMemoryStore;
}

function saveLocalStore(data: StoreData) {
  localMemoryStore = data;
  writeLocalFileSafe(DB_FILE_PATH, data);
  writeLocalFileSafe(BACKUP_FILE_PATH, data);
  try {
    writeLocalFileSafe(SAFE_FILE_PATH, data);
  } catch { }
}

/**
 * Helper to get the active Supabase client or verify database readiness.
 */
function getActiveSupabase() {
  const supabase = getSupabaseServerClient();
  if (!supabase) {
    if (process.env.VERCEL || process.env.NODE_ENV === "production") {
      throw new Error(
        "Production Supabase database connection missing! Ensure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set."
      );
    }
  }
  return supabase;
}

// ----------------------------------------------------------------------
// PROVIDERS (MULTI-TENANT TIFFIN SERVICE PROVIDERS)
// ----------------------------------------------------------------------
const MIGRATION_REQUIRED_MSG =
  "Database migration required: please run supabase/migrations/20261223000000_multi_tenant_providers.sql in your Supabase SQL Editor to enable multi-tenant providers.";

function isMissingMultiTenantSchemaError(err: any): boolean {
  const msg = String(err?.message || err || "").toLowerCase();
  const code = String(err?.code || "");
  return (
    code === "42703" ||
    code === "42P01" ||
    code === "PGRST204" ||
    code === "PGRST205" ||
    (msg.includes("provider_id") && msg.includes("does not exist")) ||
    (msg.includes("providers") && msg.includes("does not exist")) ||
    (msg.includes("could not find the table") && msg.includes("providers")) ||
    (msg.includes("could not find the") && msg.includes("provider_id"))
  );
}

export async function getProviders(): Promise<ProviderWithStats[]> {
  const todayStr = getTodayDateIST();
  const supabase = getActiveSupabase();

  let providers: Provider[] = [];
  let allCustomers: Customer[] = [];
  let allDeliveries: DeliveryRecord[] = [];
  let allInvoices: Invoice[] = [];

  if (supabase) {
    const [pRes, cRes, dRes, iRes] = await Promise.all([
      supabase.from("providers").select("*").order("created_at", { ascending: true }),
      supabase.from("customers").select("id, provider_id, status, company, customer_number"),
      supabase
        .from("delivery_records")
        .select("customer_id, status, quantity")
        .eq("delivery_date", todayStr),
      supabase.from("invoices").select("customer_id, total_amount, balance_due, status"),
    ]);

    if (pRes.error) {
      if (isMissingMultiTenantSchemaError(pRes.error)) {
        providers = [createDefaultThusoProvider()];
      } else {
        console.error("Supabase error in getProviders:", pRes.error);
        throw new Error(`Failed to load providers: ${pRes.error.message}`);
      }
    } else {
      providers = (pRes.data || []) as Provider[];
      if (!providers.some((p) => p.id === DEFAULT_PROVIDER_ID)) {
        providers.unshift(createDefaultThusoProvider());
      }
    }

    let rawCusts = cRes.data;
    if (cRes.error && isMissingMultiTenantSchemaError(cRes.error)) {
      const fb = await supabase
        .from("customers")
        .select("id, status, company, customer_number");
      rawCusts = fb.data as any;
    }
    allCustomers = ((rawCusts || []) as Customer[]).map((c) => ({
      ...c,
      provider_id: c.provider_id || DEFAULT_PROVIDER_ID,
    }));
    allDeliveries = ((dRes.data || []) as DeliveryRecord[]).map((d) => ({
      ...d,
      status: fromDbDeliveryStatus(d.status),
    }));
    allInvoices = (iRes.data || []) as Invoice[];
  } else {
    const store = loadLocalStore();
    providers = [...(store.providers || [])];
    allCustomers = store.customers.map((c) => ({
      ...c,
      provider_id: c.provider_id || DEFAULT_PROVIDER_ID,
    }));
    allDeliveries = store.deliveryRecords.filter((d) => d.delivery_date === todayStr);
    allInvoices = store.invoices;
  }

  return providers.map((p) => {
    const pCusts = allCustomers.filter(
      (c) =>
        (c.provider_id || DEFAULT_PROVIDER_ID) === p.id &&
        c.company !== "__SYSTEM_WALKIN__" &&
        !String(c.customer_number || "").startsWith("WALKIN-CAT")
    );
    const pCustIdSet = new Set(
      allCustomers
        .filter((c) => (c.provider_id || DEFAULT_PROVIDER_ID) === p.id)
        .map((c) => c.id)
    );
    const todayMeals = allDeliveries
      .filter((d) => pCustIdSet.has(d.customer_id) && isBillableDeliveryStatus(d.status))
      .reduce((sum, d) => sum + Math.max(1, Number(d.quantity) || 1), 0);
    const pInvoices = allInvoices.filter(
      (inv) => pCustIdSet.has(inv.customer_id) && inv.status !== "cancelled"
    );
    const totalRevenue = pInvoices.reduce(
      (sum, inv) => sum + Number(inv.total_amount || 0),
      0
    );
    const pendingDues = pInvoices.reduce(
      (sum, inv) => sum + Number(inv.balance_due || 0),
      0
    );

    return {
      ...sanitizeProvider(p),
      stats: {
        totalCustomers: pCusts.length,
        activeCustomers: pCusts.filter((c) => c.status === "active").length,
        todayMeals,
        totalInvoices: pInvoices.length,
        totalRevenue: Math.round(totalRevenue * 100) / 100,
        pendingDues: Math.round(pendingDues * 100) / 100,
      },
    };
  });
}

export async function getProviderById(id: string): Promise<Provider | null> {
  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("providers")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (error) return null;
    return data ? sanitizeProvider(data as Provider) : null;
  }

  const store = loadLocalStore();
  const found = (store.providers || []).find((p) => p.id === id);
  return found ? sanitizeProvider(found) : null;
}

export async function createProvider(data: {
  business_name: string;
  owner_name: string;
  phone: string;
  email?: string;
  password: string;
  address?: string;
  city?: string;
  status?: ProviderStatus;
}): Promise<Provider> {
  const businessName = (data.business_name || "").trim();
  const ownerName = (data.owner_name || "").trim();
  const cleanPhone = (data.phone || "").replace(/[^0-9]/g, "");
  const normalizedPhone = cleanPhone.length >= 10 ? cleanPhone.slice(-10) : cleanPhone;
  const email = (data.email || "").trim().toLowerCase();
  const password = (data.password || "").trim();

  if (!businessName) throw new Error("Business name is required.");
  if (!ownerName) throw new Error("Owner name is required.");
  if (normalizedPhone.length < 10) throw new Error("Please enter a valid 10-digit mobile number.");
  if (password.length < 4) throw new Error("Password must be at least 4 characters.");
  if (normalizedPhone === "7875732006") {
    throw new Error("This phone number is reserved for the Thuso Super Admin account.");
  }

  const now = new Date().toISOString();
  const id = `prov-${crypto.randomUUID().slice(0, 8)}`;
  const hashedPassword = hashProviderPassword(password);

  const newProvider: Provider = {
    id,
    business_name: businessName,
    owner_name: ownerName,
    phone: normalizedPhone,
    email: email || undefined,
    password: hashedPassword,
    address: (data.address || "").trim() || undefined,
    city: (data.city || "").trim() || undefined,
    status: data.status || "pending",
    is_super_admin: false,
    created_at: now,
    updated_at: now,
  };

  const defaultSettings = makeDefaultProviderSettings(id, newProvider);
  const supabase = getActiveSupabase();

  if (supabase) {
    const { data: existingList, error: existingErr } = await supabase
      .from("providers")
      .select("id, phone, email");
    if (existingErr && isMissingMultiTenantSchemaError(existingErr)) {
      throw new Error(MIGRATION_REQUIRED_MSG);
    }
    const duplicatePhone = (existingList || []).some(
      (p: any) => String(p.phone || "").replace(/[^0-9]/g, "").slice(-10) === normalizedPhone
    );
    if (duplicatePhone) {
      throw new Error("A tiffin provider with this mobile number already exists.");
    }

    const { error } = await supabase.from("providers").insert(newProvider);
    if (error) {
      if (isMissingMultiTenantSchemaError(error)) {
        throw new Error(MIGRATION_REQUIRED_MSG);
      }
      throw new Error(`Failed to register provider: ${error.message}`);
    }
    await supabase.from("business_settings").insert(defaultSettings);
    return sanitizeProvider(newProvider);
  }

  const store = loadLocalStore();
  const duplicateLocal = (store.providers || []).some(
    (p) => p.phone.replace(/[^0-9]/g, "").slice(-10) === normalizedPhone
  );
  if (duplicateLocal) {
    throw new Error("A tiffin provider with this mobile number already exists.");
  }

  store.providers!.push(newProvider);
  store.providerSettings![id] = defaultSettings;
  saveLocalStore(store);
  return sanitizeProvider(newProvider);
}

export async function updateProvider(
  id: string,
  updates: {
    business_name?: string;
    owner_name?: string;
    phone?: string;
    email?: string;
    password?: string;
    address?: string;
    city?: string;
    status?: ProviderStatus;
    rejection_reason?: string | null;
  }
): Promise<Provider | null> {
  if (
    id === DEFAULT_PROVIDER_ID &&
    (updates.status === "suspended" ||
      updates.status === "rejected" ||
      updates.status === "pending")
  ) {
    throw new Error("The primary Thuso Super Admin provider must remain active.");
  }

  const now = new Date().toISOString();
  const cleanUpdates: Record<string, any> = { updated_at: now };
  if (updates.business_name !== undefined) cleanUpdates.business_name = updates.business_name.trim();
  if (updates.owner_name !== undefined) cleanUpdates.owner_name = updates.owner_name.trim();
  if (updates.email !== undefined) cleanUpdates.email = updates.email.trim().toLowerCase() || null;
  if (updates.address !== undefined) cleanUpdates.address = updates.address.trim() || null;
  if (updates.city !== undefined) cleanUpdates.city = updates.city.trim() || null;
  if (updates.status !== undefined) {
    cleanUpdates.status = updates.status;
    if (updates.status === "active") {
      cleanUpdates.rejection_reason = null;
    }
  }
  if (updates.rejection_reason !== undefined && updates.status !== "active") {
    cleanUpdates.rejection_reason = updates.rejection_reason?.trim() || null;
  }
  if (updates.phone !== undefined) {
    const cleanPhone = updates.phone.replace(/[^0-9]/g, "");
    const normalized = cleanPhone.length >= 10 ? cleanPhone.slice(-10) : cleanPhone;
    if (normalized.length < 10) throw new Error("Please enter a valid 10-digit mobile number.");
    cleanUpdates.phone = normalized;
  }
  if (updates.password && updates.password.trim()) {
    if (updates.password.trim().length < 4) {
      throw new Error("Password must be at least 4 characters.");
    }
    cleanUpdates.password = hashProviderPassword(updates.password.trim());
  }

  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("providers")
      .update(cleanUpdates)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) {
      if (isMissingMultiTenantSchemaError(error)) {
        throw new Error(MIGRATION_REQUIRED_MSG);
      }
      throw new Error(`Failed to update provider: ${error.message}`);
    }
    return data ? sanitizeProvider(data as Provider) : null;
  }

  const store = loadLocalStore();
  const idx = (store.providers || []).findIndex((p) => p.id === id);
  if (idx === -1) return null;
  store.providers![idx] = {
    ...store.providers![idx],
    ...cleanUpdates,
  };
  saveLocalStore(store);
  return sanitizeProvider(store.providers![idx]);
}

export async function deleteProvider(id: string): Promise<boolean> {
  if (id === DEFAULT_PROVIDER_ID) {
    throw new Error("The primary Thuso Super Admin provider cannot be deleted.");
  }

  const supabase = getActiveSupabase();
  if (supabase) {
    const { data: pCusts } = await supabase
      .from("customers")
      .select("id")
      .eq("provider_id", id);
    for (const c of pCusts || []) {
      await deleteCustomer(c.id, id);
    }
    await supabase.from("business_settings").delete().eq("provider_id", id);
    await supabase.from("holidays").delete().eq("provider_id", id);
    const { error } = await supabase.from("providers").delete().eq("id", id);
    if (error) throw new Error(`Failed to delete provider: ${error.message}`);
    return true;
  }

  const store = loadLocalStore();
  const prevLen = (store.providers || []).length;
  const custIds = new Set(
    store.customers
      .filter((c) => (c.provider_id || DEFAULT_PROVIDER_ID) === id)
      .map((c) => c.id)
  );
  store.providers = (store.providers || []).filter((p) => p.id !== id);
  if (store.providerSettings) delete store.providerSettings[id];
  store.customers = store.customers.filter((c) => !custIds.has(c.id));
  store.subscriptions = store.subscriptions.filter((s) => !custIds.has(s.customer_id));
  store.deliveryRecords = store.deliveryRecords.filter((d) => !custIds.has(d.customer_id));
  store.invoices = store.invoices.filter((i) => !custIds.has(i.customer_id));
  store.payments = store.payments.filter((p) => !custIds.has(p.customer_id));
  store.notifications = store.notifications.filter((n) => !custIds.has(n.customer_id));
  store.universalMenu = (store.universalMenu || []).filter(
    (m) => (m.provider_id || DEFAULT_PROVIDER_ID) !== id
  );
  store.corporateMenu = (store.corporateMenu || []).filter(
    (m) => !custIds.has(m.customer_id) && (m.provider_id || DEFAULT_PROVIDER_ID) !== id
  );
  saveLocalStore(store);
  return (store.providers || []).length < prevLen;
}

// ----------------------------------------------------------------------
// BUSINESS SETTINGS (SCOPED PER PROVIDER)
// ----------------------------------------------------------------------
export async function getBusinessSettings(
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<BusinessSettings> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const supabase = getActiveSupabase();
  if (supabase) {
    let { data, error } = await supabase
      .from("business_settings")
      .select("*")
      .eq("provider_id", targetProviderId)
      .limit(1)
      .maybeSingle();

    let missingSchema = false;
    if (error && isMissingMultiTenantSchemaError(error)) {
      missingSchema = true;
      const fb = await supabase.from("business_settings").select("*").limit(1).maybeSingle();
      data = fb.data;
      error = fb.error;
    }

    if (error) {
      console.error("Supabase error in getBusinessSettings:", error);
      throw new Error(`Failed to load business settings: ${error.message}`);
    }

    if (!data) {
      const provider = await getProviderById(targetProviderId);
      const defaultSettings = makeDefaultProviderSettings(targetProviderId, provider);
      const insertRow: any = { ...defaultSettings };
      if (missingSchema) delete insertRow.provider_id;
      const { data: created, error: createErr } = await supabase
        .from("business_settings")
        .insert(insertRow)
        .select()
        .single();
      if (createErr) {
        console.error("Supabase error initializing business_settings:", createErr);
        return defaultSettings;
      }
      return created as BusinessSettings;
    }
    return data as BusinessSettings;
  }

  const store = loadLocalStore();
  if (!store.providerSettings) store.providerSettings = {};
  if (!store.providerSettings[targetProviderId]) {
    if (targetProviderId === DEFAULT_PROVIDER_ID) {
      store.providerSettings[targetProviderId] = {
        ...store.settings,
        provider_id: DEFAULT_PROVIDER_ID,
      };
    } else {
      const provider = (store.providers || []).find((p) => p.id === targetProviderId);
      store.providerSettings[targetProviderId] = makeDefaultProviderSettings(
        targetProviderId,
        provider
      );
    }
    saveLocalStore(store);
  }
  return store.providerSettings[targetProviderId];
}

export async function updateBusinessSettings(
  updates: Partial<BusinessSettings>,
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<BusinessSettings> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const supabase = getActiveSupabase();
  if (supabase) {
    const current = await getBusinessSettings(targetProviderId);
    const cleanUpdates = {
      ...updates,
      provider_id: targetProviderId,
      updated_at: new Date().toISOString(),
    };
    delete (cleanUpdates as any).id;

    let { data, error } = await supabase
      .from("business_settings")
      .update(cleanUpdates)
      .eq("id", current.id)
      .select()
      .single();

    if (error && isMissingMultiTenantSchemaError(error)) {
      const fallbackUpdates: any = { ...cleanUpdates };
      delete fallbackUpdates.provider_id;
      const fb = await supabase
        .from("business_settings")
        .update(fallbackUpdates)
        .eq("id", current.id)
        .select()
        .single();
      data = fb.data;
      error = fb.error;
    }

    if (error) {
      console.error("Supabase error in updateBusinessSettings:", error);
      throw new Error(`Failed to update business settings: ${error.message}`);
    }
    return data as BusinessSettings;
  }

  const store = loadLocalStore();
  if (!store.providerSettings) store.providerSettings = {};
  const current =
    store.providerSettings[targetProviderId] ||
    (targetProviderId === DEFAULT_PROVIDER_ID
      ? store.settings
      : makeDefaultProviderSettings(
        targetProviderId,
        (store.providers || []).find((p) => p.id === targetProviderId)
      ));
  const updated: BusinessSettings = {
    ...current,
    ...updates,
    provider_id: targetProviderId,
    updated_at: new Date().toISOString(),
  };
  store.providerSettings[targetProviderId] = updated;
  if (targetProviderId === DEFAULT_PROVIDER_ID) {
    store.settings = updated;
  }
  saveLocalStore(store);
  return updated;
}

// ----------------------------------------------------------------------
// CUSTOMERS
// ----------------------------------------------------------------------
interface CorporateMeta {
  type: CustomerType;
  contact_person?: string;
  breakfast_qty?: number;
  lunch_qty?: number;
  refreshment_qty?: number;
  dinner_qty?: number;
  billing_cycle?: BillingCycleType;
  billing_cycle_day?: number;
  payment_terms_days?: number | null;
}

const CORP_MARKER_RE = /<!--CORP:([\s\S]*?)-->/;
const PWD_MARKER_RE = /<!--PWD:([\s\S]*?)-->/;

function parseCorporateMeta(rawNotes?: string | null): CorporateMeta | null {
  if (!rawNotes || !rawNotes.includes("<!--CORP:")) return null;
  const match = rawNotes.match(CORP_MARKER_RE);
  if (!match?.[1]) return null;
  try {
    const parsed = JSON.parse(match[1]);
    if (parsed && (parsed.type === "corporate" || parsed.type === "individual")) {
      return {
        type: parsed.type,
        contact_person: parsed.contact_person ? String(parsed.contact_person).trim() : undefined,
        breakfast_qty:
          parsed.breakfast_qty !== undefined
            ? Math.max(0, Math.round(Number(parsed.breakfast_qty) || 0))
            : undefined,
        lunch_qty:
          parsed.lunch_qty !== undefined
            ? Math.max(0, Math.round(Number(parsed.lunch_qty) || 0))
            : undefined,
        refreshment_qty:
          parsed.refreshment_qty !== undefined
            ? Math.max(0, Math.round(Number(parsed.refreshment_qty) || 0))
            : undefined,
        dinner_qty:
          parsed.dinner_qty !== undefined
            ? Math.max(0, Math.round(Number(parsed.dinner_qty) || 0))
            : undefined,
        billing_cycle:
          parsed.billing_cycle !== undefined
            ? normalizeBillingCycle(parsed.billing_cycle)
            : undefined,
        billing_cycle_day:
          parsed.billing_cycle_day !== undefined
            ? normalizeBillingCycleDay(parsed.billing_cycle_day)
            : undefined,
        payment_terms_days: normalizePaymentTermsDays(parsed.payment_terms_days),
      };
    }
  } catch { }
  return null;
}

function buildStoredNotes(params: {
  cleanNotes?: string | null;
  existingRawNotes?: string | null;
  password?: string | null;
  corporateMeta?: CorporateMeta | null;
}): string | null {
  const base = String(params.cleanNotes ?? "")
    .replace(PWD_MARKER_RE, "")
    .replace(CORP_MARKER_RE, "")
    .trim();

  const existingPwdMatch = params.existingRawNotes?.match(PWD_MARKER_RE);
  const pwd =
    params.password && String(params.password).trim()
      ? String(params.password).trim()
      : existingPwdMatch?.[1]?.trim() || "";

  const existingCorp = parseCorporateMeta(params.existingRawNotes);
  const corp = params.corporateMeta !== undefined ? params.corporateMeta : existingCorp;

  const parts: string[] = [];
  if (base) parts.push(base);
  if (corp && corp.type === "corporate") {
    const cycle = normalizeBillingCycle(corp.billing_cycle);
    const payload: CorporateMeta = {
      type: "corporate",
      contact_person: corp.contact_person || undefined,
      breakfast_qty: Math.max(0, Math.round(Number(corp.breakfast_qty ?? 0) || 0)),
      lunch_qty: Math.max(0, Math.round(Number(corp.lunch_qty ?? 0) || 0)),
      refreshment_qty: Math.max(0, Math.round(Number(corp.refreshment_qty ?? 0) || 0)),
      dinner_qty: Math.max(0, Math.round(Number(corp.dinner_qty ?? 0) || 0)),
      billing_cycle: cycle,
      ...(cycle === "custom_day"
        ? { billing_cycle_day: normalizeBillingCycleDay(corp.billing_cycle_day) }
        : {}),
      ...(normalizePaymentTermsDays(corp.payment_terms_days)
        ? { payment_terms_days: normalizePaymentTermsDays(corp.payment_terms_days) }
        : {}),
    };
    parts.push(`<!--CORP:${JSON.stringify(payload)}-->`);
  }
  if (pwd) parts.push(`<!--PWD:${pwd}-->`);
  return parts.length > 0 ? parts.join(" ") : null;
}

function isCorporateCustomer(customer?: Partial<Customer> | null): boolean {
  return customer?.customer_type === "corporate";
}

function getCorporateDefaultQty(
  customer: Partial<Customer> | null | undefined,
  mealType: MealType
): number {
  if (!isCorporateCustomer(customer)) return 1;
  const raw =
    mealType === "breakfast"
      ? customer?.default_breakfast_qty
      : mealType === "refreshment"
        ? customer?.default_refreshment_qty
        : mealType === "lunch"
          ? customer?.default_lunch_qty
          : customer?.default_dinner_qty;
  const parsed = Math.round(Number(raw) || 0);
  return parsed > 0 ? parsed : 1;
}

function getMealLabel(mealType: MealType): string {
  if (mealType === "breakfast") return "Breakfast";
  if (mealType === "refreshment") return "Refreshment";
  if (mealType === "dinner") return "Dinner";
  return "Lunch";
}

function getMealDefaultRate(
  sub: Partial<Subscription> | null | undefined,
  mealType: MealType,
  isCorporate: boolean = false
): number {
  if (isCorporate) return 0;
  if (mealType === "lunch") return Number(sub?.lunch_rate ?? 60);
  if (mealType === "dinner") return Number(sub?.dinner_rate ?? 60);
  return 0;
}

const MENU_CATEGORY_SORT_ORDER: Record<string, number> = {
  breakfast: 0,
  lunch: 1,
  refreshment: 2,
  dinner: 3,
};

function sortDailyMenuOptionsForMeal(
  options: DailyMenuOption[],
  activeMeal: MealType
): DailyMenuOption[] {
  return [...options].sort((a, b) => {
    const aActive = a.category === activeMeal ? 0 : 1;
    const bActive = b.category === activeMeal ? 0 : 1;
    if (aActive !== bActive) return aActive - bActive;
    const aOrder = a.category ? MENU_CATEGORY_SORT_ORDER[a.category] ?? 9 : 9;
    const bOrder = b.category ? MENU_CATEGORY_SORT_ORDER[b.category] ?? 9 : 9;
    if (aOrder !== bOrder) return aOrder - bOrder;
    return a.name.localeCompare(b.name);
  });
}

const MENU_MARKER_RE = /<!--MENU:(\{[\s\S]*?\})-->/i;

interface DeliveryMenuMeta {
  id: string;
  name: string;
  source: "universal" | "company";
}

function parseDeliveryMenuMeta(notes?: string | null): DeliveryMenuMeta | null {
  if (!notes) return null;
  const match = notes.match(MENU_MARKER_RE);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]);
    if (parsed && typeof parsed.name === "string" && typeof parsed.id === "string") {
      return {
        id: parsed.id,
        name: parsed.name,
        source: parsed.source === "company" ? "company" : "universal",
      };
    }
  } catch { }
  return null;
}

function buildDeliveryNotesWithMenu(
  notes: string | null | undefined,
  menuMeta?: DeliveryMenuMeta | null
): string | null {
  const base = String(notes || "").replace(MENU_MARKER_RE, "").trim();
  const cleanBase = base
    .replace(/^Menu:\s*[^|\n]+\s*\|\s*/i, "")
    .replace(/^Menu:\s*[^\n]+$/i, "")
    .trim();
  if (!menuMeta || !menuMeta.id || !menuMeta.name) {
    return cleanBase || null;
  }
  const readable = cleanBase ? `Menu: ${menuMeta.name} | ${cleanBase}` : `Menu: ${menuMeta.name}`;
  return `${readable} <!--MENU:${JSON.stringify(menuMeta)}-->`;
}

function formatCustomerRecord(c: any): Customer {
  if (!c) return c;
  const corp = parseCorporateMeta(c.delivery_notes);
  let cleanNotes = c.delivery_notes || "";
  if (cleanNotes) {
    cleanNotes = cleanNotes
      .replace(PWD_MARKER_RE, "")
      .replace(CORP_MARKER_RE, "")
      .trim();
  }
  const customerType: CustomerType =
    corp?.type === "corporate" || c.customer_type === "corporate"
      ? "corporate"
      : "individual";
  const { password: _omitted, ...safeCustomer } = c;
  return {
    ...safeCustomer,
    customer_type: customerType,
    contact_person: corp?.contact_person ?? c.contact_person ?? undefined,
    default_breakfast_qty:
      customerType === "corporate"
        ? corp?.breakfast_qty ?? (c.default_breakfast_qty !== undefined ? Math.max(0, Math.round(Number(c.default_breakfast_qty) || 0)) : 0)
        : 0,
    default_lunch_qty:
      customerType === "corporate"
        ? corp?.lunch_qty ?? (c.default_lunch_qty !== undefined ? Math.max(0, Math.round(Number(c.default_lunch_qty) || 0)) : 1)
        : 1,
    default_refreshment_qty:
      customerType === "corporate"
        ? corp?.refreshment_qty ?? (c.default_refreshment_qty !== undefined ? Math.max(0, Math.round(Number(c.default_refreshment_qty) || 0)) : 0)
        : 0,
    default_dinner_qty:
      customerType === "corporate"
        ? corp?.dinner_qty ?? (c.default_dinner_qty !== undefined ? Math.max(0, Math.round(Number(c.default_dinner_qty) || 0)) : 1)
        : 1,
    billing_cycle:
      customerType === "corporate"
        ? normalizeBillingCycle(corp?.billing_cycle ?? c.billing_cycle)
        : undefined,
    billing_cycle_day:
      customerType === "corporate"
        ? normalizeBillingCycleDay(corp?.billing_cycle_day ?? c.billing_cycle_day)
        : undefined,
    payment_terms_days:
      customerType === "corporate"
        ? normalizePaymentTermsDays(corp?.payment_terms_days ?? c.payment_terms_days)
        : undefined,
    delivery_notes: cleanNotes,
  } as Customer;
}

export async function getCustomers(
  filter?: {
    status?: string;
    query?: string;
    type?: string;
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<Customer[]> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const supabase = getActiveSupabase();
  if (supabase) {
    let q = supabase.from("customers").select("*").eq("provider_id", targetProviderId);
    if (filter?.status && filter.status !== "all") {
      q = q.eq("status", filter.status);
    }

    let { data, error } = await q.order("created_at", { ascending: false });
    if (error && isMissingMultiTenantSchemaError(error)) {
      let fbQ = supabase.from("customers").select("*");
      if (filter?.status && filter.status !== "all") {
        fbQ = fbQ.eq("status", filter.status);
      }
      const fb = await fbQ.order("created_at", { ascending: false });
      data = fb.data;
      error = fb.error;
    }
    if (error) {
      console.error("Supabase error in getCustomers:", error);
      throw new Error(`Failed to fetch customers: ${error.message}`);
    }

    let list = (data || [])
      .filter(
        (c: any) =>
          !String(c.customer_number || "").startsWith("WALKIN-CAT") &&
          c.company !== "__SYSTEM_WALKIN__"
      )
      .map(formatCustomerRecord);
    if (filter?.type && filter.type !== "all") {
      list = list.filter((c) => (c.customer_type || "individual") === filter.type);
    }
    if (filter?.query && filter.query.trim()) {
      const queryStr = filter.query.toLowerCase().trim();
      list = list.filter(
        (c) =>
          c.name?.toLowerCase().includes(queryStr) ||
          c.phone?.toLowerCase().includes(queryStr) ||
          c.customer_number?.toLowerCase().includes(queryStr) ||
          (c.email && c.email.toLowerCase().includes(queryStr)) ||
          (c.company && c.company.toLowerCase().includes(queryStr)) ||
          (c.contact_person && c.contact_person.toLowerCase().includes(queryStr))
      );
    }
    return list;
  }

  const store = loadLocalStore();
  let list = store.customers
    .filter(
      (c) =>
        (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId &&
        !String(c.customer_number || "").startsWith("WALKIN-CAT") &&
        c.company !== "__SYSTEM_WALKIN__"
    )
    .map(formatCustomerRecord);
  if (filter?.status && filter.status !== "all") {
    list = list.filter((c) => c.status === filter.status);
  }
  if (filter?.type && filter.type !== "all") {
    list = list.filter((c) => (c.customer_type || "individual") === filter.type);
  }
  if (filter?.query && filter.query.trim()) {
    const q = filter.query.toLowerCase().trim();
    list = list.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.customer_number.toLowerCase().includes(q) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.company && c.company.toLowerCase().includes(q)) ||
        (c.contact_person && c.contact_person.toLowerCase().includes(q))
    );
  }
  return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getCustomerById(
  id: string,
  providerId?: string
): Promise<Customer | null> {
  const supabase = getActiveSupabase();
  if (supabase) {
    let q = supabase.from("customers").select("*").eq("id", id);
    if (providerId) q = q.eq("provider_id", providerId);
    let { data, error } = await q.maybeSingle();

    if (error && isMissingMultiTenantSchemaError(error)) {
      const fb = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
      data = fb.data;
      error = fb.error;
    }

    if (error) {
      console.error(`Supabase error in getCustomerById(${id}):`, error);
      throw new Error(`Failed to get customer: ${error.message}`);
    }
    return data ? formatCustomerRecord(data) : null;
  }

  const store = loadLocalStore();
  const found = store.customers.find(
    (c) =>
      c.id === id &&
      (!providerId || (c.provider_id || DEFAULT_PROVIDER_ID) === providerId)
  );
  return found ? formatCustomerRecord(found) : null;
}

function getCustomerNumberPrefix(providerId: string): string {
  if (!providerId || providerId === DEFAULT_PROVIDER_ID) return "THU";
  const code = providerId.replace(/[^A-Za-z0-9]/g, "").slice(-4).toUpperCase();
  return `P${code}`;
}

export async function createCustomer(
  data: {
    name: string;
    phone: string;
    email?: string;
    address: string;
    company?: string;
    customer_type?: CustomerType;
    contact_person?: string;
    default_breakfast_qty?: number;
    default_lunch_qty?: number;
    default_refreshment_qty?: number;
    default_dinner_qty?: number;
    billing_cycle?: BillingCycleType;
    billing_cycle_day?: number;
    payment_terms_days?: number | null;
    delivery_notes?: string;
    plan_name?: string;
    meals?: "lunch" | "dinner" | "both";
    schedule?: "daily" | "weekdays" | "custom";
    lunch_rate?: number;
    dinner_rate?: number;
    extra_meal_rate?: number;
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<{ customer: Customer; subscription: Subscription }> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const custPrefix = getCustomerNumberPrefix(targetProviderId);
  const numRegex = new RegExp(`^${custPrefix}-(\\d+)$`);
  const now = new Date().toISOString();
  const todayStr = getTodayDateIST();
  const customerId = crypto.randomUUID();
  const subscriptionId = crypto.randomUUID();

  const isCorporate = data.customer_type === "corporate";
  const meals = data.meals || "both";
  const defaultBreakfastQty = isCorporate
    ? Math.max(0, Math.round(Number(data.default_breakfast_qty ?? 0) || 0))
    : 0;
  const defaultLunchQty = isCorporate
    ? meals === "dinner"
      ? 0
      : Math.max(0, Math.round(Number(data.default_lunch_qty ?? 0) || 0))
    : 1;
  const defaultRefreshmentQty = isCorporate
    ? Math.max(0, Math.round(Number(data.default_refreshment_qty ?? 0) || 0))
    : 0;
  const defaultDinnerQty = isCorporate
    ? meals === "lunch"
      ? 0
      : Math.max(0, Math.round(Number(data.default_dinner_qty ?? 0) || 0))
    : 1;
  const billingCycle = isCorporate ? normalizeBillingCycle(data.billing_cycle) : undefined;
  const billingCycleDay =
    isCorporate && billingCycle === "custom_day"
      ? normalizeBillingCycleDay(data.billing_cycle_day)
      : undefined;
  const paymentTermsDays = isCorporate
    ? normalizePaymentTermsDays(data.payment_terms_days)
    : undefined;
  const corporateMeta: CorporateMeta | null = isCorporate
    ? {
      type: "corporate",
      contact_person: data.contact_person?.trim() || undefined,
      breakfast_qty: defaultBreakfastQty,
      lunch_qty: defaultLunchQty,
      refreshment_qty: defaultRefreshmentQty,
      dinner_qty: defaultDinnerQty,
      billing_cycle: billingCycle,
      billing_cycle_day: billingCycleDay,
      payment_terms_days: paymentTermsDays,
    }
    : null;
  const storedNotes = buildStoredNotes({
    cleanNotes: data.delivery_notes,
    password: (data as any).password,
    corporateMeta,
  });
  const companyValue = isCorporate
    ? data.company?.trim() || data.name.trim()
    : data.company?.trim() || "";

  const supabase = getActiveSupabase();
  if (supabase) {
    // Determine next unique customer_number within this provider's prefix
    let { data: allCusts, error: fetchErr } = await supabase
      .from("customers")
      .select("customer_number")
      .eq("provider_id", targetProviderId);

    if (fetchErr && isMissingMultiTenantSchemaError(fetchErr)) {
      const fb = await supabase.from("customers").select("customer_number");
      allCusts = fb.data;
      fetchErr = fb.error;
    }

    if (fetchErr) {
      console.error("Supabase error reading customer numbers:", fetchErr);
      throw new Error(`Failed to allocate customer number: ${fetchErr.message}`);
    }

    const maxNumber = (allCusts || []).reduce((max, c: any) => {
      const match = String(c.customer_number || "").match(numRegex);
      if (match) {
        const num = parseInt(match[1], 10);
        return num > max ? num : max;
      }
      return max;
    }, 0);
    const nextNum = maxNumber + 1;
    const custNumber = `${custPrefix}-${nextNum.toString().padStart(3, "0")}`;

    const customerRow = {
      id: customerId,
      provider_id: targetProviderId,
      customer_number: custNumber,
      name: data.name.trim(),
      phone: data.phone.trim(),
      email: data.email || null,
      address: data.address.trim(),
      company: companyValue || null,
      delivery_notes: storedNotes,
      status: "active",
      join_date: todayStr,
      created_at: now,
      updated_at: now,
    };

    let { error: custErr } = await supabase.from("customers").insert(customerRow);
    if (custErr && isMissingMultiTenantSchemaError(custErr)) {
      const fbRow: any = { ...customerRow };
      delete fbRow.provider_id;
      const fb = await supabase.from("customers").insert(fbRow);
      custErr = fb.error;
    }
    if (custErr) {
      console.error("Supabase error in createCustomer:", custErr);
      throw new Error(`Failed to insert customer: ${custErr.message}`);
    }

    const settings = await getBusinessSettings(targetProviderId);
    const subscriptionRow = {
      id: subscriptionId,
      customer_id: customerId,
      plan_name:
        data.plan_name ||
        (isCorporate ? "Corporate Employee Meal Plan" : "Standard Meal Plan"),
      meals,
      schedule: data.schedule || (isCorporate ? "weekdays" : "daily"),
      billing_type: "per_tiffin",
      monthly_rate: 0,
      lunch_rate: data.lunch_rate ?? settings.default_lunch_rate,
      dinner_rate: data.dinner_rate ?? settings.default_dinner_rate,
      extra_meal_rate: data.extra_meal_rate ?? settings.default_extra_rate,
      start_date: todayStr,
      status: "active",
      notes: isCorporate
        ? `Corporate employee plan (${defaultLunchQty} lunch / ${defaultDinnerQty} dinner)`
        : "Auto-created subscription on registration",
      created_at: now,
      updated_at: now,
    };

    const { error: subErr } = await supabase.from("subscriptions").insert(subscriptionRow);
    if (subErr) {
      console.error("Supabase error in createCustomer subscription:", subErr);
      throw new Error(`Failed to create subscription: ${subErr.message}`);
    }

    // Log audit
    await logAudit({
      actor_email: "admin@thusotiffin.com",
      action: "create_customer",
      record_type: "customer",
      record_id: customerId,
      new_values: customerRow,
    });

    return { customer: formatCustomerRecord(customerRow), subscription: subscriptionRow as Subscription };
  }

  // Local fallback
  const store = loadLocalStore();
  const maxNumber = store.customers
    .filter((c) => (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId)
    .reduce((max, c) => {
      const match = String(c.customer_number || "").match(numRegex);
      if (match) {
        const num = parseInt(match[1], 10);
        return num > max ? num : max;
      }
      return max;
    }, 0);
  const nextNum = maxNumber + 1;
  const custNumber = `${custPrefix}-${nextNum.toString().padStart(3, "0")}`;

  const customer: Customer = {
    id: customerId,
    provider_id: targetProviderId,
    customer_number: custNumber,
    name: data.name.trim(),
    phone: data.phone.trim(),
    email: data.email || "",
    address: data.address.trim(),
    company: companyValue,
    customer_type: isCorporate ? "corporate" : "individual",
    contact_person: isCorporate ? data.contact_person?.trim() || undefined : undefined,
    default_breakfast_qty: defaultBreakfastQty,
    default_lunch_qty: defaultLunchQty,
    default_refreshment_qty: defaultRefreshmentQty,
    default_dinner_qty: defaultDinnerQty,
    billing_cycle: billingCycle,
    billing_cycle_day: billingCycleDay,
    payment_terms_days: paymentTermsDays,
    delivery_notes: storedNotes || "",
    status: "active",
    join_date: todayStr,
    created_at: now,
    updated_at: now,
  };

  const settings = await getBusinessSettings(targetProviderId);
  const subscription: Subscription = {
    id: subscriptionId,
    customer_id: customerId,
    plan_name:
      data.plan_name ||
      (isCorporate ? "Corporate Employee Meal Plan" : "Standard Meal Plan"),
    meals,
    schedule: data.schedule || (isCorporate ? "weekdays" : "daily"),
    billing_type: "per_tiffin",
    monthly_rate: 0,
    lunch_rate: data.lunch_rate ?? settings.default_lunch_rate,
    dinner_rate: data.dinner_rate ?? settings.default_dinner_rate,
    extra_meal_rate: data.extra_meal_rate ?? settings.default_extra_rate,
    start_date: todayStr,
    status: "active",
    notes: isCorporate
      ? `Corporate employee plan (${defaultLunchQty} lunch / ${defaultDinnerQty} dinner)`
      : "Auto-created subscription on registration",
    created_at: now,
    updated_at: now,
  };

  store.customers.push(customer);
  store.subscriptions.push(subscription);
  saveLocalStore(store);

  return { customer: formatCustomerRecord(customer), subscription };
}

export async function updateCustomer(
  id: string,
  updates: Omit<Partial<Customer>, "payment_terms_days"> & { payment_terms_days?: number | null },
  providerId?: string
): Promise<Customer | null> {
  const hasCorporateUpdate =
    updates.customer_type !== undefined ||
    updates.contact_person !== undefined ||
    updates.default_breakfast_qty !== undefined ||
    updates.default_lunch_qty !== undefined ||
    updates.default_refreshment_qty !== undefined ||
    updates.default_dinner_qty !== undefined ||
    updates.billing_cycle !== undefined ||
    updates.billing_cycle_day !== undefined ||
    updates.payment_terms_days !== undefined;

  const supabase = getActiveSupabase();
  if (supabase) {
    // Fetch raw record so we never accidentally strip <!--PWD:...--> or <!--CORP:...-->
    let rq = supabase.from("customers").select("*").eq("id", id);
    if (providerId) rq = rq.eq("provider_id", providerId);
    let { data: rawCurrent, error: rqErr } = await rq.maybeSingle();
    if (rqErr && isMissingMultiTenantSchemaError(rqErr)) {
      const fb = await supabase.from("customers").select("*").eq("id", id).maybeSingle();
      rawCurrent = fb.data;
    }
    if (!rawCurrent) return null;

    const existingRawNotes = rawCurrent?.delivery_notes || "";
    const existingCorp = parseCorporateMeta(existingRawNotes);
    const nextType: CustomerType =
      updates.customer_type ?? existingCorp?.type ?? "individual";
    const nextCorpMeta: CorporateMeta | null =
      nextType === "corporate"
        ? {
          type: "corporate",
          contact_person:
            updates.contact_person !== undefined
              ? updates.contact_person?.trim() || undefined
              : existingCorp?.contact_person,
          breakfast_qty:
            updates.default_breakfast_qty !== undefined
              ? Math.max(0, Math.round(Number(updates.default_breakfast_qty) || 0))
              : existingCorp?.breakfast_qty ?? 0,
          lunch_qty:
            updates.default_lunch_qty !== undefined
              ? Math.max(0, Math.round(Number(updates.default_lunch_qty) || 0))
              : existingCorp?.lunch_qty ?? 1,
          refreshment_qty:
            updates.default_refreshment_qty !== undefined
              ? Math.max(0, Math.round(Number(updates.default_refreshment_qty) || 0))
              : existingCorp?.refreshment_qty ?? 0,
          dinner_qty:
            updates.default_dinner_qty !== undefined
              ? Math.max(0, Math.round(Number(updates.default_dinner_qty) || 0))
              : existingCorp?.dinner_qty ?? 1,
          billing_cycle:
            updates.billing_cycle !== undefined
              ? normalizeBillingCycle(updates.billing_cycle)
              : existingCorp?.billing_cycle ?? "monthly",
          billing_cycle_day:
            updates.billing_cycle_day !== undefined
              ? normalizeBillingCycleDay(updates.billing_cycle_day)
              : existingCorp?.billing_cycle_day ?? 1,
          payment_terms_days:
            updates.payment_terms_days !== undefined
              ? normalizePaymentTermsDays(updates.payment_terms_days)
              : existingCorp?.payment_terms_days,
        }
        : hasCorporateUpdate
          ? { type: "individual" }
          : existingCorp;

    const cleanNotes =
      updates.delivery_notes !== undefined
        ? updates.delivery_notes
        : existingRawNotes;

    const storedNotes = buildStoredNotes({
      cleanNotes,
      existingRawNotes,
      password: (updates as any).password,
      corporateMeta: nextCorpMeta,
    });

    // Whitelist only valid PostgreSQL columns present in the Supabase schema
    const allowedColumns = [
      "name",
      "phone",
      "email",
      "address",
      "company",
      "status",
      "join_date",
      "user_id",
    ];

    const cleanUpdates: Record<string, any> = {
      delivery_notes: storedNotes,
      updated_at: new Date().toISOString(),
    };

    for (const col of allowedColumns) {
      if ((updates as any)[col] !== undefined) {
        cleanUpdates[col] = (updates as any)[col];
      }
    }

    const { data, error } = await supabase
      .from("customers")
      .update(cleanUpdates)
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) {
      console.error(`Supabase error in updateCustomer(${id}):`, error);
      throw new Error(`Failed to update customer: ${error.message}`);
    }
    return formatCustomerRecord(data);
  }

  const store = loadLocalStore();
  const index = store.customers.findIndex(
    (c) =>
      c.id === id &&
      (!providerId || (c.provider_id || DEFAULT_PROVIDER_ID) === providerId)
  );
  if (index === -1) return null;

  const existing = store.customers[index];
  const existingRawNotes = existing.delivery_notes || "";
  const existingCorp = parseCorporateMeta(existingRawNotes);
  const nextType: CustomerType =
    updates.customer_type ??
    existingCorp?.type ??
    existing.customer_type ??
    "individual";
  const nextCorpMeta: CorporateMeta | null =
    nextType === "corporate"
      ? {
        type: "corporate",
        contact_person:
          updates.contact_person !== undefined
            ? updates.contact_person?.trim() || undefined
            : existingCorp?.contact_person ?? existing.contact_person,
        breakfast_qty:
          updates.default_breakfast_qty !== undefined
            ? Math.max(0, Math.round(Number(updates.default_breakfast_qty) || 0))
            : existingCorp?.breakfast_qty ?? existing.default_breakfast_qty ?? 0,
        lunch_qty:
          updates.default_lunch_qty !== undefined
            ? Math.max(0, Math.round(Number(updates.default_lunch_qty) || 0))
            : existingCorp?.lunch_qty ?? existing.default_lunch_qty ?? 1,
        refreshment_qty:
          updates.default_refreshment_qty !== undefined
            ? Math.max(0, Math.round(Number(updates.default_refreshment_qty) || 0))
            : existingCorp?.refreshment_qty ?? existing.default_refreshment_qty ?? 0,
        dinner_qty:
          updates.default_dinner_qty !== undefined
            ? Math.max(0, Math.round(Number(updates.default_dinner_qty) || 0))
            : existingCorp?.dinner_qty ?? existing.default_dinner_qty ?? 1,
        billing_cycle:
          updates.billing_cycle !== undefined
            ? normalizeBillingCycle(updates.billing_cycle)
            : existingCorp?.billing_cycle ?? existing.billing_cycle ?? "monthly",
        billing_cycle_day:
          updates.billing_cycle_day !== undefined
            ? normalizeBillingCycleDay(updates.billing_cycle_day)
            : existingCorp?.billing_cycle_day ?? existing.billing_cycle_day ?? 1,
        payment_terms_days:
          updates.payment_terms_days !== undefined
            ? normalizePaymentTermsDays(updates.payment_terms_days)
            : existingCorp?.payment_terms_days ?? existing.payment_terms_days,
      }
      : hasCorporateUpdate
        ? { type: "individual" }
        : existingCorp;

  const storedNotes = buildStoredNotes({
    cleanNotes:
      updates.delivery_notes !== undefined
        ? updates.delivery_notes
        : existingRawNotes,
    existingRawNotes,
    password: (updates as any).password,
    corporateMeta: nextCorpMeta,
  });

  store.customers[index] = {
    ...existing,
    ...updates,
    customer_type: nextType,
    contact_person: nextType === "corporate" ? nextCorpMeta?.contact_person : undefined,
    default_breakfast_qty: nextType === "corporate" ? nextCorpMeta?.breakfast_qty ?? 0 : 0,
    default_lunch_qty: nextType === "corporate" ? nextCorpMeta?.lunch_qty ?? 1 : 1,
    default_refreshment_qty: nextType === "corporate" ? nextCorpMeta?.refreshment_qty ?? 0 : 0,
    default_dinner_qty: nextType === "corporate" ? nextCorpMeta?.dinner_qty ?? 1 : 1,
    billing_cycle: nextType === "corporate" ? normalizeBillingCycle(nextCorpMeta?.billing_cycle) : undefined,
    billing_cycle_day: nextType === "corporate" && nextCorpMeta?.billing_cycle === "custom_day" ? normalizeBillingCycleDay(nextCorpMeta?.billing_cycle_day) : undefined,
    payment_terms_days: nextType === "corporate" ? normalizePaymentTermsDays(nextCorpMeta?.payment_terms_days) : undefined,
    delivery_notes: storedNotes || "",
    updated_at: new Date().toISOString(),
  };
  saveLocalStore(store);
  return formatCustomerRecord(store.customers[index]);
}

export async function deleteCustomer(
  id: string,
  providerId?: string
): Promise<boolean> {
  const owner = await getCustomerById(id, providerId);
  if (!owner) return false;

  const supabase = getActiveSupabase();
  if (supabase) {
    // 1. Delete associated payments
    await supabase.from("payments").delete().eq("customer_id", id);

    // 2. Delete associated invoice items then invoices
    const { data: invs } = await supabase.from("invoices").select("id").eq("customer_id", id);
    if (invs && invs.length > 0) {
      const invIds = invs.map((i: any) => i.id);
      await supabase.from("invoice_items").delete().in("invoice_id", invIds);
      await supabase.from("invoices").delete().eq("customer_id", id);
    }

    // 3. Delete delivery records
    await supabase.from("delivery_records").delete().eq("customer_id", id);

    // 4. Delete subscriptions
    await supabase.from("subscriptions").delete().eq("customer_id", id);

    // 5. Delete notifications
    await supabase.from("notifications").delete().eq("customer_id", id);

    // 6. Delete customer record
    const { error } = await supabase.from("customers").delete().eq("id", id);
    if (error) {
      console.error(`Supabase error in deleteCustomer(${id}):`, error);
      throw new Error(`Failed to delete customer: ${error.message}`);
    }
    return true;
  }

  const store = loadLocalStore();
  const index = store.customers.findIndex((c) => c.id === id);
  if (index === -1) return false;

  store.customers.splice(index, 1);
  store.subscriptions = store.subscriptions.filter((s) => s.customer_id !== id);
  store.deliveryRecords = store.deliveryRecords.filter((d) => d.customer_id !== id);
  store.invoices = store.invoices.filter((inv) => inv.customer_id !== id);
  store.payments = store.payments.filter((p) => p.customer_id !== id);
  store.notifications = store.notifications.filter((n) => n.customer_id !== id);
  store.corporateMenu = (store.corporateMenu || []).filter((m) => m.customer_id !== id);

  saveLocalStore(store);
  return true;
}

// ----------------------------------------------------------------------
// SUBSCRIPTIONS
// ----------------------------------------------------------------------
export async function getSubscriptions(
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<Subscription[]> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const supabase = getActiveSupabase();
  if (supabase) {
    const [custRes, { data, error }] = await Promise.all([
      supabase.from("customers").select("id").eq("provider_id", targetProviderId),
      supabase.from("subscriptions").select("*").order("created_at", { ascending: false }),
    ]);

    let custs = custRes.data;
    if (custRes.error && isMissingMultiTenantSchemaError(custRes.error)) {
      const fb = await supabase.from("customers").select("id");
      custs = fb.data;
    }

    if (error) {
      console.error("Supabase error in getSubscriptions:", error);
      throw new Error(`Failed to fetch subscriptions: ${error.message}`);
    }
    const custIds = new Set((custs || []).map((c: any) => c.id));
    return ((data || []) as Subscription[]).filter((s) => custIds.has(s.customer_id));
  }

  const store = loadLocalStore();
  const custIds = new Set(
    store.customers
      .filter((c) => (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId)
      .map((c) => c.id)
  );
  return store.subscriptions
    .filter((s) => custIds.has(s.customer_id))
    .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));
}

export async function getSubscriptionByCustomerId(
  customerId: string
): Promise<Subscription | null> {
  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("subscriptions")
      .select("*")
      .eq("customer_id", customerId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(`Supabase error in getSubscriptionByCustomerId(${customerId}):`, error);
      throw new Error(`Failed to fetch subscription: ${error.message}`);
    }

    const active = (data || []).find((s: any) => s.status === "active");
    return (active || data?.[0] || null) as Subscription | null;
  }

  const store = loadLocalStore();
  return (
    store.subscriptions.find((s) => s.customer_id === customerId && s.status === "active") ||
    store.subscriptions.find((s) => s.customer_id === customerId) ||
    null
  );
}

export async function updateSubscription(
  id: string,
  updates: Partial<Subscription>
): Promise<Subscription | null> {
  const allowedFields = [
    "plan_name",
    "meals",
    "schedule",
    "billing_type",
    "monthly_rate",
    "lunch_rate",
    "dinner_rate",
    "extra_meal_rate",
    "status",
    "notes",
    "end_date",
  ];
  const numericFields = new Set(["monthly_rate", "lunch_rate", "dinner_rate", "extra_meal_rate"]);

  const cleanUpdates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  for (const field of allowedFields) {
    if ((updates as any)[field] !== undefined) {
      cleanUpdates[field] = numericFields.has(field)
        ? Math.max(0, Number((updates as any)[field]) || 0)
        : (updates as any)[field];
    }
  }

  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("subscriptions")
      .update(cleanUpdates)
      .eq("id", id)
      .select()
      .maybeSingle();

    if (error) {
      console.error(`Supabase error in updateSubscription(${id}):`, error);
      throw new Error(`Failed to update subscription: ${error.message}`);
    }
    return data as Subscription | null;
  }

  const store = loadLocalStore();
  const index = store.subscriptions.findIndex((s) => s.id === id);
  if (index === -1) return null;

  store.subscriptions[index] = {
    ...store.subscriptions[index],
    ...cleanUpdates,
  };
  saveLocalStore(store);
  return store.subscriptions[index];
}

export async function upsertCustomerSubscription(
  customerId: string,
  updates: Partial<Subscription>
): Promise<Subscription | null> {
  const existing = await getSubscriptionByCustomerId(customerId);
  if (existing) {
    return updateSubscription(existing.id, updates);
  }

  const now = new Date().toISOString();
  const settings = await getBusinessSettings();
  const newSub: Subscription = {
    id: crypto.randomUUID(),
    customer_id: customerId,
    plan_name: updates.plan_name || "Standard Meal Plan",
    meals: updates.meals || "both",
    schedule: updates.schedule || "daily",
    billing_type: updates.billing_type || "per_tiffin",
    monthly_rate: Math.max(0, Number(updates.monthly_rate ?? 0) || 0),
    lunch_rate: Math.max(0, Number(updates.lunch_rate ?? settings.default_lunch_rate) || 0),
    dinner_rate: Math.max(0, Number(updates.dinner_rate ?? settings.default_dinner_rate) || 0),
    extra_meal_rate: Math.max(0, Number(updates.extra_meal_rate ?? settings.default_extra_rate) || 0),
    start_date: getTodayDateIST(),
    status: updates.status || "active",
    notes: updates.notes || "Created from customer management",
    created_at: now,
    updated_at: now,
  };

  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("subscriptions")
      .insert(newSub)
      .select()
      .single();
    if (error) {
      console.error(`Supabase error in upsertCustomerSubscription(${customerId}):`, error);
      throw new Error(`Failed to save subscription: ${error.message}`);
    }
    return data as Subscription;
  }

  const store = loadLocalStore();
  store.subscriptions.push(newSub);
  saveLocalStore(store);
  return newSub;
}

// ----------------------------------------------------------------------
// DAILY REGISTER (HIGHEST OPERATIONAL PRIORITY)
// ----------------------------------------------------------------------
function toDbDeliveryStatus(status: DeliveryStatus): string {
  if (status === "no_meal") return "not_taken";
  if (status === "ordered") return "scheduled";
  return status;
}

function fromDbDeliveryStatus(dbStatus?: string): DeliveryStatus {
  if (!dbStatus) return "pending";
  if (dbStatus === "scheduled") return "ordered";
  if (dbStatus === "not_taken") return "no_meal";
  return dbStatus as DeliveryStatus;
}

function isBillableDeliveryStatus(status: DeliveryStatus | string): boolean {
  return status === "ordered" || status === "delivered" || status === "extra" || status === "scheduled";
}

/**
 * Splits a delivery record into regular meal(s) plus any additional extra tiffins.
 * - Individual customers: 1 regular meal (YES) + any quantity > 1 into Extra.
 * - Corporate company customers: ALL employee meals billed at the company's regular meal rate,
 *   unless explicitly marked as "extra" (where meals above default daily count go into Extra).
 */
function splitRegularAndExtraTiffins(
  record: Pick<DeliveryRecord, "status" | "meal_type" | "quantity" | "price">,
  sub?: Partial<Subscription> | null,
  customer?: Partial<Customer> | null
): {
  regularQty: number;
  extraQty: number;
  totalQty: number;
  regularAmount: number;
  extraAmount: number;
  totalAmount: number;
} {
  if (!isBillableDeliveryStatus(record.status)) {
    return {
      regularQty: 0,
      extraQty: 0,
      totalQty: 0,
      regularAmount: 0,
      extraAmount: 0,
      totalAmount: 0,
    };
  }

  const qty = Math.max(1, Math.round(Number(record.quantity) || 1));
  const isCorpCust = isCorporateCustomer(customer);
  const regularRate = isCorpCust
    ? Number(record.price || 0)
    : record.meal_type === "lunch"
      ? Number(sub?.lunch_rate ?? record.price ?? 60)
      : Number(sub?.dinner_rate ?? record.price ?? 60);
  const extraRate = isCorpCust
    ? Number(record.price || 0)
    : Number(sub?.extra_meal_rate ?? record.price ?? 70);

  if (isCorpCust) {
    if (record.status === "extra") {
      const defaultQty = getCorporateDefaultQty(customer, record.meal_type);
      if (qty > defaultQty) {
        const extraQty = qty - defaultQty;
        const regularAmount = defaultQty * regularRate;
        const extraAmount = extraQty * extraRate;
        return {
          regularQty: defaultQty,
          extraQty,
          totalQty: qty,
          regularAmount,
          extraAmount,
          totalAmount: regularAmount + extraAmount,
        };
      }
      const extraAmount = qty * Number(record.price || extraRate);
      return {
        regularQty: 0,
        extraQty: qty,
        totalQty: qty,
        regularAmount: 0,
        extraAmount,
        totalAmount: extraAmount,
      };
    }

    const regularAmount = qty * Number(record.price || regularRate);
    return {
      regularQty: qty,
      extraQty: 0,
      totalQty: qty,
      regularAmount,
      extraAmount: 0,
      totalAmount: regularAmount,
    };
  }

  if (record.status === "extra") {
    if (qty > 1) {
      const extraQty = qty - 1;
      const regularAmount = regularRate;
      const extraAmount = extraQty * Number(record.price || extraRate);
      return {
        regularQty: 1,
        extraQty,
        totalQty: qty,
        regularAmount,
        extraAmount,
        totalAmount: regularAmount + extraAmount,
      };
    }
    const extraAmount = Number(record.price || extraRate);
    return {
      regularQty: 0,
      extraQty: 1,
      totalQty: 1,
      regularAmount: 0,
      extraAmount,
      totalAmount: extraAmount,
    };
  }

  if (qty > 1) {
    const extraQty = qty - 1;
    const regularAmount = Number(record.price || regularRate);
    const extraAmount = extraQty * extraRate;
    return {
      regularQty: 1,
      extraQty,
      totalQty: qty,
      regularAmount,
      extraAmount,
      totalAmount: regularAmount + extraAmount,
    };
  }

  const regularAmount = Number(record.price || regularRate);
  return {
    regularQty: 1,
    extraQty: 0,
    totalQty: 1,
    regularAmount,
    extraAmount: 0,
    totalAmount: regularAmount,
  };
}

export async function getDailyRegister(
  dateStr: string,
  mealType: MealType,
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<{
  rows: DailyRegisterRow[];
  counts: Record<DeliveryStatus | "total" | "kitchenTotal", number>;
  mealDate: string;
  mealType: MealType;
  universalMenuOptions: DailyMenuOption[];
  defaultMenuItemId: string | null;
}> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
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
  const supabase = getActiveSupabase();

  if (supabase) {
    // Run customers, subscriptions, delivery_records, and menu lookups in parallel
    const [
      custRes,
      { data: subs, error: sErr },
      { data: records, error: dErr },
      universalRes,
      corpMenuRes,
    ] = await Promise.all([
      supabase
        .from("customers")
        .select("*")
        .eq("provider_id", targetProviderId)
        .eq("status", "active")
        .order("name", { ascending: true }),
      supabase
        .from("subscriptions")
        .select("*")
        .eq("status", "active"),
      supabase
        .from("delivery_records")
        .select("*")
        .eq("delivery_date", dateStr)
        .eq("meal_type", mealType),
      supabase
        .from("universal_menu_items")
        .select("*")
        .eq("provider_id", targetProviderId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("corporate_menu_items")
        .select("*")
        .eq("provider_id", targetProviderId)
        .eq("is_active", true)
        .order("name", { ascending: true }),
    ]);

    const allUniversalRaw =
      !universalRes.error && Array.isArray(universalRes.data)
        ? universalRes.data
        : [];
    const allUniversalOptions: DailyMenuOption[] = sortDailyMenuOptionsForMeal(
      allUniversalRaw.map((u: any) => ({
        id: u.id,
        name: u.name,
        rate: Number(u.default_rate ?? 0),
        unit: u.unit || "per plate",
        category: u.category as MenuCategory,
        source: "universal" as const,
      })),
      mealType
    );
    const universalOptions: DailyMenuOption[] = allUniversalOptions.filter(
      (u) => u.category === mealType
    );
    const defaultUniversalRow: any = allUniversalRaw.find(
      (u: any) => u.category === mealType && u.is_default === true
    );
    const defaultUniversalOption: DailyMenuOption | null = defaultUniversalRow
      ? {
        id: defaultUniversalRow.id,
        name: defaultUniversalRow.name,
        rate: Number(defaultUniversalRow.default_rate ?? 0),
        unit: defaultUniversalRow.unit || "per plate",
        category: defaultUniversalRow.category as MenuCategory,
        source: "universal",
      }
      : null;
    const corpMenuByCustomer = new Map<string, DailyMenuOption[]>();
    const corpDefaultByCustomer = new Map<string, DailyMenuOption>();
    if (!corpMenuRes.error && Array.isArray(corpMenuRes.data)) {
      for (const cm of corpMenuRes.data as any[]) {
        const opt: DailyMenuOption = {
          id: cm.id,
          name: cm.name,
          rate: Number(cm.company_rate ?? 0),
          unit: cm.unit || "per plate",
          category: cm.category as MenuCategory,
          source: "company",
        };
        const list = corpMenuByCustomer.get(cm.customer_id) || [];
        list.push(opt);
        corpMenuByCustomer.set(cm.customer_id, list);
        if (cm.category === mealType && cm.is_default === true) {
          corpDefaultByCustomer.set(cm.customer_id, opt);
        }
      }
      corpMenuByCustomer.forEach((list, cid) => {
        corpMenuByCustomer.set(cid, sortDailyMenuOptionsForMeal(list, mealType));
      });
    }

    let activeCustomers = custRes.data;
    let cErr = custRes.error;
    if (cErr && isMissingMultiTenantSchemaError(cErr)) {
      const fb = await supabase
        .from("customers")
        .select("*")
        .eq("status", "active")
        .order("name", { ascending: true });
      activeCustomers = fb.data;
      cErr = fb.error;
    }

    if (cErr) {
      console.error("Supabase error in getDailyRegister (customers):", cErr);
      throw new Error(`Failed to load active customers: ${cErr.message}`);
    }
    if (sErr) {
      console.error("Supabase error in getDailyRegister (subscriptions):", sErr);
      throw new Error(`Failed to load subscriptions: ${sErr.message}`);
    }
    if (dErr) {
      console.error("Supabase error in getDailyRegister (deliveries):", dErr);
      throw new Error(`Failed to load delivery records: ${dErr.message}`);
    }

    const seenCustomerIds = new Set<string>();
    for (const rawCustomer of (activeCustomers || []) as Customer[]) {
      if (seenCustomerIds.has(rawCustomer.id)) continue;
      seenCustomerIds.add(rawCustomer.id);

      const customer = formatCustomerRecord(rawCustomer);
      const sub =
        ((subs || []).find((s: any) => s.customer_id === customer.id) as Subscription) || {
          id: `sub-default-${customer.id}`,
          customer_id: customer.id,
          plan_name: isCorporateCustomer(customer) ? "Corporate Employee Meal Plan" : "Daily Flexible Tiffin",
          meals: "both",
          schedule: isCorporateCustomer(customer) ? "weekdays" : "daily",
          billing_type: "per_tiffin",
          monthly_rate: 0,
          lunch_rate: 60,
          dinner_rate: 60,
          extra_meal_rate: 70,
          start_date: customer.join_date,
          status: "active",
          created_at: customer.created_at,
          updated_at: customer.updated_at,
        };

      const record = (records || []).find((r: any) => r.customer_id === customer.id);
      const savedMenuMeta = record ? parseDeliveryMenuMeta(record.notes) : null;
      const isCorpCust = isCorporateCustomer(customer);
      const rowMenuOptions: DailyMenuOption[] = isCorpCust
        ? corpMenuByCustomer.get(customer.id) || []
        : allUniversalOptions;
      const corpDefaultOption = isCorpCust
        ? corpDefaultByCustomer.get(customer.id) || null
        : null;

      let effectiveStatus: DeliveryStatus = "pending";
      let quantity = getCorporateDefaultQty(customer, mealType);
      let price = getMealDefaultRate(sub, mealType, isCorpCust);
      let selectedMenuItemId: string | null = savedMenuMeta?.id || null;
      let selectedMenuItemName: string | null = savedMenuMeta?.name || null;
      let selectedMenuSource: "universal" | "company" | null = savedMenuMeta?.source || null;

      if (record) {
        effectiveStatus = fromDbDeliveryStatus(record.status);
        quantity = isBillableDeliveryStatus(effectiveStatus)
          ? Number(record.quantity) || getCorporateDefaultQty(customer, mealType)
          : 0;
        price = record.price !== undefined && record.price !== null ? Number(record.price) : price;
      } else if (isCorpCust && corpDefaultOption) {
        selectedMenuItemId = corpDefaultOption.id;
        selectedMenuItemName = corpDefaultOption.name;
        selectedMenuSource = "company";
        price = corpDefaultOption.rate;
      } else if (!isCorpCust && defaultUniversalOption) {
        selectedMenuItemId = defaultUniversalOption.id;
        selectedMenuItemName = defaultUniversalOption.name;
        selectedMenuSource = "universal";
        price = defaultUniversalOption.rate;
      }

      counts[effectiveStatus] = (counts[effectiveStatus] || 0) + 1;
      counts.total += 1;

      if (isBillableDeliveryStatus(effectiveStatus)) {
        counts.kitchenTotal += quantity || 1;
      }

      rows.push({
        customer,
        subscription: sub,
        deliveryRecord: record
          ? ({ ...record, status: effectiveStatus, quantity } as DeliveryRecord)
          : undefined,
        effectiveStatus,
        effectivePrice: price,
        quantity,
        selectedMenuItemId,
        selectedMenuItemName,
        selectedMenuSource,
        defaultCompanyMenuItemId: corpDefaultOption?.id || null,
        menuOptions: rowMenuOptions,
      });
    }

    return {
      rows,
      counts,
      mealDate: dateStr,
      mealType,
      universalMenuOptions: universalOptions,
      defaultMenuItemId: defaultUniversalOption?.id || null,
    };
  }

  // Local fallback
  const store = loadLocalStore();
  const activeUniversalLocal = (store.universalMenu || [])
    .filter(
      (u) =>
        (u.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId &&
        u.is_active !== false
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const allUniversalOptionsLocal: DailyMenuOption[] = sortDailyMenuOptionsForMeal(
    activeUniversalLocal.map((u) => ({
      id: u.id,
      name: u.name,
      rate: Number(u.default_rate ?? 0),
      unit: u.unit || "per plate",
      category: u.category,
      source: "universal" as const,
    })),
    mealType
  );
  const universalOptionsLocal: DailyMenuOption[] = allUniversalOptionsLocal.filter(
    (u) => u.category === mealType
  );
  const defaultUniversalRowLocal =
    activeUniversalLocal.find((u) => u.category === mealType && u.is_default === true) || null;
  const defaultUniversalOptionLocal: DailyMenuOption | null = defaultUniversalRowLocal
    ? {
      id: defaultUniversalRowLocal.id,
      name: defaultUniversalRowLocal.name,
      rate: Number(defaultUniversalRowLocal.default_rate ?? 0),
      unit: defaultUniversalRowLocal.unit || "per plate",
      category: defaultUniversalRowLocal.category,
      source: "universal",
    }
    : null;

  const corpMenuByCustomerLocal = new Map<string, DailyMenuOption[]>();
  const corpDefaultByCustomerLocal = new Map<string, DailyMenuOption>();
  for (const cm of store.corporateMenu || []) {
    if (
      (cm.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId &&
      cm.is_active !== false
    ) {
      const opt: DailyMenuOption = {
        id: cm.id,
        name: cm.name,
        rate: Number(cm.company_rate ?? 0),
        unit: cm.unit || "per plate",
        category: cm.category,
        source: "company",
      };
      const list = corpMenuByCustomerLocal.get(cm.customer_id) || [];
      list.push(opt);
      corpMenuByCustomerLocal.set(cm.customer_id, list);
      if (cm.category === mealType && cm.is_default === true) {
        corpDefaultByCustomerLocal.set(cm.customer_id, opt);
      }
    }
  }
  corpMenuByCustomerLocal.forEach((list, cid) =>
    corpMenuByCustomerLocal.set(cid, sortDailyMenuOptionsForMeal(list, mealType))
  );

  const activeCustomers = store.customers.filter(
    (c) =>
      (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId &&
      c.status === "active" &&
      !String(c.customer_number || "").startsWith("WALKIN-CAT") &&
      c.company !== "__SYSTEM_WALKIN__"
  );

  for (const rawCustomer of activeCustomers) {
    const customer = formatCustomerRecord(rawCustomer);
    const sub =
      store.subscriptions.find((s) => s.customer_id === customer.id && s.status === "active") || {
        id: `sub-default-${customer.id}`,
        customer_id: customer.id,
        plan_name: isCorporateCustomer(customer) ? "Corporate Employee Meal Plan" : "Daily Flexible Tiffin",
        meals: "both",
        schedule: isCorporateCustomer(customer) ? "weekdays" : "daily",
        billing_type: "per_tiffin",
        monthly_rate: 0,
        lunch_rate: 60,
        dinner_rate: 60,
        extra_meal_rate: 70,
        start_date: customer.join_date,
        status: "active",
        created_at: customer.created_at,
        updated_at: customer.updated_at,
      };

    const record = store.deliveryRecords.find(
      (r) =>
        r.customer_id === customer.id &&
        r.delivery_date === dateStr &&
        r.meal_type === mealType
    );
    const savedMenuMeta = record ? parseDeliveryMenuMeta(record.notes) : null;
    const isCorpCustLocal = isCorporateCustomer(customer);
    const rowMenuOptions = isCorpCustLocal
      ? corpMenuByCustomerLocal.get(customer.id) || []
      : allUniversalOptionsLocal;
    const corpDefaultOptionLocal = isCorpCustLocal
      ? corpDefaultByCustomerLocal.get(customer.id) || null
      : null;

    let effectiveStatus: DeliveryStatus = "pending";
    let quantity = getCorporateDefaultQty(customer, mealType);
    let price = getMealDefaultRate(sub, mealType, isCorpCustLocal);
    let selectedMenuItemId: string | null = savedMenuMeta?.id || null;
    let selectedMenuItemName: string | null = savedMenuMeta?.name || null;
    let selectedMenuSource: "universal" | "company" | null = savedMenuMeta?.source || null;

    if (record) {
      effectiveStatus = record.status;
      quantity = isBillableDeliveryStatus(effectiveStatus)
        ? Number(record.quantity) || getCorporateDefaultQty(customer, mealType)
        : 0;
      price = record.price !== undefined && record.price !== null ? Number(record.price) : price;
    } else if (isCorpCustLocal && corpDefaultOptionLocal) {
      selectedMenuItemId = corpDefaultOptionLocal.id;
      selectedMenuItemName = corpDefaultOptionLocal.name;
      selectedMenuSource = "company";
      price = corpDefaultOptionLocal.rate;
    } else if (!isCorpCustLocal && defaultUniversalOptionLocal) {
      selectedMenuItemId = defaultUniversalOptionLocal.id;
      selectedMenuItemName = defaultUniversalOptionLocal.name;
      selectedMenuSource = "universal";
      price = defaultUniversalOptionLocal.rate;
    }

    counts[effectiveStatus] = (counts[effectiveStatus] || 0) + 1;
    counts.total += 1;

    if (
      effectiveStatus === "ordered" ||
      effectiveStatus === "delivered" ||
      effectiveStatus === "extra"
    ) {
      counts.kitchenTotal += quantity || 1;
    }

    rows.push({
      customer,
      subscription: sub,
      deliveryRecord: record,
      effectiveStatus,
      effectivePrice: price,
      quantity,
      selectedMenuItemId,
      selectedMenuItemName,
      selectedMenuSource,
      defaultCompanyMenuItemId: corpDefaultOptionLocal?.id || null,
      menuOptions: rowMenuOptions,
    });
  }

  return {
    rows,
    counts,
    mealDate: dateStr,
    mealType,
    universalMenuOptions: universalOptionsLocal,
    defaultMenuItemId: defaultUniversalOptionLocal?.id || null,
  };
}

export async function updateDeliveryRecord(params: {
  customerId: string;
  dateStr: string;
  mealType: MealType;
  status: DeliveryStatus;
  quantity?: number;
  price?: number;
  notes?: string;
  menuItemId?: string | null;
  menuItemName?: string | null;
  menuSource?: "universal" | "company" | null;
  updatedBy?: string;
  providerId?: string;
}): Promise<DeliveryRecord> {
  if (params.providerId) {
    const owned = await getCustomerById(params.customerId, params.providerId);
    if (!owned) {
      throw new Error("Customer not found in your provider account.");
    }
  }
  const supabase = getActiveSupabase();
  if (supabase) {
    const dbStatus = toDbDeliveryStatus(params.status);

    // Fetch subscription, customer type, and (only if marking delivered) existing status in parallel
    const [sub, custMetaRes, existingRes] = await Promise.all([
      getSubscriptionByCustomerId(params.customerId),
      supabase
        .from("customers")
        .select("id, delivery_notes")
        .eq("id", params.customerId)
        .maybeSingle(),
      dbStatus === "delivered"
        ? supabase
          .from("delivery_records")
          .select("status")
          .eq("customer_id", params.customerId)
          .eq("delivery_date", params.dateStr)
          .eq("meal_type", params.mealType)
          .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

    const existingRow = existingRes?.data;
    const isCorpTarget = parseCorporateMeta(custMetaRes?.data?.delivery_notes)?.type === "corporate";
    const defaultPrice = getMealDefaultRate(sub, params.mealType, isCorpTarget);

    // CHECK (quantity > 0)
    const finalQuantity = Math.max(1, params.quantity ?? 1);
    const finalPrice =
      params.price !== undefined
        ? params.price
        : dbStatus === "extra"
          ? isCorpTarget ? 0 : sub?.extra_meal_rate || 70
          : defaultPrice;

    const menuMeta: DeliveryMenuMeta | null =
      params.menuItemId && params.menuItemName
        ? {
          id: params.menuItemId,
          name: params.menuItemName,
          source: params.menuSource === "company" ? "company" : "universal",
        }
        : null;
    const finalNotes =
      params.menuItemId !== undefined
        ? buildDeliveryNotesWithMenu(params.notes, menuMeta)
        : params.notes || null;

    const upsertPayload: any = {
      customer_id: params.customerId,
      subscription_id: sub?.id && isValidUUID(sub.id) ? sub.id : null,
      delivery_date: params.dateStr,
      meal_type: params.mealType,
      status: dbStatus,
      quantity: finalQuantity,
      price: finalPrice,
      notes: finalNotes,
      updated_by: params.updatedBy && isValidUUID(params.updatedBy) ? params.updatedBy : null,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from("delivery_records")
      .upsert(upsertPayload, { onConflict: "customer_id,delivery_date,meal_type" })
      .select()
      .single();

    if (error) {
      console.error("Supabase error in updateDeliveryRecord:", error);
      throw new Error(`Failed to update delivery: ${error.message}`);
    }

    if (dbStatus === "delivered" && existingRow?.status !== "delivered") {
      await addNotification({
        customer_id: params.customerId,
        title: `${getMealLabel(params.mealType)} Delivered`,
        message: `Your ${getMealLabel(params.mealType).toLowerCase()} order has been marked delivered for ${params.dateStr}. Enjoy!`,
        type: "delivery",
      });
    }

    return {
      ...(data as DeliveryRecord),
      status: fromDbDeliveryStatus(data.status),
    };
  }

  // Local fallback
  const store = loadLocalStore();
  const localCustomer = store.customers.find((c) => c.id === params.customerId);
  const isCorpLocalTarget = localCustomer ? isCorporateCustomer(formatCustomerRecord(localCustomer)) : false;
  const sub = store.subscriptions.find((s) => s.customer_id === params.customerId);
  const defaultPrice = getMealDefaultRate(sub, params.mealType, isCorpLocalTarget);

  const isNoMeal = params.status === "no_meal" || params.status === "cancelled" || params.status === "pending";
  const finalQuantity = isNoMeal ? 0 : params.quantity !== undefined ? params.quantity : 1;
  const finalPrice = isNoMeal
    ? 0
    : params.price !== undefined
      ? params.price
      : params.status === "extra"
        ? isCorpLocalTarget ? 0 : sub?.extra_meal_rate || 70
        : defaultPrice;

  const menuMetaLocal: DeliveryMenuMeta | null =
    params.menuItemId && params.menuItemName
      ? {
        id: params.menuItemId,
        name: params.menuItemName,
        source: params.menuSource === "company" ? "company" : "universal",
      }
      : null;

  const existingIndex = store.deliveryRecords.findIndex(
    (r) =>
      r.customer_id === params.customerId &&
      r.delivery_date === params.dateStr &&
      r.meal_type === params.mealType
  );

  const now = new Date().toISOString();
  let updatedRecord: DeliveryRecord;

  if (existingIndex >= 0) {
    const prevNotes = store.deliveryRecords[existingIndex].notes;
    const nextNotes =
      params.menuItemId !== undefined
        ? buildDeliveryNotesWithMenu(params.notes !== undefined ? params.notes : prevNotes, menuMetaLocal) || ""
        : params.notes !== undefined
          ? params.notes
          : prevNotes;
    store.deliveryRecords[existingIndex] = {
      ...store.deliveryRecords[existingIndex],
      status: params.status,
      quantity: finalQuantity,
      price: finalPrice,
      notes: nextNotes,
      updated_at: now,
    };
    updatedRecord = store.deliveryRecords[existingIndex];
  } else {
    const nextNotes =
      params.menuItemId !== undefined
        ? buildDeliveryNotesWithMenu(params.notes, menuMetaLocal) || ""
        : params.notes || "";
    updatedRecord = {
      id: crypto.randomUUID(),
      customer_id: params.customerId,
      subscription_id: sub?.id,
      delivery_date: params.dateStr,
      meal_type: params.mealType,
      status: params.status,
      quantity: finalQuantity,
      price: finalPrice,
      notes: nextNotes,
      created_at: now,
      updated_at: now,
    };
    store.deliveryRecords.push(updatedRecord);
  }

  saveLocalStore(store);
  return updatedRecord;
}

/**
 * Batch saves daily marks atomically for a given date & meal type.
 * Deduplicates entries by customerId so zero duplicate rows or notifications are ever created.
 */
export async function saveDailyMarks(params: {
  dateStr: string;
  mealType: MealType;
  marks: Array<{
    customerId: string;
    status: DeliveryStatus;
    quantity?: number;
    price?: number;
    notes?: string;
    menuItemId?: string | null;
    menuItemName?: string | null;
    menuSource?: "universal" | "company" | null;
  }>;
  updatedBy?: string;
  providerId?: string;
}): Promise<{ savedCount: number }> {
  // Deduplicate marks by customerId (last mark wins)
  const dedupedMap = new Map<string, (typeof params.marks)[number]>();
  for (const m of params.marks) {
    if (m.customerId) {
      dedupedMap.set(m.customerId, m);
    }
  }
  let uniqueMarks = Array.from(dedupedMap.values());
  if (uniqueMarks.length === 0) return { savedCount: 0 };

  if (params.providerId) {
    const providerCustomers = await getCustomers({ status: "all" }, params.providerId);
    const allowedIds = new Set(providerCustomers.map((c) => c.id));
    uniqueMarks = uniqueMarks.filter((m) => allowedIds.has(m.customerId));
    if (uniqueMarks.length === 0) return { savedCount: 0 };
  }

  const supabase = getActiveSupabase();
  if (supabase) {
    const customerIds = uniqueMarks.map((m) => m.customerId);

    const [{ data: subs }, { data: existingRows }, { data: custMetaRows }] = await Promise.all([
      supabase
        .from("subscriptions")
        .select("*")
        .in("customer_id", customerIds)
        .eq("status", "active"),
      supabase
        .from("delivery_records")
        .select("customer_id, status")
        .eq("delivery_date", params.dateStr)
        .eq("meal_type", params.mealType)
        .in("customer_id", customerIds),
      supabase
        .from("customers")
        .select("id, delivery_notes")
        .in("id", customerIds),
    ]);

    const subMap = new Map<string, any>();
    for (const s of subs || []) {
      subMap.set(s.customer_id, s);
    }

    const corpCustomerIds = new Set<string>();
    for (const c of custMetaRows || []) {
      if (parseCorporateMeta(c.delivery_notes)?.type === "corporate") {
        corpCustomerIds.add(c.id);
      }
    }

    const prevStatusMap = new Map<string, string>();
    for (const r of existingRows || []) {
      prevStatusMap.set(r.customer_id, r.status);
    }

    const now = new Date().toISOString();
    const upsertRows = uniqueMarks.map((m) => {
      const sub = subMap.get(m.customerId);
      const isCorpRow = corpCustomerIds.has(m.customerId);
      const defaultPrice = getMealDefaultRate(sub, params.mealType, isCorpRow);
      const dbStatus = toDbDeliveryStatus(m.status);
      const finalQuantity = Math.max(1, Math.round(Number(m.quantity) || 1));
      const finalPrice =
        m.price !== undefined
          ? m.price
          : dbStatus === "extra"
            ? isCorpRow ? 0 : sub?.extra_meal_rate || 70
            : defaultPrice;
      const menuMeta: DeliveryMenuMeta | null =
        m.menuItemId && m.menuItemName
          ? {
            id: m.menuItemId,
            name: m.menuItemName,
            source: m.menuSource === "company" ? "company" : "universal",
          }
          : null;
      const finalNotes =
        m.menuItemId !== undefined
          ? buildDeliveryNotesWithMenu(m.notes, menuMeta)
          : m.notes || null;

      return {
        customer_id: m.customerId,
        subscription_id: sub?.id && isValidUUID(sub.id) ? sub.id : null,
        delivery_date: params.dateStr,
        meal_type: params.mealType,
        status: dbStatus,
        quantity: finalQuantity,
        price: finalPrice,
        notes: finalNotes,
        updated_by: params.updatedBy && isValidUUID(params.updatedBy) ? params.updatedBy : null,
        updated_at: now,
      };
    });

    const { error } = await supabase
      .from("delivery_records")
      .upsert(upsertRows, { onConflict: "customer_id,delivery_date,meal_type" });

    if (error) {
      console.error("Supabase error in saveDailyMarks:", error);
      throw new Error(`Failed to save daily marks: ${error.message}`);
    }

    // Send delivery notification only for customers newly transitioned into "delivered"
    for (const row of upsertRows) {
      if (row.status === "delivered" && prevStatusMap.get(row.customer_id) !== "delivered") {
        await addNotification({
          customer_id: row.customer_id,
          title: `${getMealLabel(params.mealType)} Delivered`,
          message: `Your ${getMealLabel(params.mealType).toLowerCase()} order has been marked delivered for ${params.dateStr}. Enjoy!`,
          type: "delivery",
        });
      }
    }

    return { savedCount: upsertRows.length };
  }

  // Local fallback
  for (const m of uniqueMarks) {
    await updateDeliveryRecord({
      customerId: m.customerId,
      dateStr: params.dateStr,
      mealType: params.mealType,
      status: m.status,
      quantity: m.quantity,
      price: m.price,
      notes: m.notes,
      menuItemId: m.menuItemId,
      menuItemName: m.menuItemName,
      menuSource: m.menuSource,
      updatedBy: params.updatedBy,
    });
  }
  return { savedCount: uniqueMarks.length };
}

export async function bulkUpdateDeliveries(params: {
  dateStr: string;
  mealType: MealType;
  customerIds: string[];
  status: DeliveryStatus;
  updatedBy?: string;
  providerId?: string;
}): Promise<number> {
  const uniqueIds = Array.from(new Set(params.customerIds));
  const result = await saveDailyMarks({
    dateStr: params.dateStr,
    mealType: params.mealType,
    marks: uniqueIds.map((customerId) => ({
      customerId,
      status: params.status,
    })),
    updatedBy: params.updatedBy,
    providerId: params.providerId,
  });
  return result.savedCount;
}

async function fetchAllDeliveryRowsInRange(
  supabase: NonNullable<ReturnType<typeof getActiveSupabase>>,
  options: {
    select: string;
    customerId?: string;
    fromDate?: string;
    toDate?: string;
    mealFilter?: string;
    ascending?: boolean;
  }
): Promise<any[]> {
  const PAGE_SIZE = 1000;
  const rows: any[] = [];
  let offset = 0;

  while (true) {
    let q = supabase
      .from("delivery_records")
      .select(options.select)
      .order("delivery_date", { ascending: options.ascending ?? true })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (options.customerId) q = q.eq("customer_id", options.customerId);
    if (options.fromDate) q = q.gte("delivery_date", options.fromDate);
    if (options.toDate) q = q.lte("delivery_date", options.toDate);
    if (
      options.mealFilter === "breakfast" ||
      options.mealFilter === "lunch" ||
      options.mealFilter === "refreshment" ||
      options.mealFilter === "dinner"
    ) {
      q = q.eq("meal_type", options.mealFilter);
    }

    const { data, error } = await q;
    if (error) {
      throw new Error(`Failed to fetch deliveries: ${error.message}`);
    }
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    offset += PAGE_SIZE;
  }

  return rows;
}

export interface DeliveryLogItem {
  id: string;
  delivery_date: string;
  meal_type: MealType;
  status: DeliveryStatus;
  quantity: number;
  price: number;
  notes?: string;
  updated_at?: string;
  customer: Customer;
}

/**
 * Retrieves delivery history logs either for a single specific date (including all active customers
 * across lunch & dinner) or across a date range (fromDate..toDate) of recorded delivery entries.
 */
export async function getDeliveryLogs(params: {
  mode?: "date" | "range";
  date?: string;
  fromDate?: string;
  toDate?: string;
  meal?: "all" | MealType;
  providerId?: string;
}): Promise<DeliveryLogItem[]> {
  const mode = params.mode || "date";
  const mealFilter = params.meal || "all";
  const targetProviderId = params.providerId || DEFAULT_PROVIDER_ID;

  if (mode === "date") {
    const targetDate = params.date || getTodayDateIST();
    const mealsToFetch: MealType[] =
      mealFilter === "lunch"
        ? ["lunch"]
        : mealFilter === "dinner"
          ? ["dinner"]
          : ["lunch", "dinner"];

    const results = await Promise.all(
      mealsToFetch.map((m) => getDailyRegister(targetDate, m, targetProviderId))
    );

    const combinedMap = new Map<string, DeliveryLogItem>();
    for (const reg of results) {
      for (const row of reg.rows) {
        const dedupKey = `${row.customer.id}-${reg.mealDate}-${reg.mealType}`;
        if (combinedMap.has(dedupKey)) continue;
        combinedMap.set(dedupKey, {
          id: row.deliveryRecord?.id || dedupKey,
          delivery_date: reg.mealDate,
          meal_type: reg.mealType,
          status: row.effectiveStatus,
          quantity: row.quantity,
          price: row.effectivePrice,
          notes: row.deliveryRecord?.notes || row.customer.delivery_notes || "",
          updated_at: row.deliveryRecord?.updated_at,
          customer: row.customer,
        });
      }
    }

    return Array.from(combinedMap.values()).sort((a, b) => {
      // Show marked/active records before pending records so actual deliveries are immediately visible
      const aPending = a.status === "pending" ? 1 : 0;
      const bPending = b.status === "pending" ? 1 : 0;
      if (aPending !== bPending) return aPending - bPending;
      const nameCmp = a.customer.name.localeCompare(b.customer.name);
      if (nameCmp !== 0) return nameCmp;
      return a.meal_type.localeCompare(b.meal_type);
    });
  }

  // Range mode: query recorded delivery_records between fromDate and toDate
  const fromDate = params.fromDate || getTodayDateIST();
  const toDate = params.toDate || fromDate;

  if (fromDate > toDate) {
    throw new Error("From Date cannot be later than To Date.");
  }

  const supabase = getActiveSupabase();
  if (supabase) {
    const data = await fetchAllDeliveryRowsInRange(supabase, {
      select: "*, customer:customers(*)",
      fromDate,
      toDate,
      mealFilter,
      ascending: false,
    });

    const dedupedRange = new Map<string, DeliveryLogItem>();
    for (const r of (data || []) as any[]) {
      if (!r.customer) continue;
      if ((r.customer.provider_id || DEFAULT_PROVIDER_ID) !== targetProviderId) continue;
      const cleanCust = formatCustomerRecord(r.customer);
      const normStatus = fromDbDeliveryStatus(r.status);
      const normQty = isBillableDeliveryStatus(normStatus) ? Number(r.quantity) || 1 : 0;
      const dedupKey = `${cleanCust.id}-${r.delivery_date}-${r.meal_type}`;
      if (dedupedRange.has(dedupKey)) continue;

      dedupedRange.set(dedupKey, {
        id: r.id,
        delivery_date: r.delivery_date,
        meal_type: r.meal_type as MealType,
        status: normStatus,
        quantity: normQty,
        price: Number(r.price) || 0,
        notes: r.notes || cleanCust.delivery_notes || "",
        updated_at: r.updated_at,
        customer: cleanCust,
      });
    }

    return Array.from(dedupedRange.values()).sort((a, b) => {
      const dateCmp = b.delivery_date.localeCompare(a.delivery_date);
      if (dateCmp !== 0) return dateCmp;
      const nameCmp = a.customer.name.localeCompare(b.customer.name);
      if (nameCmp !== 0) return nameCmp;
      return a.meal_type.localeCompare(b.meal_type);
    });
  }

  // Local fallback
  const store = loadLocalStore();
  return store.deliveryRecords
    .filter((r) => {
      const inRange = r.delivery_date >= fromDate && r.delivery_date <= toDate;
      const mealMatch = mealFilter === "all" || r.meal_type === mealFilter;
      return inRange && mealMatch;
    })
    .map((r) => {
      const cust = store.customers.find(
        (c) =>
          c.id === r.customer_id &&
          (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
      );
      if (!cust) return null;
      return {
        id: r.id,
        delivery_date: r.delivery_date,
        meal_type: r.meal_type,
        status: r.status,
        quantity: r.quantity,
        price: r.price,
        notes: r.notes || cust.delivery_notes || "",
        updated_at: r.updated_at,
        customer: formatCustomerRecord(cust),
      };
    })
    .filter(Boolean) as DeliveryLogItem[];
}

// ----------------------------------------------------------------------
// CUSTOMER CALENDAR & HISTORY
// ----------------------------------------------------------------------
export async function getCustomerCalendar(
  customerId: string,
  year: number,
  month: number, // 1-12
  prefetched?: { customer?: Customer | null; subscription?: Subscription | null }
) {
  const monthStr = month < 10 ? `0${month}` : `${month}`;
  const prefix = `${year}-${monthStr}`;
  const daysInMonth = new Date(year, month, 0).getDate();
  const lastDayStr = daysInMonth < 10 ? `0${daysInMonth}` : `${daysInMonth}`;
  const endDate = `${prefix}-${lastDayStr}`;

  let records: DeliveryRecord[] = [];
  const supabase = getActiveSupabase();

  const [customer, sub, recordsRes] = await Promise.all([
    prefetched && "customer" in prefetched
      ? Promise.resolve(prefetched.customer || null)
      : getCustomerById(customerId),
    prefetched && "subscription" in prefetched
      ? Promise.resolve(prefetched.subscription || null)
      : getSubscriptionByCustomerId(customerId),
    supabase
      ? supabase
        .from("delivery_records")
        .select("*")
        .eq("customer_id", customerId)
        .gte("delivery_date", `${prefix}-01`)
        .lte("delivery_date", endDate)
      : Promise.resolve(null),
  ]);

  if (supabase && recordsRes) {
    if (recordsRes.error) {
      console.error("Supabase error in getCustomerCalendar:", recordsRes.error);
      throw new Error(`Failed to load calendar records: ${recordsRes.error.message}`);
    }
    records = ((recordsRes.data || []) as DeliveryRecord[]).map((r) => ({
      ...r,
      status: fromDbDeliveryStatus(r.status),
    }));
  } else {
    const store = loadLocalStore();
    records = store.deliveryRecords.filter(
      (r) => r.customer_id === customerId && r.delivery_date.startsWith(prefix)
    );
  }

  const days = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = d < 10 ? `0${d}` : `${d}`;
    const dateStr = `${year}-${monthStr}-${dStr}`;
    const dateObj = new Date(year, month - 1, d);
    const dayOfWeek = dateObj.getDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    const lunchRecord = records.find(
      (r) => r.delivery_date === dateStr && r.meal_type === "lunch"
    );
    const dinnerRecord = records.find(
      (r) => r.delivery_date === dateStr && r.meal_type === "dinner"
    );

    const isSubscribedLunch =
      sub &&
      (sub.meals === "both" || sub.meals === "lunch") &&
      !(sub.schedule === "weekdays" && isWeekend);
    const isSubscribedDinner =
      sub &&
      (sub.meals === "both" || sub.meals === "dinner") &&
      !(sub.schedule === "weekdays" && isWeekend);

    days.push({
      date: dateStr,
      day: d,
      dayOfWeek,
      lunch: lunchRecord || (isSubscribedLunch ? { status: "scheduled", price: sub?.lunch_rate || 60, quantity: 1 } : null),
      dinner: dinnerRecord || (isSubscribedDinner ? { status: "scheduled", price: sub?.dinner_rate || 60, quantity: 1 } : null),
    });
  }

  let lunchDelivered = 0;
  let dinnerDelivered = 0;
  let extraCount = 0;
  let cancelledCount = 0;
  let totalBillable = 0;

  for (const r of records) {
    if (r.status === "cancelled" || r.status === "not_taken" || r.status === "no_meal") {
      cancelledCount += 1;
      continue;
    }
    const split = splitRegularAndExtraTiffins(r, sub, customer);
    if (r.meal_type === "lunch") {
      lunchDelivered += split.totalQty;
    } else if (r.meal_type === "dinner") {
      dinnerDelivered += split.totalQty;
    }
    extraCount += split.extraQty;
    totalBillable += split.totalAmount;
  }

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

export async function getCustomerLifetimeSummary(
  customerId: string,
  prefetched?: { customer?: Customer | null; subscription?: Subscription | null }
) {
  const [customer, sub] = await Promise.all([
    prefetched && "customer" in prefetched
      ? Promise.resolve(prefetched.customer || null)
      : getCustomerById(customerId),
    prefetched && "subscription" in prefetched
      ? Promise.resolve(prefetched.subscription || null)
      : getSubscriptionByCustomerId(customerId),
  ]);

  if (!customer) return null;

  const todayStr = getTodayDateIST();
  const cleanCustPhone = (customer.phone || "").replace(/\D/g, "").slice(-10);

  let records: DeliveryRecord[] = [];
  let rawInvoices: any[] = [];

  const supabase = getActiveSupabase();
  if (supabase) {
    const [deliveryRows, allInvRes] = await Promise.all([
      fetchAllDeliveryRowsInRange(supabase, {
        select: "*",
        customerId,
        toDate: todayStr,
        ascending: false,
      }),
      supabase
        .from("invoices")
        .select("*, items:invoice_items(*), customer:customers(*)")
        .order("created_at", { ascending: false }),
    ]);

    if (allInvRes.error) {
      throw new Error(`Failed to fetch customer invoices: ${allInvRes.error.message}`);
    }

    records = ((deliveryRows || []) as DeliveryRecord[]).map((r) => ({
      ...r,
      status: fromDbDeliveryStatus(r.status),
    }));

    rawInvoices = ((allInvRes.data || []) as any[]).filter((inv) => {
      if (inv.customer_id === customerId) return true;
      const invPhone = (inv.customer?.phone || "").replace(/\D/g, "").slice(-10);
      const isCat =
        inv.invoice_number?.startsWith("CAT-") ||
        inv.customer?.company === "Catering Client";
      const sameProvider =
        (inv.customer?.provider_id || DEFAULT_PROVIDER_ID) ===
        (customer.provider_id || DEFAULT_PROVIDER_ID);
      return Boolean(sameProvider && cleanCustPhone && cleanCustPhone.length >= 10 && isCat && invPhone === cleanCustPhone);
    });
  } else {
    const store = loadLocalStore();
    records = store.deliveryRecords
      .filter((r) => r.customer_id === customerId && r.delivery_date <= todayStr)
      .sort((a, b) => b.delivery_date.localeCompare(a.delivery_date));

    rawInvoices = store.invoices
      .map((inv) => ({
        ...inv,
        customer: store.customers.find((c) => c.id === inv.customer_id),
      }))
      .filter((inv) => {
        if (inv.customer_id === customerId) return true;
        const invPhone = (inv.customer?.phone || "").replace(/\D/g, "").slice(-10);
        const isCat =
          inv.invoice_number?.startsWith("CAT-") ||
          inv.customer?.company === "Catering Client";
        const sameProvider =
          (inv.customer?.provider_id || DEFAULT_PROVIDER_ID) ===
          (customer.provider_id || DEFAULT_PROVIDER_ID);
        return Boolean(sameProvider && cleanCustPhone && cleanCustPhone.length >= 10 && isCat && invPhone === cleanCustPhone);
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  let totalTiffins = 0;
  let lunchTiffins = 0;
  let dinnerTiffins = 0;
  let extraTiffins = 0;
  let skippedCount = 0;
  let totalBillableAmount = 0;

  const monthMap = new Map<
    string,
    {
      monthKey: string;
      monthLabel: string;
      lunchQty: number;
      dinnerQty: number;
      extraQty: number;
      totalQty: number;
      skippedCount: number;
      billableAmount: number;
    }
  >();

  const recentEntries: Array<{
    id: string;
    date: string;
    mealType: MealType;
    status: DeliveryStatus;
    quantity: number;
    regularQty: number;
    extraQty: number;
    amount: number;
    notes: string;
  }> = [];

  for (const r of records) {
    const mKey = (r.delivery_date || "").slice(0, 7);
    let mRow = monthMap.get(mKey);
    if (!mRow) {
      mRow = {
        monthKey: mKey,
        monthLabel: mKey ? formatMonthLabelSafe(mKey) : "Unknown",
        lunchQty: 0,
        dinnerQty: 0,
        extraQty: 0,
        totalQty: 0,
        skippedCount: 0,
        billableAmount: 0,
      };
      monthMap.set(mKey, mRow);
    }

    const isSkipped =
      r.status === "cancelled" || r.status === "not_taken" || r.status === "no_meal";
    if (isSkipped) {
      skippedCount += 1;
      mRow.skippedCount += 1;
      recentEntries.push({
        id: r.id,
        date: r.delivery_date,
        mealType: r.meal_type,
        status: r.status,
        quantity: 0,
        regularQty: 0,
        extraQty: 0,
        amount: 0,
        notes: r.notes || "",
      });
      continue;
    }

    const split = splitRegularAndExtraTiffins(r, sub, customer);
    if (split.totalQty <= 0) continue;

    totalTiffins += split.totalQty;
    if (r.meal_type === "lunch") {
      lunchTiffins += split.totalQty;
      mRow.lunchQty += split.totalQty;
    } else if (r.meal_type === "dinner") {
      dinnerTiffins += split.totalQty;
      mRow.dinnerQty += split.totalQty;
    }
    extraTiffins += split.extraQty;
    totalBillableAmount += split.totalAmount;

    mRow.extraQty += split.extraQty;
    mRow.totalQty += split.totalQty;
    mRow.billableAmount += split.totalAmount;

    recentEntries.push({
      id: r.id,
      date: r.delivery_date,
      mealType: r.meal_type,
      status: r.status,
      quantity: split.totalQty,
      regularQty: split.regularQty,
      extraQty: split.extraQty,
      amount: split.totalAmount,
      notes: r.notes || "",
    });
  }

  const monthlyBreakdown = Array.from(monthMap.values())
    .map((m) => ({ ...m, billableAmount: Math.round(m.billableAmount * 100) / 100 }))
    .sort((a, b) => b.monthKey.localeCompare(a.monthKey));

  const allInvoices = rawInvoices.map(formatInvoiceRecord);
  const isCateringInv = (inv: Invoice) =>
    Boolean(
      inv.invoice_number?.startsWith("CAT-") ||
      inv.customer?.company === "Catering Client" ||
      inv.order_type?.toLowerCase().includes("catering")
    );

  const cateringOrders = rawInvoices
    .filter((raw) => isCateringInv(formatInvoiceRecord(raw)))
    .map((raw) => {
      const { meta } = parseCateringMetaFromNotes(raw.notes);
      const formatted = formatInvoiceRecord(raw);
      const items = (formatted.items || []).filter(
        (it) => it.meal_type !== "discount" && it.meal_type !== "adjustment" && it.unit_price > 0
      );
      return {
        id: formatted.id,
        invoiceNumber: formatted.invoice_number,
        eventDate: meta.eventDate || formatted.period_start || formatted.created_at.slice(0, 10),
        eventTime: meta.eventTime || "",
        venue: meta.venue || formatted.customer?.address || "",
        guestCount: Number(meta.guestCount || 0),
        stage: meta.stage || (formatted.status === "cancelled" ? "cancelled" : formatted.status === "paid" ? "completed" : "confirmed"),
        items,
        totalAmount: Number(formatted.total_amount || 0),
        paidAmount: Number(formatted.paid_amount || 0),
        balanceDue: Number(formatted.balance_due || 0),
        status: formatted.status,
        notes: formatted.notes || "",
        invoice: formatted,
      };
    })
    .sort((a, b) => b.eventDate.localeCompare(a.eventDate));

  const tiffinInvoices = allInvoices.filter((inv) => !isCateringInv(inv));

  const activeCat = cateringOrders.filter((c) => c.status !== "cancelled");
  const cateringTotals = {
    totalOrders: cateringOrders.length,
    totalAmount: Math.round(activeCat.reduce((s, c) => s + c.totalAmount, 0) * 100) / 100,
    paidAmount: Math.round(activeCat.reduce((s, c) => s + c.paidAmount, 0) * 100) / 100,
    balanceDue: Math.round(activeCat.reduce((s, c) => s + c.balanceDue, 0) * 100) / 100,
  };

  return {
    asOfDate: todayStr,
    tiffinSummary: {
      totalTiffins,
      lunchTiffins,
      dinnerTiffins,
      extraTiffins,
      skippedCount,
      totalBillableAmount: Math.round(totalBillableAmount * 100) / 100,
      monthlyBreakdown,
      recentEntries,
    },
    cateringOrders,
    cateringTotals,
    tiffinInvoices,
    allInvoices,
  };
}

// ----------------------------------------------------------------------
// INVOICES & BILLING ENGINE
// ----------------------------------------------------------------------
export type CateringOrderStage =
  | "inquiry"
  | "confirmed"
  | "preparing"
  | "delivered"
  | "completed"
  | "cancelled";

export interface CateringMeta {
  eventDate?: string;
  eventTime?: string;
  venue?: string;
  guestCount?: number;
  stage?: CateringOrderStage;
  guestName?: string;
  guestPhone?: string;
  guestAddress?: string;
}

function parseCateringMetaFromNotes(rawNotes?: string | null): {
  cleanNotes: string;
  meta: CateringMeta;
} {
  if (!rawNotes) return { cleanNotes: "", meta: {} };
  const match = rawNotes.match(/<!--CAT:([\s\S]*?)-->/);
  let meta: CateringMeta = {};
  if (match && match[1]) {
    try {
      meta = JSON.parse(match[1]);
    } catch {
      meta = {};
    }
  }
  const cleanNotes = rawNotes.replace(/<!--CAT:[\s\S]*?-->/g, "").trim();
  return { cleanNotes, meta };
}

function buildNotesWithCateringMeta(cleanNotes: string, meta: CateringMeta): string {
  const clean = (cleanNotes || "").replace(/<!--CAT:[\s\S]*?-->/g, "").trim();
  const tag = `<!--CAT:${JSON.stringify(meta)}-->`;
  return clean ? `${clean} ${tag}` : tag;
}

function formatInvoiceRecord(inv: any): Invoice {
  if (!inv) return inv;
  const { cleanNotes, meta } = parseCateringMetaFromNotes(inv.notes);
  const formattedCust = inv.customer ? formatCustomerRecord(inv.customer) : inv.customer;
  const guestCustomer = meta.guestName
    ? {
      ...(formattedCust || {}),
      id: formattedCust?.id || inv.customer_id,
      customer_number: "GUEST",
      name: meta.guestName,
      phone: meta.guestPhone || formattedCust?.phone || "",
      address: meta.guestAddress || "Catering / Event Order",
      company: "One-Time Catering",
    }
    : formattedCust;

  return {
    ...inv,
    notes: cleanNotes,
    ...(meta.eventTime ? { event_time: meta.eventTime } : {}),
    customer: guestCustomer,
  } as Invoice;
}

export async function getInvoices(
  filter?: {
    customerId?: string;
    status?: string;
  },
  providerId?: string
): Promise<Invoice[]> {
  const supabase = getActiveSupabase();
  if (supabase) {
    let q = supabase
      .from("invoices")
      .select("*, items:invoice_items(*), customer:customers(*)")
      .order("created_at", { ascending: false });

    if (filter?.customerId) q = q.eq("customer_id", filter.customerId);
    if (filter?.status && filter.status !== "all") q = q.eq("status", filter.status);

    const { data, error } = await q;
    if (error) {
      console.error("Supabase error in getInvoices:", error);
      throw new Error(`Failed to fetch invoices: ${error.message}`);
    }
    return ((data || []) as any[])
      .filter(
        (inv) =>
          !providerId ||
          (inv.customer?.provider_id || DEFAULT_PROVIDER_ID) === providerId
      )
      .map(formatInvoiceRecord);
  }

  const store = loadLocalStore();
  let list = [...store.invoices];
  if (filter?.customerId) list = list.filter((inv) => inv.customer_id === filter.customerId);
  if (filter?.status && filter.status !== "all") list = list.filter((inv) => inv.status === filter.status);

  return list
    .map((inv) =>
      formatInvoiceRecord({
        ...inv,
        customer: store.customers.find((c) => c.id === inv.customer_id),
      })
    )
    .filter(
      (inv) =>
        !providerId ||
        (inv.customer?.provider_id || DEFAULT_PROVIDER_ID) === providerId
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getInvoiceById(
  id: string,
  providerId?: string
): Promise<Invoice | null> {
  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("invoices")
      .select("*, items:invoice_items(*), customer:customers(*)")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.error(`Supabase error in getInvoiceById(${id}):`, error);
      throw new Error(`Failed to get invoice: ${error.message}`);
    }
    if (!data) return null;
    if (
      providerId &&
      ((data as any).customer?.provider_id || DEFAULT_PROVIDER_ID) !== providerId
    ) {
      return null;
    }
    return formatInvoiceRecord(data);
  }

  const store = loadLocalStore();
  const invoice = store.invoices.find((inv) => inv.id === id);
  if (!invoice) return null;
  const cust = store.customers.find((c) => c.id === invoice.customer_id);
  if (providerId && (cust?.provider_id || DEFAULT_PROVIDER_ID) !== providerId) {
    return null;
  }
  return formatInvoiceRecord({
    ...invoice,
    customer: cust,
  });
}

function formatShortPeriodDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mIdx = parseInt(parts[1], 10) - 1;
  return `${parts[2]} ${months[mIdx] || parts[1]}`;
}

async function getOrCreateWalkinCateringAnchor(
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<Customer> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const anchorCode =
    targetProviderId === DEFAULT_PROVIDER_ID
      ? "WALKIN-CAT"
      : `WALKIN-CAT-${targetProviderId.replace(/[^A-Za-z0-9]/g, "").slice(-6).toUpperCase()}`;

  const supabase = getActiveSupabase();
  if (supabase) {
    const { data: existing } = await supabase
      .from("customers")
      .select("*")
      .eq("customer_number", anchorCode)
      .maybeSingle();
    if (existing) return formatCustomerRecord(existing);

    const now = new Date().toISOString();
    const todayStr = getTodayDateIST();
    const row = {
      id: crypto.randomUUID(),
      provider_id: targetProviderId,
      customer_number: anchorCode,
      name: "Walk-in Catering Guest",
      phone: "0000000000",
      email: null,
      address: "Walk-in / Event Order",
      company: "__SYSTEM_WALKIN__",
      delivery_notes: null,
      status: "inactive" as const,
      join_date: todayStr,
      created_at: now,
      updated_at: now,
    };
    let { data, error } = await supabase.from("customers").insert(row).select().single();
    if (error && isMissingMultiTenantSchemaError(error)) {
      const fbRow: any = { ...row };
      delete fbRow.provider_id;
      const fb = await supabase.from("customers").insert(fbRow).select().single();
      data = fb.data;
      error = fb.error;
    }
    if (error) {
      throw new Error(`Failed to initialize guest billing anchor: ${error.message}`);
    }
    return formatCustomerRecord(data);
  }

  const store = loadLocalStore();
  const existingLocal = store.customers.find(
    (c) =>
      c.customer_number === anchorCode &&
      (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
  );
  if (existingLocal) return formatCustomerRecord(existingLocal);

  const now = new Date().toISOString();
  const anchor: Customer = {
    id: crypto.randomUUID(),
    provider_id: targetProviderId,
    customer_number: anchorCode,
    name: "Walk-in Catering Guest",
    phone: "0000000000",
    email: "",
    address: "Walk-in / Event Order",
    company: "__SYSTEM_WALKIN__",
    delivery_notes: "",
    status: "inactive",
    join_date: getTodayDateIST(),
    created_at: now,
    updated_at: now,
  };
  store.customers.push(anchor);
  saveLocalStore(store);
  return anchor;
}

async function resolveCateringCustomer(
  params: {
    name: string;
    phone: string;
    address?: string;
    mode?: "add_to_customers" | "bill_only";
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<{ customer: Customer; isGuestOnly: boolean }> {
  const cleanName = params.name.trim();
  const cleanPhone = params.phone.trim();
  if (!cleanName) throw new Error("Customer name is required for Catering Bill.");
  if (!cleanPhone) throw new Error("Mobile number is required for Catering Bill.");

  const phoneDigits = cleanPhone.replace(/[^0-9]/g, "").slice(-10);
  const existingCustomers = await getCustomers({ status: "all" }, providerId);
  const matched = existingCustomers.find((c) => {
    const cDigits = (c.phone || "").replace(/[^0-9]/g, "").slice(-10);
    return (
      cDigits &&
      phoneDigits &&
      cDigits === phoneDigits &&
      c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
  });
  if (matched) return { customer: matched, isGuestOnly: false };

  if (params.mode === "add_to_customers") {
    const created = await createCustomer(
      {
        name: cleanName,
        phone: cleanPhone,
        address: params.address?.trim() || "Pune – Maharashtra",
        company: "Catering Client",
        delivery_notes: "Added via Catering Billing",
      },
      providerId
    );
    return { customer: created.customer, isGuestOnly: false };
  }

  // Default / explicit "bill_only": do NOT add to Customer Section
  const anchor = await getOrCreateWalkinCateringAnchor(providerId);
  return { customer: anchor, isGuestOnly: true };
}

export async function generateInvoice(
  params: {
    customerId?: string;
    cateringCustomerName?: string;
    cateringCustomerPhone?: string;
    cateringAddress?: string;
    cateringCustomerMode?: "existing" | "add_to_customers" | "bill_only";
    billingMonth: string; // "YYYY-MM"
    invoiceDate?: string; // Optional custom bill generation date "YYYY-MM-DD" (defaults to today IST)
    mode?: "auto" | "quick" | "catering";
    periodStart?: string; // "YYYY-MM-DD"
    periodEnd?: string; // "YYYY-MM-DD"
    billingCycleHalf?: 1 | 2;
    referenceDate?: string;
    quickLunchCount?: number;
    quickLunchRate?: number;
    quickDinnerCount?: number;
    quickDinnerRate?: number;
    quickExtraCount?: number;
    quickExtraRate?: number;
    quickTiffinLabel?: string;
    orderType?: string;
    discount?: number;
    deliveryCharges?: number;
    gstPercent?: number;
    advancePaid?: number;
    customItems?: Array<{ description: string; quantity: number; unit?: string; unit_price: number }>;
    notes?: string;
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<Invoice> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  let customer: Customer | null = null;
  let isGuestOnly = false;

  if (params.customerId) {
    customer = await getCustomerById(params.customerId, targetProviderId);
  } else if (params.mode === "catering") {
    const resolved = await resolveCateringCustomer(
      {
        name: params.cateringCustomerName || "",
        phone: params.cateringCustomerPhone || "",
        address: params.cateringAddress,
        mode: params.cateringCustomerMode === "add_to_customers" ? "add_to_customers" : "bill_only",
      },
      targetProviderId
    );
    customer = resolved.customer;
    isGuestOnly = resolved.isGuestOnly;
  }

  if (!customer) throw new Error("Customer not found");
  const resolvedCustomerId = customer.id;
  const displayCustomerName = isGuestOnly
    ? (params.cateringCustomerName || "Guest Customer").trim()
    : customer.name;
  const displayCustomerPhone = isGuestOnly
    ? (params.cateringCustomerPhone || "").trim()
    : customer.phone;

  const sub =
    params.mode === "catering" ? null : await getSubscriptionByCustomerId(resolvedCustomerId);
  const isCorpInvoice = isCorporateCustomer(customer);
  const requestedBillingMonth = (
    params.billingMonth ||
    (params.periodEnd
      ? params.periodEnd.slice(0, 7)
      : params.periodStart
      ? params.periodStart.slice(0, 7)
      : getTodayDateIST().slice(0, 7))
  ).slice(0, 7);

  let billingMonth = requestedBillingMonth;
  let periodStart = params.periodStart || "";
  let periodEnd = params.periodEnd || "";

  if (!periodStart || !periodEnd) {
    if (params.mode === "auto" && isCorpInvoice && customer.billing_cycle) {
      const computed = computeBillingPeriod({
        billingCycle: customer.billing_cycle,
        billingCycleDay: customer.billing_cycle_day,
        billingMonth: params.billingMonth ? requestedBillingMonth : undefined,
        referenceDate: params.referenceDate || getTodayDateIST(),
        half: params.billingCycleHalf,
      });
      periodStart = periodStart || computed.periodStart;
      periodEnd = periodEnd || computed.periodEnd;
      billingMonth = computed.billingMonth;
    } else {
      const [yearStr, monthStr] = billingMonth.split("-");
      const year = parseInt(yearStr, 10);
      const month = parseInt(monthStr, 10);
      const daysInMonth = new Date(year, month, 0).getDate();
      periodStart = periodStart || `${billingMonth}-01`;
      periodEnd =
        periodEnd || `${billingMonth}-${daysInMonth < 10 ? `0${daysInMonth}` : daysInMonth}`;
    }
  }

  if (periodStart > periodEnd) {
    throw new Error("From Date cannot be later than To Date.");
  }

  const supabase = getActiveSupabase();
  const invoiceId = crypto.randomUUID();
  const invPrefix = params.mode === "catering" ? "CAT" : "INV";
  const invNumber = `${invPrefix}-${billingMonth.replace("-", "")}-${Math.floor(1000 + Math.random() * 9000)}`;

  const items: any[] = [];
  let totalAmount = 0;

  if (params.mode === "catering") {
    // Catering items come from params.customItems below
  } else if (params.mode === "quick") {
    const lunchCount = Math.max(0, Math.round(Number(params.quickLunchCount) || 0));
    const lunchRate = Math.max(0, Number(params.quickLunchRate ?? sub?.lunch_rate ?? 60));
    const dinnerCount = Math.max(0, Math.round(Number(params.quickDinnerCount) || 0));
    const dinnerRate = Math.max(0, Number(params.quickDinnerRate ?? sub?.dinner_rate ?? 60));
    const extraCount = Math.max(0, Math.round(Number(params.quickExtraCount) || 0));
    const extraRate = Math.max(0, Number(params.quickExtraRate ?? sub?.extra_meal_rate ?? 70));

    const rangeLabel =
      params.periodStart && params.periodEnd
        ? `${formatShortPeriodDate(periodStart)} - ${formatShortPeriodDate(periodEnd)}`
        : billingMonth;

    if (lunchCount > 0) {
      const amount = Math.round(lunchCount * lunchRate * 100) / 100;
      const baseLabel = params.quickTiffinLabel?.trim() || "Lunch Tiffins";
      items.push({
        id: crypto.randomUUID(),
        invoice_id: invoiceId,
        description: `${baseLabel} (${rangeLabel})`,
        quantity: lunchCount,
        unit_price: lunchRate,
        amount,
        meal_type: "lunch",
        created_at: new Date().toISOString(),
      });
      totalAmount += amount;
    }

    if (dinnerCount > 0) {
      const amount = Math.round(dinnerCount * dinnerRate * 100) / 100;
      items.push({
        id: crypto.randomUUID(),
        invoice_id: invoiceId,
        description: `Dinner Tiffins (${rangeLabel})`,
        quantity: dinnerCount,
        unit_price: dinnerRate,
        amount,
        meal_type: "dinner",
        created_at: new Date().toISOString(),
      });
      totalAmount += amount;
    }

    if (extraCount > 0) {
      const amount = Math.round(extraCount * extraRate * 100) / 100;
      items.push({
        id: crypto.randomUUID(),
        invoice_id: invoiceId,
        description: `Extra Tiffins (${rangeLabel})`,
        quantity: extraCount,
        unit_price: extraRate,
        amount,
        meal_type: "extra",
        created_at: new Date().toISOString(),
      });
      totalAmount += amount;
    }
  } else {
    // Auto mode: find billable delivery records
    let records: DeliveryRecord[] = [];

    if (supabase) {
      const { data, error } = await supabase
        .from("delivery_records")
        .select("*")
        .eq("customer_id", resolvedCustomerId)
        .gte("delivery_date", periodStart)
        .lte("delivery_date", periodEnd);

      if (error) {
        console.error("Supabase error in generateInvoice (deliveries):", error);
        throw new Error(`Failed to fetch deliveries for invoice: ${error.message}`);
      }
      records = ((data || []) as DeliveryRecord[])
        .map((r) => ({
          ...r,
          status: fromDbDeliveryStatus(r.status),
        }))
        .filter((r) => isBillableDeliveryStatus(r.status));
    } else {
      const store = loadLocalStore();
      records = store.deliveryRecords.filter(
        (r) =>
          r.customer_id === resolvedCustomerId &&
          r.delivery_date >= periodStart &&
          r.delivery_date <= periodEnd &&
          (r.status === "delivered" || r.status === "ordered" || r.status === "extra")
      );
    }

    if (sub?.billing_type === "fixed_monthly") {
      const fixedRate = sub.monthly_rate || 3500;
      items.push({
        id: crypto.randomUUID(),
        invoice_id: invoiceId,
        description: `Monthly Tiffin Subscription (${sub.plan_name})`,
        quantity: 1,
        unit_price: fixedRate,
        amount: fixedRate,
        meal_type: "monthly_fee",
        created_at: new Date().toISOString(),
      });
      totalAmount += fixedRate;

      const extraCount = records.reduce(
        (sum, r) => sum + splitRegularAndExtraTiffins(r, sub, customer).extraQty,
        0
      );
      if (extraCount > 0) {
        const extraRate = sub.extra_meal_rate || 70;
        const extraTotal = extraCount * extraRate;
        items.push({
          id: crypto.randomUUID(),
          invoice_id: invoiceId,
          description: `Extra Guest Tiffins (${extraCount} tiffins @ ₹${extraRate})`,
          quantity: extraCount,
          unit_price: extraRate,
          amount: extraTotal,
          meal_type: "extra",
          created_at: new Date().toISOString(),
        });
        totalAmount += extraTotal;
      }
    } else {
      let breakfastQty = 0;
      let breakfastTotal = 0;
      let lunchQty = 0;
      let lunchTotal = 0;
      let refreshmentQty = 0;
      let refreshmentTotal = 0;
      let dinnerQty = 0;
      let dinnerTotal = 0;
      let extraQty = 0;
      let extraTotal = 0;

      for (const r of records) {
        const split = splitRegularAndExtraTiffins(r, sub, customer);
        if (r.meal_type === "breakfast") {
          breakfastQty += split.regularQty;
          breakfastTotal += split.regularAmount;
        } else if (r.meal_type === "lunch") {
          lunchQty += split.regularQty;
          lunchTotal += split.regularAmount;
        } else if (r.meal_type === "refreshment") {
          refreshmentQty += split.regularQty;
          refreshmentTotal += split.regularAmount;
        } else if (r.meal_type === "dinner") {
          dinnerQty += split.regularQty;
          dinnerTotal += split.regularAmount;
        }
        extraQty += split.extraQty;
        extraTotal += split.extraAmount;
      }

      const isCorp = isCorpInvoice;
      const rangeSuffix =
        isCorp && customer.billing_cycle && customer.billing_cycle !== "monthly"
          ? ` (${formatShortPeriodDate(periodStart)} - ${formatShortPeriodDate(periodEnd)})`
          : "";

      if (breakfastQty > 0) {
        const avgRate = Math.round((breakfastTotal / breakfastQty) * 100) / 100;
        items.push({
          id: crypto.randomUUID(),
          invoice_id: invoiceId,
          description: isCorp
            ? `Corporate Employee Meals (Breakfast)${rangeSuffix}`
            : `Breakfast Meals${rangeSuffix}`,
          quantity: breakfastQty,
          unit_price: avgRate,
          amount: Math.round(breakfastTotal * 100) / 100,
          meal_type: "extra",
          created_at: new Date().toISOString(),
        });
        totalAmount += breakfastTotal;
      }

      if (lunchQty > 0) {
        const rate = isCorp
          ? Math.round((lunchTotal / lunchQty) * 100) / 100
          : sub?.lunch_rate || 60;
        items.push({
          id: crypto.randomUUID(),
          invoice_id: invoiceId,
          description: isCorp
            ? `Corporate Employee Meals (Lunch)${rangeSuffix}`
            : "Monthly Tiffin – Veg Thali (Lunch)",
          quantity: lunchQty,
          unit_price: rate,
          amount: Math.round(lunchTotal * 100) / 100,
          meal_type: "lunch",
          created_at: new Date().toISOString(),
        });
        totalAmount += lunchTotal;
      }

      if (refreshmentQty > 0) {
        const avgRate = Math.round((refreshmentTotal / refreshmentQty) * 100) / 100;
        items.push({
          id: crypto.randomUUID(),
          invoice_id: invoiceId,
          description: isCorp
            ? `Corporate Employee Refreshments${rangeSuffix}`
            : `Refreshments${rangeSuffix}`,
          quantity: refreshmentQty,
          unit_price: avgRate,
          amount: Math.round(refreshmentTotal * 100) / 100,
          meal_type: "extra",
          created_at: new Date().toISOString(),
        });
        totalAmount += refreshmentTotal;
      }

      if (dinnerQty > 0) {
        const rate = isCorp
          ? Math.round((dinnerTotal / dinnerQty) * 100) / 100
          : sub?.dinner_rate || 60;
        items.push({
          id: crypto.randomUUID(),
          invoice_id: invoiceId,
          description: isCorp
            ? `Corporate Employee Meals (Dinner)${rangeSuffix}`
            : "Monthly Tiffin – Dinner (Veg)",
          quantity: dinnerQty,
          unit_price: rate,
          amount: Math.round(dinnerTotal * 100) / 100,
          meal_type: "dinner",
          created_at: new Date().toISOString(),
        });
        totalAmount += dinnerTotal;
      }

      if (extraQty > 0) {
        const rate = isCorp
          ? Math.round((extraTotal / extraQty) * 100) / 100
          : sub?.extra_meal_rate || 70;
        items.push({
          id: crypto.randomUUID(),
          invoice_id: invoiceId,
          description: isCorp
            ? `Extra Guest Tiffins (Corporate)${rangeSuffix}`
            : "Extra Roti / Chapati / Add-on Meals",
          quantity: extraQty,
          unit_price: rate,
          amount: Math.round(extraTotal * 100) / 100,
          meal_type: "extra",
          created_at: new Date().toISOString(),
        });
        totalAmount += extraTotal;
      }
    }
  }

  if (params.customItems && params.customItems.length > 0) {
    params.customItems.forEach((ci) => {
      const qty = Math.max(1, Math.round(Number(ci.quantity) || 1));
      const unitPrice = Number(ci.unit_price) || 0;
      const amount = Math.round(qty * unitPrice * 100) / 100;
      items.push({
        id: crypto.randomUUID(),
        invoice_id: invoiceId,
        description: ci.description,
        quantity: qty,
        unit_price: unitPrice,
        amount,
        meal_type: "extra",
        created_at: new Date().toISOString(),
      });
      totalAmount += amount;
    });
  }

  if (params.mode === "quick" && items.length === 0) {
    throw new Error("Please enter at least 1 tiffin taken (Lunch, Dinner, or Extra) or add a custom item.");
  }

  if (params.mode === "catering" && items.length === 0) {
    throw new Error("Please add at least 1 catering item with quantity and price.");
  }

  let finalTotal = totalAmount;
  const discount = Number(params.discount) || 0;
  if (discount > 0) {
    items.push({
      id: crypto.randomUUID(),
      invoice_id: invoiceId,
      description: "Discount / Loyalty Adjustment",
      quantity: 1,
      unit_price: -discount,
      amount: -discount,
      meal_type: "discount",
      created_at: new Date().toISOString(),
    });
    finalTotal -= discount;
  }

  const deliveryCharges = Number(params.deliveryCharges) || 0;
  if (deliveryCharges > 0) {
    items.push({
      id: crypto.randomUUID(),
      invoice_id: invoiceId,
      description: "Delivery Charges",
      quantity: 1,
      unit_price: deliveryCharges,
      amount: deliveryCharges,
      meal_type: "adjustment",
      created_at: new Date().toISOString(),
    });
    finalTotal += deliveryCharges;
  }

  const gstPercent = Number(params.gstPercent) || 0;
  const gstAmount = gstPercent > 0 ? Math.round(((Math.max(0, finalTotal) * gstPercent) / 100) * 100) / 100 : 0;
  if (gstAmount > 0) {
    items.push({
      id: crypto.randomUUID(),
      invoice_id: invoiceId,
      description: `GST (${gstPercent}%)`,
      quantity: 1,
      unit_price: gstAmount,
      amount: gstAmount,
      meal_type: "adjustment",
      created_at: new Date().toISOString(),
    });
    finalTotal += gstAmount;
  }

  const totalAmountCalculated = Math.max(0, Math.round(finalTotal * 100) / 100);
  const advancePaid = Number(params.advancePaid) || 0;
  const advancePaidAmount = Math.min(advancePaid, totalAmountCalculated);
  const balanceDue = Math.max(0, Math.round((totalAmountCalculated - advancePaidAmount) * 100) / 100);

  const todayIst = getTodayDateIST();
  const resolvedInvoiceDate =
    params.invoiceDate && /^\d{4}-\d{2}-\d{2}$/.test(params.invoiceDate)
      ? params.invoiceDate
      : todayIst;

  const settings = await getBusinessSettings(targetProviderId);
  const dueDateStr = computeDueDateIso(
    resolvedInvoiceDate,
    isCorpInvoice ? customer.payment_terms_days : undefined,
    Number(settings?.due_days_after_issue ?? 7)
  );

  const invoiceCreatedAt =
    resolvedInvoiceDate === todayIst
      ? new Date().toISOString()
      : `${resolvedInvoiceDate}T06:30:00.000Z`;

  const cycleSuffix =
    isCorpInvoice && customer.billing_cycle
      ? ` • ${formatBillingCycleLabel(customer.billing_cycle, customer.billing_cycle_day)}`
      : "";
  const defaultNotes =
    params.mode === "catering"
      ? `Catering Bill for ${displayCustomerName} (${displayCustomerPhone}) — Event Date: ${periodStart}`
      : params.mode === "quick" && params.periodStart && params.periodEnd
        ? `Quick Bill for ${displayCustomerName} (${formatShortPeriodDate(periodStart)} - ${formatShortPeriodDate(periodEnd)})`
        : isCorpInvoice && periodStart && periodEnd
          ? `Corporate Bill for ${displayCustomerName} (${formatShortPeriodDate(periodStart)} - ${formatShortPeriodDate(periodEnd)})${cycleSuffix}`
          : `Invoice for ${displayCustomerName} - ${billingMonth}`;

  let finalRawNotes = params.notes || defaultNotes;
  if (isGuestOnly) {
    const { cleanNotes, meta } = parseCateringMetaFromNotes(finalRawNotes);
    finalRawNotes = buildNotesWithCateringMeta(cleanNotes, {
      ...meta,
      guestName: displayCustomerName,
      guestPhone: displayCustomerPhone,
      guestAddress: params.cateringAddress?.trim() || "Catering / Event Order",
    });
  }

  const invoiceRow = {
    id: invoiceId,
    customer_id: resolvedCustomerId,
    invoice_number: invNumber,
    billing_month: billingMonth,
    period_start: periodStart,
    period_end: periodEnd,
    total_amount: totalAmountCalculated,
    paid_amount: advancePaidAmount,
    balance_due: balanceDue,
    status: (balanceDue === 0 ? "paid" : advancePaidAmount > 0 ? "partially_paid" : "issued") as any,
    due_date: dueDateStr,
    notes: finalRawNotes,
    created_at: invoiceCreatedAt,
    updated_at: new Date().toISOString(),
  };

  const enrichedInvoiceMeta = {
    order_type: params.orderType || (params.mode === "catering" ? "Catering Order" : "Daily Tiffin"),
    subtotal: Math.round(totalAmount * 100) / 100,
    discount_amount: discount,
    delivery_charges: deliveryCharges,
    gst_amount: gstAmount,
    advance_paid: advancePaidAmount,
  };

  if (supabase) {
    const { error: invErr } = await supabase.from("invoices").insert(invoiceRow);
    if (invErr) {
      console.error("Supabase error in generateInvoice:", invErr);
      throw new Error(`Failed to create invoice: ${invErr.message}`);
    }

    if (items.length > 0) {
      const itemsToInsert = items.map((it: any) => ({
        id: crypto.randomUUID(),
        invoice_id: invoiceId,
        description: it.description,
        quantity: Math.round(Number(it.quantity) || 1),
        unit_price: it.unit_price,
        amount: it.amount,
        meal_type: it.meal_type || "lunch",
        created_at: new Date().toISOString(),
      }));
      const { error: itemsErr } = await supabase.from("invoice_items").insert(itemsToInsert);
      if (itemsErr) {
        console.error("Supabase error inserting invoice_items:", itemsErr);
      }
    }

    if (params.mode !== "catering") {
      await addNotification({
        customer_id: resolvedCustomerId,
        title: `New Invoice Issued (${invNumber})`,
        message: `Your meal bill (${formatShortPeriodDate(periodStart)} - ${formatShortPeriodDate(periodEnd)}) of ₹${invoiceRow.total_amount} is ready. Due by ${invoiceRow.due_date}.`,
        type: "invoice",
      });
    }

    return formatInvoiceRecord({ ...invoiceRow, ...enrichedInvoiceMeta, items, customer });
  }

  // Local fallback
  const store = loadLocalStore();
  const invoice: Invoice = {
    ...invoiceRow,
    ...enrichedInvoiceMeta,
    items,
  };
  store.invoices.push(invoice);
  saveLocalStore(store);

  return formatInvoiceRecord({ ...invoice, customer });
}

// ----------------------------------------------------------------------
// PAYMENTS
// ----------------------------------------------------------------------
export async function getPayments(
  filter?: { customerId?: string },
  providerId?: string
): Promise<Payment[]> {
  const supabase = getActiveSupabase();
  if (supabase) {
    let q = supabase
      .from("payments")
      .select("*, customer:customers(*), invoice:invoices(*)")
      .order("payment_date", { ascending: false });

    if (filter?.customerId) q = q.eq("customer_id", filter.customerId);
    const { data, error } = await q;

    if (error) {
      console.error("Supabase error in getPayments:", error);
      throw new Error(`Failed to fetch payments: ${error.message}`);
    }
    return ((data || []) as any[])
      .filter(
        (p) =>
          !providerId ||
          (p.customer?.provider_id || DEFAULT_PROVIDER_ID) === providerId
      )
      .map((p) => ({
        ...p,
        customer: p.customer ? formatCustomerRecord(p.customer) : p.customer,
      })) as Payment[];
  }

  const store = loadLocalStore();
  let list = [...store.payments];
  if (filter?.customerId) list = list.filter((p) => p.customer_id === filter.customerId);

  return list
    .map((p) => ({
      ...p,
      customer: store.customers.find((c) => c.id === p.customer_id),
      invoice: store.invoices.find((inv) => inv.id === p.invoice_id),
    }))
    .filter(
      (p) =>
        !providerId ||
        (p.customer?.provider_id || DEFAULT_PROVIDER_ID) === providerId
    )
    .map((p) => ({
      ...p,
      customer: p.customer ? formatCustomerRecord(p.customer) : p.customer,
    }))
    .sort((a, b) => b.payment_date.localeCompare(a.payment_date));
}

export async function recordPayment(
  params: {
    customerId: string;
    invoiceId?: string;
    amount: number;
    paymentMethod: any;
    transactionId?: string;
    notes?: string;
  },
  providerId?: string
): Promise<Payment> {
  if (providerId) {
    const owned = await getCustomerById(params.customerId, providerId);
    if (!owned) throw new Error("Customer not found in your provider account.");
  }
  const paymentId = crypto.randomUUID();
  const receiptNum = `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const now = new Date().toISOString();

  // Validate invoiceId is valid UUID if provided
  const validInvoiceId =
    params.invoiceId && isValidUUID(params.invoiceId) ? params.invoiceId : null;

  const paymentRow = {
    id: paymentId,
    customer_id: params.customerId,
    invoice_id: validInvoiceId,
    amount: params.amount,
    payment_method: params.paymentMethod || "upi",
    transaction_id: params.transactionId || `TXN-${Date.now()}`,
    status: "completed",
    payment_date: now,
    receipt_number: receiptNum,
    notes: params.notes || null,
    recorded_by: null,
    created_at: now,
  };

  const supabase = getActiveSupabase();
  if (supabase) {
    // Idempotency: avoid duplicate recording for the same gateway transaction ID
    if (params.transactionId) {
      const { data: existingPayment } = await supabase
        .from("payments")
        .select("*")
        .eq("transaction_id", params.transactionId)
        .eq("status", "completed")
        .maybeSingle();

      if (existingPayment) {
        const customer = await getCustomerById(params.customerId);
        return { ...existingPayment, customer } as Payment;
      }
    }

    const { data, error } = await supabase.from("payments").insert(paymentRow).select().single();
    if (error) {
      console.error("Supabase error in recordPayment:", error);
      throw new Error(`Failed to record payment: ${error.message}`);
    }

    // Update invoice balance and status if linked to invoice
    if (validInvoiceId) {
      const { data: inv, error: invFetchErr } = await supabase
        .from("invoices")
        .select("*")
        .eq("id", validInvoiceId)
        .maybeSingle();

      if (invFetchErr) {
        throw new Error(`Payment saved, but failed to load invoice: ${invFetchErr.message}`);
      }

      if (inv) {
        const newPaid = Math.round((Number(inv.paid_amount || 0) + Number(params.amount)) * 100) / 100;
        const rawBalance = Number(inv.total_amount) - newPaid;
        const newBalance = rawBalance <= 0.01 ? 0 : Math.round(rawBalance * 100) / 100;
        const newStatus =
          newBalance === 0 ? "paid" : newPaid > 0 ? "partially_paid" : inv.status;

        const { error: invUpdateErr } = await supabase
          .from("invoices")
          .update({
            paid_amount: newPaid,
            balance_due: newBalance,
            status: newStatus,
            updated_at: now,
          })
          .eq("id", validInvoiceId);

        if (invUpdateErr) {
          throw new Error(`Payment saved, but failed to mark invoice paid: ${invUpdateErr.message}`);
        }
      }
    }

    await addNotification({
      customer_id: params.customerId,
      title: "Payment Received Successfully",
      message: `Payment of ₹${params.amount} received with receipt ${receiptNum}. Thank you!`,
      type: "payment",
    });

    const customer = await getCustomerById(params.customerId);
    return { ...data, customer } as Payment;
  }

  // Local fallback
  const store = loadLocalStore();
  if (params.transactionId) {
    const existingLocal = store.payments.find(
      (p) => p.transaction_id === params.transactionId && p.status === "completed"
    );
    if (existingLocal) {
      return { ...existingLocal, customer: store.customers.find((c) => c.id === params.customerId) };
    }
  }
  const payment: Payment = {
    id: paymentId,
    customer_id: params.customerId,
    invoice_id: params.invoiceId,
    amount: params.amount,
    payment_method: params.paymentMethod,
    transaction_id: params.transactionId || `TXN-${Date.now()}`,
    status: "completed",
    payment_date: now,
    receipt_number: receiptNum,
    notes: params.notes || "",
    created_at: now,
  };

  store.payments.push(payment);
  if (params.invoiceId) {
    const invIndex = store.invoices.findIndex((inv) => inv.id === params.invoiceId);
    if (invIndex >= 0) {
      const inv = store.invoices[invIndex];
      const newPaid = Math.round((inv.paid_amount + params.amount) * 100) / 100;
      const rawBalance = inv.total_amount - newPaid;
      const newBalance = rawBalance <= 0.01 ? 0 : Math.round(rawBalance * 100) / 100;
      store.invoices[invIndex] = {
        ...inv,
        paid_amount: newPaid,
        balance_due: newBalance,
        status: newBalance === 0 ? "paid" : newPaid > 0 ? "partially_paid" : inv.status,
        updated_at: now,
      };
    }
  }

  saveLocalStore(store);
  return { ...payment, customer: store.customers.find((c) => c.id === params.customerId) };
}

export async function updateInvoicePaymentStatus(
  params: {
    invoiceId: string;
    status: "paid" | "partially_paid" | "issued" | "overdue" | "cancelled";
    amount?: number;
    paymentMethod?: string;
    transactionId?: string;
    notes?: string;
  },
  providerId?: string
): Promise<Invoice | null> {
  const existing = await getInvoiceById(params.invoiceId, providerId);
  if (!existing) return null;

  const balanceDue = Number(existing.balance_due || 0);

  if (params.status === "paid") {
    if (balanceDue > 0) {
      await recordPayment({
        customerId: existing.customer_id,
        invoiceId: existing.id,
        amount: balanceDue,
        paymentMethod: params.paymentMethod || "upi",
        transactionId: params.transactionId,
        notes: params.notes || "Marked as Paid from Dashboard",
      });
    } else if (existing.status !== "paid") {
      const supabase = getActiveSupabase();
      const now = new Date().toISOString();
      if (supabase) {
        await supabase
          .from("invoices")
          .update({ status: "paid", balance_due: 0, updated_at: now })
          .eq("id", existing.id);
      } else {
        const store = loadLocalStore();
        const idx = store.invoices.findIndex((i) => i.id === existing.id);
        if (idx >= 0) {
          store.invoices[idx] = { ...store.invoices[idx], status: "paid", balance_due: 0, updated_at: now };
          saveLocalStore(store);
        }
      }
    }
    return getInvoiceById(existing.id);
  }

  if (params.status === "partially_paid") {
    const requested = Number(params.amount || 0);
    if (!requested || requested <= 0) {
      throw new Error("Please enter a valid payment amount greater than zero.");
    }
    const payAmt = balanceDue > 0 ? Math.min(balanceDue, requested) : requested;
    await recordPayment({
      customerId: existing.customer_id,
      invoiceId: existing.id,
      amount: payAmt,
      paymentMethod: params.paymentMethod || "upi",
      transactionId: params.transactionId,
      notes: params.notes || "Partial payment recorded from Dashboard",
    });
    return getInvoiceById(existing.id);
  }

  // Update invoice status directly (issued, overdue, cancelled)
  const supabase = getActiveSupabase();
  const now = new Date().toISOString();
  if (supabase) {
    const { error } = await supabase
      .from("invoices")
      .update({
        status: params.status,
        ...(params.notes !== undefined ? { notes: params.notes } : {}),
        updated_at: now,
      })
      .eq("id", existing.id);

    if (error) {
      throw new Error(`Failed to update invoice status: ${error.message}`);
    }
  } else {
    const store = loadLocalStore();
    const idx = store.invoices.findIndex((i) => i.id === existing.id);
    if (idx >= 0) {
      store.invoices[idx] = {
        ...store.invoices[idx],
        status: params.status,
        ...(params.notes !== undefined ? { notes: params.notes } : {}),
        updated_at: now,
      };
      saveLocalStore(store);
    }
  }

  return getInvoiceById(existing.id);
}

export async function updateInvoiceDetails(
  params: {
    invoiceId: string;
    items?: Array<{
      description: string;
      quantity: number;
      unit?: string;
      unit_price: number;
      meal_type?: string;
    }>;
    discount?: number;
    deliveryCharges?: number;
    gstPercent?: number;
    totalAmount?: number;
    status?: "paid" | "partially_paid" | "issued" | "overdue" | "cancelled";
    paidAmount?: number;
    paymentMethod?: string;
    invoiceDate?: string;
    dueDate?: string;
    notes?: string;
  },
  providerId?: string
): Promise<Invoice | null> {
  if (providerId) {
    const ownedInv = await getInvoiceById(params.invoiceId, providerId);
    if (!ownedInv) return null;
  }
  const supabase = getActiveSupabase();
  const now = new Date().toISOString();

  // Fetch raw invoice so any embedded <!--CAT:{...}--> metadata in notes is preserved
  let rawInv: any = null;
  if (supabase) {
    const { data, error } = await supabase
      .from("invoices")
      .select("*, items:invoice_items(*), customer:customers(*)")
      .eq("id", params.invoiceId)
      .maybeSingle();
    if (error) throw new Error(`Failed to fetch invoice: ${error.message}`);
    rawInv = data;
  } else {
    const store = loadLocalStore();
    rawInv = store.invoices.find((i) => i.id === params.invoiceId) || null;
  }

  if (!rawInv) return null;

  const { cleanNotes, meta } = parseCateringMetaFromNotes(rawInv.notes);
  const hasCatMeta = Boolean(rawInv.notes && String(rawInv.notes).includes("<!--CAT:"));
  const updatedHumanNote = params.notes !== undefined ? params.notes.trim() : cleanNotes;
  const finalNotes = hasCatMeta
    ? buildNotesWithCateringMeta(updatedHumanNote, meta)
    : updatedHumanNote;

  // Rebuild line items if provided
  let nextItems: any[] | null = null;
  let computedTotal = Number(rawInv.total_amount || 0);

  if (params.items && params.items.length > 0) {
    nextItems = [];
    let subtotal = 0;

    for (const it of params.items) {
      const qty = Math.max(1, Math.round(Number(it.quantity) || 1));
      const unitPrice = Math.max(0, Number(it.unit_price) || 0);
      const amt = Math.round(qty * unitPrice * 100) / 100;
      subtotal += amt;
      nextItems.push({
        id: crypto.randomUUID(),
        invoice_id: params.invoiceId,
        description: it.description.trim() || "Meal / Service Item",
        quantity: qty,
        unit_price: unitPrice,
        amount: amt,
        meal_type: it.meal_type || "lunch",
        created_at: now,
      });
    }

    const disc = Math.max(0, Number(params.discount) || 0);
    let running = subtotal;
    if (disc > 0) {
      nextItems.push({
        id: crypto.randomUUID(),
        invoice_id: params.invoiceId,
        description: "Discount / Loyalty Adjustment",
        quantity: 1,
        unit_price: -disc,
        amount: -disc,
        meal_type: "discount",
        created_at: now,
      });
      running -= disc;
    }

    const deliv = Math.max(0, Number(params.deliveryCharges) || 0);
    if (deliv > 0) {
      nextItems.push({
        id: crypto.randomUUID(),
        invoice_id: params.invoiceId,
        description: "Delivery Charges",
        quantity: 1,
        unit_price: deliv,
        amount: deliv,
        meal_type: "adjustment",
        created_at: now,
      });
      running += deliv;
    }

    const gstPct = Math.max(0, Number(params.gstPercent) || 0);
    const gstAmt = gstPct > 0 ? Math.round(((Math.max(0, running) * gstPct) / 100) * 100) / 100 : 0;
    if (gstAmt > 0) {
      nextItems.push({
        id: crypto.randomUUID(),
        invoice_id: params.invoiceId,
        description: `GST (${gstPct}%)`,
        quantity: 1,
        unit_price: gstAmt,
        amount: gstAmt,
        meal_type: "adjustment",
        created_at: now,
      });
      running += gstAmt;
    }

    computedTotal = Math.max(0, Math.round(running * 100) / 100);
  } else if (params.totalAmount !== undefined && Number(params.totalAmount) >= 0) {
    computedTotal = Math.round(Number(params.totalAmount) * 100) / 100;
  }

  // Determine target paidAmount & invoice status
  const requestedStatus = params.status || (rawInv.status as any);
  let targetPaid = Number(rawInv.paid_amount || 0);
  let finalStatus: string = requestedStatus;

  if (requestedStatus === "paid") {
    targetPaid = computedTotal;
    finalStatus = "paid";
  } else if (requestedStatus === "issued" || requestedStatus === "overdue") {
    targetPaid = 0;
    finalStatus = requestedStatus;
  } else if (requestedStatus === "partially_paid") {
    const rawPaid =
      params.paidAmount !== undefined ? Number(params.paidAmount) : Number(rawInv.paid_amount || 0);
    targetPaid = Math.max(0, Math.min(computedTotal, Math.round(rawPaid * 100) / 100));
    finalStatus = targetPaid >= computedTotal && computedTotal > 0 ? "paid" : targetPaid > 0 ? "partially_paid" : "issued";
  } else if (requestedStatus === "cancelled") {
    targetPaid = 0;
    finalStatus = "cancelled";
  } else {
    targetPaid = Math.min(computedTotal, targetPaid);
  }

  const finalBalance =
    finalStatus === "cancelled"
      ? 0
      : Math.max(0, Math.round((computedTotal - targetPaid) * 100) / 100);

  if (finalStatus !== "cancelled") {
    if (finalBalance <= 0.01 && computedTotal > 0 && requestedStatus !== "issued" && requestedStatus !== "overdue") {
      finalStatus = "paid";
    } else if (targetPaid > 0 && finalBalance > 0) {
      finalStatus = "partially_paid";
    }
  }

  const nextCreatedAt =
    params.invoiceDate && /^\d{4}-\d{2}-\d{2}$/.test(params.invoiceDate)
      ? `${params.invoiceDate}T06:30:00.000Z`
      : rawInv.created_at;
  const nextDueDate =
    params.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(params.dueDate)
      ? params.dueDate
      : rawInv.due_date;

  if (supabase) {
    const { error: updErr } = await supabase
      .from("invoices")
      .update({
        total_amount: computedTotal,
        paid_amount: targetPaid,
        balance_due: finalBalance,
        status: finalStatus,
        due_date: nextDueDate,
        notes: finalNotes,
        created_at: nextCreatedAt,
        updated_at: now,
      })
      .eq("id", params.invoiceId);

    if (updErr) {
      throw new Error(`Failed to update invoice: ${updErr.message}`);
    }

    if (nextItems) {
      await supabase.from("invoice_items").delete().eq("invoice_id", params.invoiceId);
      if (nextItems.length > 0) {
        const { error: itemsErr } = await supabase.from("invoice_items").insert(nextItems);
        if (itemsErr) {
          throw new Error(`Invoice updated, but failed to update line items: ${itemsErr.message}`);
        }
      }
    }

    // Keep linked payments table synchronized so Reports, Payments Ledger & Dashboard stay accurate
    const { data: linkedPayments } = await supabase
      .from("payments")
      .select("*")
      .eq("invoice_id", params.invoiceId);

    const existingSum = (linkedPayments || []).reduce(
      (s: number, p: any) => s + Number(p.amount || 0),
      0
    );

    if (Math.abs(existingSum - targetPaid) > 0.01) {
      if (targetPaid <= 0) {
        await supabase.from("payments").delete().eq("invoice_id", params.invoiceId);
      } else if (existingSum < targetPaid) {
        const diff = Math.round((targetPaid - existingSum) * 100) / 100;
        const receiptNum = `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        await supabase.from("payments").insert({
          id: crypto.randomUUID(),
          customer_id: rawInv.customer_id,
          invoice_id: params.invoiceId,
          amount: diff,
          payment_method: params.paymentMethod || "upi",
          transaction_id: `EDIT-${Date.now()}`,
          status: "completed",
          payment_date: now,
          receipt_number: receiptNum,
          notes: `Payment updated on invoice ${rawInv.invoice_number}`,
          recorded_by: null,
          created_at: now,
        });
      } else {
        // Price decreased or paid amount lowered below existing sum: replace linked payment rows cleanly
        await supabase.from("payments").delete().eq("invoice_id", params.invoiceId);
        const receiptNum =
          linkedPayments?.[0]?.receipt_number ||
          `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        await supabase.from("payments").insert({
          id: crypto.randomUUID(),
          customer_id: rawInv.customer_id,
          invoice_id: params.invoiceId,
          amount: targetPaid,
          payment_method: params.paymentMethod || linkedPayments?.[0]?.payment_method || "upi",
          transaction_id: linkedPayments?.[0]?.transaction_id || `EDIT-${Date.now()}`,
          status: "completed",
          payment_date: linkedPayments?.[0]?.payment_date || now,
          receipt_number: receiptNum,
          notes: `Adjusted payment on invoice ${rawInv.invoice_number}`,
          recorded_by: null,
          created_at: now,
        });
      }
    }
  } else {
    const store = loadLocalStore();
    const idx = store.invoices.findIndex((i) => i.id === params.invoiceId);
    if (idx >= 0) {
      store.invoices[idx] = {
        ...store.invoices[idx],
        total_amount: computedTotal,
        paid_amount: targetPaid,
        balance_due: finalBalance,
        status: finalStatus as any,
        due_date: nextDueDate,
        notes: finalNotes,
        created_at: nextCreatedAt,
        updated_at: now,
        ...(nextItems ? { items: nextItems } : {}),
      };

      const linked = store.payments.filter((p) => p.invoice_id === params.invoiceId);
      const existingSum = linked.reduce((s, p) => s + Number(p.amount || 0), 0);
      if (Math.abs(existingSum - targetPaid) > 0.01) {
        if (targetPaid <= 0) {
          store.payments = store.payments.filter((p) => p.invoice_id !== params.invoiceId);
        } else if (existingSum < targetPaid) {
          const diff = Math.round((targetPaid - existingSum) * 100) / 100;
          store.payments.push({
            id: crypto.randomUUID(),
            customer_id: rawInv.customer_id,
            invoice_id: params.invoiceId,
            amount: diff,
            payment_method: (params.paymentMethod || "upi") as any,
            transaction_id: `EDIT-${Date.now()}`,
            status: "completed",
            payment_date: now,
            receipt_number: `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
            notes: `Payment updated on invoice ${rawInv.invoice_number}`,
            created_at: now,
          });
        } else {
          store.payments = store.payments.filter((p) => p.invoice_id !== params.invoiceId);
          store.payments.push({
            id: crypto.randomUUID(),
            customer_id: rawInv.customer_id,
            invoice_id: params.invoiceId,
            amount: targetPaid,
            payment_method: (params.paymentMethod || linked[0]?.payment_method || "upi") as any,
            transaction_id: linked[0]?.transaction_id || `EDIT-${Date.now()}`,
            status: "completed",
            payment_date: linked[0]?.payment_date || now,
            receipt_number:
              linked[0]?.receipt_number ||
              `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
            notes: `Adjusted payment on invoice ${rawInv.invoice_number}`,
            created_at: now,
          });
        }
      }

      saveLocalStore(store);
    }
  }

  await logAudit({
    actor_email: "admin",
    action: "update_invoice",
    record_type: "invoice",
    record_id: params.invoiceId,
    new_values: { total_amount: computedTotal, paid_amount: targetPaid, status: finalStatus },
  });

  return getInvoiceById(params.invoiceId);
}

export async function deleteInvoiceById(
  invoiceId: string,
  providerId?: string
): Promise<boolean> {
  if (providerId) {
    const owned = await getInvoiceById(invoiceId, providerId);
    if (!owned) return false;
  }
  const supabase = getActiveSupabase();
  if (supabase) {
    // Delete any payments strictly tied to this invoice so reports and ledger stay clean
    await supabase.from("payments").delete().eq("invoice_id", invoiceId);
    await supabase.from("invoice_items").delete().eq("invoice_id", invoiceId);
    const { error } = await supabase.from("invoices").delete().eq("id", invoiceId);
    if (error) {
      throw new Error(`Failed to delete invoice: ${error.message}`);
    }
    return true;
  }

  const store = loadLocalStore();
  const prevLen = store.invoices.length;
  store.invoices = store.invoices.filter((i) => i.id !== invoiceId);
  store.payments = store.payments.filter((p) => p.invoice_id !== invoiceId);
  saveLocalStore(store);
  return store.invoices.length < prevLen;
}

// ----------------------------------------------------------------------
// NOTIFICATIONS & AUDIT LOGS
// ----------------------------------------------------------------------
export async function getNotifications(customerId?: string): Promise<Notification[]> {
  const supabase = getActiveSupabase();
  if (supabase) {
    let q = supabase.from("notifications").select("*").order("created_at", { ascending: false });
    if (customerId) q = q.eq("customer_id", customerId);
    const { data, error } = await q;

    if (error) {
      console.error("Supabase error in getNotifications:", error);
      throw new Error(`Failed to fetch notifications: ${error.message}`);
    }
    return (data || []) as Notification[];
  }

  const store = loadLocalStore();
  let list = [...store.notifications];
  if (customerId) list = list.filter((n) => n.customer_id === customerId);
  return list.sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function addNotification(params: {
  customer_id: string;
  title: string;
  message: string;
  type: any;
}): Promise<Notification> {
  const notifRow = {
    id: crypto.randomUUID(),
    customer_id: params.customer_id,
    title: params.title,
    message: params.message,
    type: params.type,
    is_read: false,
    created_at: new Date().toISOString(),
  };

  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase.from("notifications").insert(notifRow).select().single();
    if (error) {
      console.error("Supabase error in addNotification:", error);
    }
    return (data || notifRow) as Notification;
  }

  const store = loadLocalStore();
  store.notifications.push(notifRow as Notification);
  saveLocalStore(store);
  return notifRow as Notification;
}

export async function markNotificationAsRead(id: string): Promise<void> {
  const supabase = getActiveSupabase();
  if (supabase) {
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    return;
  }

  const store = loadLocalStore();
  const notif = store.notifications.find((n) => n.id === id);
  if (notif) {
    notif.is_read = true;
    saveLocalStore(store);
  }
}

export async function getAuditLogs(): Promise<AuditLog[]> {
  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) {
      console.error("Supabase error in getAuditLogs:", error);
      return [];
    }
    return (data || []) as AuditLog[];
  }

  const store = loadLocalStore();
  return [...store.auditLogs].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

async function logAudit(params: {
  actor_email: string;
  action: string;
  record_type: string;
  record_id?: string;
  previous_values?: Record<string, any>;
  new_values?: Record<string, any>;
}) {
  const logRow = {
    id: crypto.randomUUID(),
    user_id: null,
    actor_email: params.actor_email,
    action: params.action,
    record_type: params.record_type,
    record_id: params.record_id && isValidUUID(params.record_id) ? params.record_id : null,
    previous_values: params.previous_values || null,
    new_values: params.new_values || null,
    created_at: new Date().toISOString(),
  };

  const supabase = getActiveSupabase();
  if (supabase) {
    try {
      await supabase.from("audit_logs").insert(logRow);
    } catch { }
    return;
  }

  const store = loadLocalStore();
  store.auditLogs.push(logRow as any);
}

// ----------------------------------------------------------------------
// DASHBOARD & REPORTS AGGREGATION
// ----------------------------------------------------------------------
export async function getAdminDashboardStats(
  providerId: string = DEFAULT_PROVIDER_ID
) {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const todayStr = getTodayDateIST();
  const currentMonth = todayStr.slice(0, 7);

  const supabase = getActiveSupabase();
  if (supabase) {
    const [
      custRes,
      { data: todayDeliveries, error: dErr },
      { data: monthInvoices },
      { data: rawPendingInvoices },
      { data: recentPayments },
    ] = await Promise.all([
      supabase
        .from("customers")
        .select("id, provider_id, status, join_date, company, customer_number")
        .eq("provider_id", targetProviderId),
      supabase.from("delivery_records").select("*").eq("delivery_date", todayStr),
      supabase
        .from("invoices")
        .select("customer_id, total_amount, paid_amount, balance_due, status")
        .eq("billing_month", currentMonth),
      supabase
        .from("invoices")
        .select("*, items:invoice_items(*), customer:customers(*)")
        .gt("balance_due", 0)
        .neq("status", "cancelled")
        .order("created_at", { ascending: false }),
      supabase
        .from("payments")
        .select("*, customer:customers(*)")
        .order("payment_date", { ascending: false })
        .limit(50),
    ]);

    let allCusts: any[] | null = custRes.data as any;
    let cErr = custRes.error;
    if (cErr && isMissingMultiTenantSchemaError(cErr)) {
      const fb = await supabase
        .from("customers")
        .select("id, status, join_date, company, customer_number");
      allCusts = fb.data as any;
      cErr = fb.error;
    }

    if (cErr) {
      console.error("Supabase error in getAdminDashboardStats (customers):", cErr);
      throw new Error(`Failed to load customer statistics: ${cErr.message}`);
    }

    const providerCustomerIdSet = new Set((allCusts || []).map((c: any) => c.id));
    const customers = (allCusts || []).filter(
      (c: any) =>
        !String(c.customer_number || "").startsWith("WALKIN-CAT") &&
        c.company !== "__SYSTEM_WALKIN__"
    );
    const totalCustomers = customers.length;
    const activeCustomers = customers.filter((c: any) => c.status === "active").length;
    const newCustomersThisMonth = customers.filter(
      (c: any) => c.join_date && c.join_date.startsWith(currentMonth)
    ).length;

    if (dErr) {
      console.error("Supabase error in getAdminDashboardStats (deliveries):", dErr);
      throw new Error(`Failed to load delivery statistics: ${dErr.message}`);
    }

    const deliveries = (todayDeliveries || [])
      .filter((r: any) => providerCustomerIdSet.has(r.customer_id))
      .map((r: any) => ({
        ...r,
        status: fromDbDeliveryStatus(r.status),
      }));
    const lunchDelivered = deliveries
      .filter((r: any) => r.meal_type === "lunch" && isBillableDeliveryStatus(r.status))
      .reduce((sum: number, r: any) => sum + Math.max(1, Number(r.quantity) || 1), 0);
    const lunchPending = deliveries.filter(
      (r: any) =>
        r.meal_type === "lunch" && r.status === "pending"
    ).length;

    const dinnerDelivered = deliveries
      .filter((r: any) => r.meal_type === "dinner" && isBillableDeliveryStatus(r.status))
      .reduce((sum: number, r: any) => sum + Math.max(1, Number(r.quantity) || 1), 0);
    const dinnerPending = deliveries.filter(
      (r: any) =>
        r.meal_type === "dinner" && r.status === "pending"
    ).length;

    const totalMealsDeliveredToday = lunchDelivered + dinnerDelivered;

    const invoices = (monthInvoices || []).filter(
      (inv: any) => providerCustomerIdSet.has(inv.customer_id) && inv.status !== "cancelled"
    );
    const monthlyRevenue = invoices.reduce((sum: number, inv: any) => sum + Number(inv.total_amount || 0), 0);
    const collectedPayments = invoices.reduce((sum: number, inv: any) => sum + Number(inv.paid_amount || 0), 0);
    const pendingDues = invoices.reduce((sum: number, inv: any) => sum + Number(inv.balance_due || 0), 0);

    const pendingInvoices = ((rawPendingInvoices || []) as any[])
      .filter((inv) => providerCustomerIdSet.has(inv.customer_id))
      .map(formatInvoiceRecord)
      .filter((inv) => Number(inv.balance_due || 0) > 0 && inv.status !== "cancelled");
    const totalPendingDues = pendingInvoices.reduce(
      (sum, inv) => sum + Number(inv.balance_due || 0),
      0
    );

    const scopedRecentPayments = (recentPayments || [])
      .filter((p: any) => providerCustomerIdSet.has(p.customer_id))
      .slice(0, 5);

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
      totalPendingDues,
      pendingPaymentsCount: pendingInvoices.length,
      pendingInvoices,
      recentPayments: scopedRecentPayments,
    };
  }

  // Local fallback
  const store = loadLocalStore();
  const providerCustomers = store.customers.filter(
    (c) => (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
  );
  const providerCustIdSet = new Set(providerCustomers.map((c) => c.id));
  const visibleLocalCustomers = providerCustomers.filter(
    (c) =>
      !String(c.customer_number || "").startsWith("WALKIN-CAT") &&
      c.company !== "__SYSTEM_WALKIN__"
  );
  const totalCustomers = visibleLocalCustomers.length;
  const activeCustomers = visibleLocalCustomers.filter((c) => c.status === "active").length;
  const newCustomersThisMonth = visibleLocalCustomers.filter(
    (c) => c.join_date && c.join_date.startsWith(currentMonth)
  ).length;

  const todayDeliveries = store.deliveryRecords.filter(
    (r) => r.delivery_date === todayStr && providerCustIdSet.has(r.customer_id)
  );
  const lunchDelivered = todayDeliveries
    .filter(
      (r) => r.meal_type === "lunch" && (r.status === "delivered" || r.status === "ordered" || r.status === "extra")
    )
    .reduce((sum, r) => sum + Math.max(1, Number(r.quantity) || 1), 0);
  const lunchPending = todayDeliveries.filter(
    (r) => r.meal_type === "lunch" && (r.status === "pending" || r.status === "scheduled")
  ).length;

  const dinnerDelivered = todayDeliveries
    .filter(
      (r) => r.meal_type === "dinner" && (r.status === "delivered" || r.status === "ordered" || r.status === "extra")
    )
    .reduce((sum, r) => sum + Math.max(1, Number(r.quantity) || 1), 0);
  const dinnerPending = todayDeliveries.filter(
    (r) => r.meal_type === "dinner" && (r.status === "pending" || r.status === "scheduled")
  ).length;

  const totalMealsDeliveredToday = lunchDelivered + dinnerDelivered;

  const novInvoices = store.invoices.filter(
    (inv) =>
      providerCustIdSet.has(inv.customer_id) &&
      inv.billing_month === currentMonth &&
      inv.status !== "cancelled"
  );
  const monthlyRevenue = novInvoices.reduce((sum, inv) => sum + inv.total_amount, 0);
  const collectedPayments = novInvoices.reduce((sum, inv) => sum + inv.paid_amount, 0);
  const pendingDues = novInvoices.reduce((sum, inv) => sum + inv.balance_due, 0);

  const pendingInvoices = store.invoices
    .filter(
      (inv) =>
        providerCustIdSet.has(inv.customer_id) &&
        Number(inv.balance_due || 0) > 0 &&
        inv.status !== "cancelled"
    )
    .map((inv) =>
      formatInvoiceRecord({
        ...inv,
        customer: store.customers.find((c) => c.id === inv.customer_id),
      })
    )
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const totalPendingDues = pendingInvoices.reduce(
    (sum, inv) => sum + Number(inv.balance_due || 0),
    0
  );

  const recentPayments = store.payments
    .filter((p) => providerCustIdSet.has(p.customer_id))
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
    totalPendingDues,
    pendingPaymentsCount: pendingInvoices.length,
    pendingInvoices,
    recentPayments,
  };
}

function formatMonthLabelSafe(monthKey: string): string {
  const [y, m] = monthKey.split("-");
  if (!y || !m) return monthKey;
  const d = new Date(`${y}-${m.padStart(2, "0")}-01T00:00:00+05:30`);
  if (isNaN(d.getTime())) return monthKey;
  return new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

/**
 * Computes real-time business statement for a given YYYY-MM month plus recent months overview.
 */
export async function getMonthlyBusinessReport(
  targetMonth?: string,
  providerId: string = DEFAULT_PROVIDER_ID
) {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const todayStr = getTodayDateIST();
  const currentMonth = todayStr.slice(0, 7);
  const monthKey =
    targetMonth && /^\d{4}-\d{2}$/.test(targetMonth) ? targetMonth : currentMonth;

  // Build candidate months list (last 6 months + selected month if earlier)
  const [curY, curM] = currentMonth.split("-").map(Number);
  const recentMonthKeys: string[] = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(curY, curM - 1 - i, 1);
    recentMonthKeys.push(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
  }
  if (!recentMonthKeys.includes(monthKey)) {
    recentMonthKeys.push(monthKey);
  }
  recentMonthKeys.sort((a, b) => b.localeCompare(a));

  const minMonth = recentMonthKeys[recentMonthKeys.length - 1];
  const maxMonth = recentMonthKeys[0];
  const [maxY, maxM] = maxMonth.split("-").map(Number);
  const maxDays = new Date(maxY, maxM, 0).getDate();
  const rangeStart = `${minMonth}-01`;
  const rangeEnd = `${maxMonth}-${String(maxDays).padStart(2, "0")}`;

  const supabase = getActiveSupabase();
  let allCustomers: Customer[] = [];
  let allSubs: Subscription[] = [];
  let allDeliveries: DeliveryRecord[] = [];
  let allInvoices: Invoice[] = [];
  let allPayments: Payment[] = [];

  if (supabase) {
    const [cRes, sRes, deliveryRows, iRes, pRes] = await Promise.all([
      supabase.from("customers").select("*").order("name", { ascending: true }),
      supabase.from("subscriptions").select("*").order("created_at", { ascending: false }),
      fetchAllDeliveryRowsInRange(supabase, {
        select: "*",
        fromDate: rangeStart,
        toDate: rangeEnd,
        ascending: true,
      }),
      supabase
        .from("invoices")
        .select("*, items:invoice_items(*), customer:customers(*)")
        .order("created_at", { ascending: false }),
      supabase
        .from("payments")
        .select("*, customer:customers(*)")
        .order("payment_date", { ascending: false }),
    ]);

    if (cRes.error) throw new Error(`Failed to load customers: ${cRes.error.message}`);
    if (sRes.error) throw new Error(`Failed to load subscriptions: ${sRes.error.message}`);
    if (iRes.error) throw new Error(`Failed to load invoices: ${iRes.error.message}`);
    if (pRes.error) throw new Error(`Failed to load payments: ${pRes.error.message}`);

    allCustomers = ((cRes.data || []) as any[])
      .filter((c) => (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId)
      .map(formatCustomerRecord);
    const allowedCustIds = new Set(allCustomers.map((c) => c.id));
    allSubs = ((sRes.data || []) as Subscription[]).filter((s) =>
      allowedCustIds.has(s.customer_id)
    );
    allDeliveries = ((deliveryRows || []) as DeliveryRecord[])
      .filter((r) => allowedCustIds.has(r.customer_id))
      .map((r) => ({
        ...r,
        status: fromDbDeliveryStatus(r.status),
      }));
    allInvoices = ((iRes.data || []) as any[])
      .filter((inv) => allowedCustIds.has(inv.customer_id))
      .map(formatInvoiceRecord);
    allPayments = ((pRes.data || []) as any[])
      .filter((p) => allowedCustIds.has(p.customer_id))
      .map((p) => ({
        ...p,
        customer: p.customer ? formatCustomerRecord(p.customer) : p.customer,
      }));
  } else {
    const store = loadLocalStore();
    allCustomers = store.customers
      .filter((c) => (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId)
      .map(formatCustomerRecord);
    const allowedCustIds = new Set(allCustomers.map((c) => c.id));
    allSubs = store.subscriptions.filter((s) => allowedCustIds.has(s.customer_id));
    allDeliveries = store.deliveryRecords.filter(
      (r) =>
        allowedCustIds.has(r.customer_id) &&
        r.delivery_date >= rangeStart &&
        r.delivery_date <= rangeEnd
    );
    allInvoices = store.invoices
      .filter((inv) => allowedCustIds.has(inv.customer_id))
      .map((inv) =>
        formatInvoiceRecord({
          ...inv,
          customer: store.customers.find((c) => c.id === inv.customer_id),
        })
      );
    allPayments = store.payments
      .filter((p) => allowedCustIds.has(p.customer_id))
      .map((p) => ({
        ...p,
        customer: store.customers.find((c) => c.id === p.customer_id),
      }));
  }

  const custMap = new Map<string, Customer>();
  for (const c of allCustomers) custMap.set(c.id, c);

  const subByCust = new Map<string, Subscription>();
  for (const s of allSubs) {
    const existing = subByCust.get(s.customer_id);
    if (!existing || (existing.status !== "active" && s.status === "active")) {
      subByCust.set(s.customer_id, s);
    }
  }

  // Include any additional months present in invoices
  const monthSet = new Set<string>(recentMonthKeys);
  for (const inv of allInvoices) {
    if (inv.billing_month && /^\d{4}-\d{2}$/.test(inv.billing_month)) {
      monthSet.add(inv.billing_month);
    }
  }
  const allMonthKeys = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

  const isCateringInv = (inv: Invoice) =>
    Boolean(
      inv.invoice_number?.startsWith("CAT-") ||
      inv.customer?.company === "Catering Client" ||
      inv.order_type?.toLowerCase().includes("catering")
    );

  // Compute overview per month
  const monthsOverview = allMonthKeys.map((mKey) => {
    const mDeliveries = allDeliveries.filter((r) => r.delivery_date?.startsWith(mKey));
    let lunchTiffins = 0;
    let dinnerTiffins = 0;
    let extraTiffins = 0;
    let liveTiffinValue = 0;

    for (const r of mDeliveries) {
      const split = splitRegularAndExtraTiffins(r, subByCust.get(r.customer_id), custMap.get(r.customer_id));
      if (split.totalQty <= 0) continue;
      if (r.meal_type === "lunch") lunchTiffins += split.totalQty;
      else if (r.meal_type === "dinner") dinnerTiffins += split.totalQty;
      extraTiffins += split.extraQty;
      liveTiffinValue += split.totalAmount;
    }

    const mInvoices = allInvoices.filter(
      (inv) => inv.billing_month === mKey || inv.period_start?.startsWith(mKey)
    );
    const cateringInvs = mInvoices.filter(isCateringInv);
    const cateringRevenue = cateringInvs.reduce((s, inv) => s + Number(inv.total_amount || 0), 0);
    const totalBilledRevenue = mInvoices.reduce((s, inv) => s + Number(inv.total_amount || 0), 0);
    const collectedFromInvs = mInvoices.reduce((s, inv) => s + Number(inv.paid_amount || 0), 0);
    const pendingDues = mInvoices.reduce((s, inv) => s + Number(inv.balance_due || 0), 0);

    const mPayments = allPayments.filter((p) => (p.payment_date || "").slice(0, 7) === mKey);
    const paymentsSum = mPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

    return {
      monthKey: mKey,
      monthLabel: formatMonthLabelSafe(mKey),
      totalTiffins: lunchTiffins + dinnerTiffins,
      lunchTiffins,
      dinnerTiffins,
      extraTiffins,
      liveTiffinValue: Math.round(liveTiffinValue * 100) / 100,
      cateringCount: cateringInvs.length,
      cateringRevenue: Math.round(cateringRevenue * 100) / 100,
      totalBilledRevenue: Math.round(totalBilledRevenue * 100) / 100,
      collectedPayments: Math.round(Math.max(collectedFromInvs, paymentsSum) * 100) / 100,
      pendingDues: Math.round(pendingDues * 100) / 100,
    };
  });

  // Detailed breakdown for selected monthKey
  const monthDeliveries = allDeliveries.filter((r) => r.delivery_date?.startsWith(monthKey));
  const monthInvoices = allInvoices.filter(
    (inv) => inv.billing_month === monthKey || inv.period_start?.startsWith(monthKey)
  );
  const monthPayments = allPayments.filter(
    (p) => (p.payment_date || "").slice(0, 7) === monthKey
  );

  let lunchTiffins = 0;
  let dinnerTiffins = 0;
  let extraTiffins = 0;
  let skippedCount = 0;
  let liveTiffinValue = 0;

  const dailyMap = new Map<
    string,
    {
      date: string;
      lunchTiffins: number;
      dinnerTiffins: number;
      extraTiffins: number;
      totalTiffins: number;
      skippedCount: number;
      dailyRevenue: number;
    }
  >();

  const custStatMap = new Map<
    string,
    {
      customerId: string;
      customerNumber: string;
      name: string;
      phone: string;
      isCatering: boolean;
      lunchTiffins: number;
      dinnerTiffins: number;
      extraTiffins: number;
      totalTiffins: number;
      estimatedTiffinAmount: number;
      invoicedAmount: number;
      paidAmount: number;
      balanceDue: number;
    }
  >();

  const ensureCustStat = (customerId: string) => {
    let entry = custStatMap.get(customerId);
    if (!entry) {
      const cust = custMap.get(customerId);
      entry = {
        customerId,
        customerNumber: cust?.customer_number || "—",
        name: cust?.name || "Customer",
        phone: cust?.phone || "—",
        isCatering: Boolean(
          cust?.company === "Catering Client" || cust?.customer_number?.startsWith("CAT-")
        ),
        lunchTiffins: 0,
        dinnerTiffins: 0,
        extraTiffins: 0,
        totalTiffins: 0,
        estimatedTiffinAmount: 0,
        invoicedAmount: 0,
        paidAmount: 0,
        balanceDue: 0,
      };
      custStatMap.set(customerId, entry);
    }
    return entry;
  };

  const deliveryEntries: Array<{
    date: string;
    customerNumber: string;
    customerName: string;
    phone: string;
    mealType: string;
    status: string;
    quantity: number;
    regularQty: number;
    extraQty: number;
    amount: number;
    notes: string;
  }> = [];

  for (const r of monthDeliveries) {
    const cust = custMap.get(r.customer_id);
    const sub = subByCust.get(r.customer_id);
    const isSkipped =
      r.status === "cancelled" || r.status === "not_taken" || r.status === "no_meal";

    let dayRow = dailyMap.get(r.delivery_date);
    if (!dayRow) {
      dayRow = {
        date: r.delivery_date,
        lunchTiffins: 0,
        dinnerTiffins: 0,
        extraTiffins: 0,
        totalTiffins: 0,
        skippedCount: 0,
        dailyRevenue: 0,
      };
      dailyMap.set(r.delivery_date, dayRow);
    }

    if (isSkipped) {
      skippedCount += 1;
      dayRow.skippedCount += 1;
      deliveryEntries.push({
        date: r.delivery_date,
        customerNumber: cust?.customer_number || "—",
        customerName: cust?.name || "Customer",
        phone: cust?.phone || "—",
        mealType: r.meal_type,
        status: r.status,
        quantity: 0,
        regularQty: 0,
        extraQty: 0,
        amount: 0,
        notes: r.notes || "",
      });
      continue;
    }

    const split = splitRegularAndExtraTiffins(r, sub, cust);
    if (split.totalQty <= 0) continue;

    const cStat = ensureCustStat(r.customer_id);
    if (r.meal_type === "lunch") {
      lunchTiffins += split.totalQty;
      dayRow.lunchTiffins += split.totalQty;
      cStat.lunchTiffins += split.totalQty;
    } else if (r.meal_type === "dinner") {
      dinnerTiffins += split.totalQty;
      dayRow.dinnerTiffins += split.totalQty;
      cStat.dinnerTiffins += split.totalQty;
    }

    extraTiffins += split.extraQty;
    dayRow.extraTiffins += split.extraQty;
    dayRow.totalTiffins += split.totalQty;
    dayRow.dailyRevenue += split.totalAmount;
    liveTiffinValue += split.totalAmount;

    cStat.extraTiffins += split.extraQty;
    cStat.totalTiffins += split.totalQty;
    cStat.estimatedTiffinAmount += split.totalAmount;

    deliveryEntries.push({
      date: r.delivery_date,
      customerNumber: cust?.customer_number || "—",
      customerName: cust?.name || "Customer",
      phone: cust?.phone || "—",
      mealType: r.meal_type,
      status: r.status,
      quantity: split.totalQty,
      regularQty: split.regularQty,
      extraQty: split.extraQty,
      amount: Math.round(split.totalAmount * 100) / 100,
      notes: r.notes || "",
    });
  }

  let tiffinInvoiced = 0;
  let cateringOrdersCount = 0;
  let cateringRevenue = 0;
  let totalBilledRevenue = 0;
  let collectedFromInvs = 0;
  let pendingDues = 0;

  const invoicesList = monthInvoices.map((inv) => {
    const cust = inv.customer || custMap.get(inv.customer_id);
    const cat = isCateringInv(inv);
    const amt = Number(inv.total_amount || 0);
    const paid = Number(inv.paid_amount || 0);
    const due = Number(inv.balance_due || 0);

    totalBilledRevenue += amt;
    collectedFromInvs += paid;
    pendingDues += due;
    if (cat) {
      cateringOrdersCount += 1;
      cateringRevenue += amt;
    } else {
      tiffinInvoiced += amt;
    }

    const cStat = ensureCustStat(inv.customer_id);
    cStat.invoicedAmount += amt;
    cStat.paidAmount += paid;
    cStat.balanceDue += due;

    const itemsSummary = (inv.items || [])
      .filter((it) => it.meal_type !== "discount" && it.meal_type !== "adjustment")
      .map((it) => `${it.description} (${it.quantity} x ₹${it.unit_price})`)
      .join("; ");

    return {
      id: inv.id,
      invoiceNumber: inv.invoice_number,
      type: cat ? "Catering" : "Tiffin",
      customerName: cust?.name || "Customer",
      customerNumber: cust?.customer_number || "—",
      phone: cust?.phone || "—",
      periodStart: inv.period_start,
      periodEnd: inv.period_end,
      totalAmount: amt,
      paidAmount: paid,
      balanceDue: due,
      status: inv.status,
      dueDate: inv.due_date,
      itemsSummary,
      notes: inv.notes || "",
    };
  });

  const paymentsList = monthPayments.map((p) => {
    const cust = p.customer || custMap.get(p.customer_id);
    return {
      id: p.id,
      paymentDate: (p.payment_date || "").slice(0, 10),
      receiptNumber: p.receipt_number || "—",
      customerName: cust?.name || "Customer",
      phone: cust?.phone || "—",
      amount: Number(p.amount || 0),
      method: p.payment_method,
      transactionId: p.transaction_id || "—",
      notes: p.notes || "",
    };
  });

  const paymentsLedgerTotal = paymentsList.reduce((s, p) => s + p.amount, 0);
  const collectedPayments = Math.max(collectedFromInvs, paymentsLedgerTotal);

  const customerBreakdown = Array.from(custStatMap.values())
    .map((c) => ({
      ...c,
      estimatedTiffinAmount: Math.round(c.estimatedTiffinAmount * 100) / 100,
      invoicedAmount: Math.round(c.invoicedAmount * 100) / 100,
      paidAmount: Math.round(c.paidAmount * 100) / 100,
      balanceDue: Math.round(c.balanceDue * 100) / 100,
    }))
    .sort((a, b) => b.totalTiffins - a.totalTiffins || b.invoicedAmount - a.invoicedAmount);

  const dailyBreakdown = Array.from(dailyMap.values())
    .map((d) => ({
      ...d,
      dailyRevenue: Math.round(d.dailyRevenue * 100) / 100,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  deliveryEntries.sort((a, b) =>
    b.date.localeCompare(a.date) || a.customerName.localeCompare(b.customerName)
  );

  const activeSubscribers = allCustomers.filter((c) => c.status === "active").length;

  return {
    monthKey,
    monthLabel: formatMonthLabelSafe(monthKey),
    isCurrentMonth: monthKey === currentMonth,
    generatedAt: new Date().toISOString(),
    summary: {
      activeSubscribers,
      totalTiffinsDelivered: lunchTiffins + dinnerTiffins,
      lunchTiffins,
      dinnerTiffins,
      extraTiffins,
      skippedCount,
      liveTiffinValue: Math.round(liveTiffinValue * 100) / 100,
      tiffinInvoiced: Math.round(tiffinInvoiced * 100) / 100,
      cateringOrdersCount,
      cateringRevenue: Math.round(cateringRevenue * 100) / 100,
      totalBilledRevenue: Math.round(totalBilledRevenue * 100) / 100,
      collectedPayments: Math.round(collectedPayments * 100) / 100,
      pendingDues: Math.round(pendingDues * 100) / 100,
    },
    monthsOverview,
    customerBreakdown,
    dailyBreakdown,
    deliveryEntries,
    invoicesList,
    paymentsList,
  };
}

// ----------------------------------------------------------------------
// CATERING ORDERS MANAGEMENT
// ----------------------------------------------------------------------
export interface CateringOrderRecord {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  venue: string;
  eventDate: string;
  eventTime: string;
  guestCount: number;
  stage: CateringOrderStage;
  items: InvoiceItem[];
  subtotal: number;
  discountAmount: number;
  deliveryCharges: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  balanceDue: number;
  paymentStatus: string;
  notes: string;
  createdAt: string;
  invoice: Invoice;
}

function toCateringOrderRecord(rawInv: any): CateringOrderRecord {
  const { cleanNotes, meta } = parseCateringMetaFromNotes(rawInv.notes);
  const formatted = formatInvoiceRecord(rawInv);
  const items = (formatted.items || []).filter(
    (it) => it.meal_type !== "discount" && it.meal_type !== "adjustment" && it.unit_price > 0
  );
  const subtotal = items.reduce((s, it) => s + Number(it.amount || 0), 0);
  const discountItem = (formatted.items || []).find((it) => it.meal_type === "discount");
  const deliveryItem = (formatted.items || []).find(
    (it) => it.meal_type === "adjustment" && it.description === "Delivery Charges"
  );
  const gstItem = (formatted.items || []).find(
    (it) => it.meal_type === "adjustment" && it.description?.startsWith("GST")
  );

  const defaultStage: CateringOrderStage =
    formatted.status === "cancelled"
      ? "cancelled"
      : formatted.balance_due <= 0
        ? "completed"
        : "confirmed";

  return {
    id: formatted.id,
    invoiceNumber: formatted.invoice_number,
    customerId: formatted.customer_id,
    customerName: formatted.customer?.name || "Customer",
    customerPhone: formatted.customer?.phone || "—",
    venue: meta.venue || formatted.customer?.address || "Event Venue",
    eventDate: meta.eventDate || formatted.period_start || formatted.created_at.slice(0, 10),
    eventTime: meta.eventTime || "",
    guestCount: Number(meta.guestCount || 0),
    stage: meta.stage || defaultStage,
    items,
    subtotal: Math.round(subtotal * 100) / 100,
    discountAmount: discountItem ? Math.abs(Number(discountItem.amount || 0)) : 0,
    deliveryCharges: deliveryItem ? Number(deliveryItem.amount || 0) : 0,
    gstAmount: gstItem ? Number(gstItem.amount || 0) : 0,
    totalAmount: Number(formatted.total_amount || 0),
    paidAmount: Number(formatted.paid_amount || 0),
    balanceDue: Number(formatted.balance_due || 0),
    paymentStatus: formatted.status,
    notes: cleanNotes,
    createdAt: formatted.created_at,
    invoice: formatted,
  };
}

export async function getCateringOrders(
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<CateringOrderRecord[]> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const supabase = getActiveSupabase();
  let rawInvoices: any[] = [];

  if (supabase) {
    const { data, error } = await supabase
      .from("invoices")
      .select("*, items:invoice_items(*), customer:customers(*)")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Supabase error in getCateringOrders:", error);
      throw new Error(`Failed to load catering orders: ${error.message}`);
    }
    rawInvoices = (data || []).filter(
      (inv: any) =>
        (inv.customer?.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
    );
  } else {
    const store = loadLocalStore();
    rawInvoices = store.invoices
      .map((inv) => ({
        ...inv,
        customer: store.customers.find((c) => c.id === inv.customer_id),
      }))
      .filter(
        (inv) =>
          (inv.customer?.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
      );
  }

  return rawInvoices
    .filter((inv) => {
      const custCompany = inv.customer?.company || "";
      const rawNotes = String(inv.notes || "");
      return (
        String(inv.invoice_number || "").startsWith("CAT-") ||
        custCompany === "Catering Client" ||
        rawNotes.includes("<!--CAT:") ||
        rawNotes.toLowerCase().includes("catering")
      );
    })
    .map(toCateringOrderRecord)
    .sort(
      (a, b) =>
        b.eventDate.localeCompare(a.eventDate) || b.createdAt.localeCompare(a.createdAt)
    );
}

export async function createCateringOrder(
  params: {
    customerId?: string;
    cateringCustomerMode?: "existing" | "add_to_customers" | "bill_only";
    customerName: string;
    customerPhone: string;
    venue?: string;
    eventDate: string;
    eventTime?: string;
    guestCount?: number;
    stage?: CateringOrderStage;
    items: Array<{ description: string; quantity: number; unit?: string; unit_price: number }>;
    discount?: number;
    deliveryCharges?: number;
    gstPercent?: number;
    advancePaid?: number;
    invoiceDate?: string;
    notes?: string;
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<CateringOrderRecord> {
  const eventDate = params.eventDate || getTodayDateIST();
  const meta: CateringMeta = {
    eventDate,
    eventTime: params.eventTime?.trim() || "",
    venue: params.venue?.trim() || "Catering / Event Venue",
    guestCount: Math.max(0, Number(params.guestCount) || 0),
    stage: params.stage || "confirmed",
  };

  const humanNote =
    params.notes?.trim() ||
    `Catering Order for ${params.customerName.trim()} on ${eventDate}${meta.eventTime ? ` at ${meta.eventTime}` : ""
    }${meta.venue ? ` (${meta.venue})` : ""}`;

  const encodedNotes = buildNotesWithCateringMeta(humanNote, meta);

  const inv = await generateInvoice(
    {
      customerId: params.customerId,
      cateringCustomerMode: params.cateringCustomerMode,
      mode: "catering",
      cateringCustomerName: params.customerName,
      cateringCustomerPhone: params.customerPhone,
      cateringAddress: meta.venue,
      billingMonth: eventDate.slice(0, 7),
      invoiceDate: params.invoiceDate,
      periodStart: eventDate,
      periodEnd: eventDate,
      orderType: "Catering Order",
      discount: Number(params.discount) || 0,
      deliveryCharges: Number(params.deliveryCharges) || 0,
      gstPercent: Number(params.gstPercent) || 0,
      advancePaid: Number(params.advancePaid) || 0,
      customItems: params.items,
      notes: encodedNotes,
    },
    providerId
  );

  // Also record advance payment entry in payments ledger if advancePaid > 0
  if (Number(params.advancePaid) > 0) {
    const supabase = getActiveSupabase();
    const payRow = {
      id: crypto.randomUUID(),
      customer_id: inv.customer_id,
      invoice_id: inv.id,
      amount: Math.min(Number(params.advancePaid), Number(inv.total_amount)),
      payment_method: "upi",
      transaction_id: `CAT-ADV-${Date.now()}`,
      status: "completed",
      payment_date: new Date().toISOString(),
      receipt_number: `REC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      notes: `Advance for Catering Order ${inv.invoice_number}`,
      recorded_by: null,
      created_at: new Date().toISOString(),
    };
    if (supabase) {
      await supabase.from("payments").insert(payRow).then(() => { });
    } else {
      const store = loadLocalStore();
      store.payments.push(payRow as Payment);
      saveLocalStore(store);
    }
  }

  return toCateringOrderRecord({ ...inv, notes: encodedNotes });
}

export async function updateCateringOrder(
  invoiceId: string,
  updates: {
    stage?: CateringOrderStage;
    eventDate?: string;
    eventTime?: string;
    venue?: string;
    guestCount?: number;
    notes?: string;
  },
  providerId?: string
): Promise<CateringOrderRecord | null> {
  if (providerId) {
    const owned = await getInvoiceById(invoiceId, providerId);
    if (!owned) return null;
  }
  const supabase = getActiveSupabase();
  if (supabase) {
    const { data: rawInv, error: fetchErr } = await supabase
      .from("invoices")
      .select("*, items:invoice_items(*), customer:customers(*)")
      .eq("id", invoiceId)
      .maybeSingle();

    if (fetchErr) throw new Error(`Failed to load catering order: ${fetchErr.message}`);
    if (!rawInv) return null;

    const { cleanNotes, meta } = parseCateringMetaFromNotes(rawInv.notes);
    const nextMeta: CateringMeta = {
      ...meta,
      ...(updates.stage !== undefined ? { stage: updates.stage } : {}),
      ...(updates.eventDate !== undefined ? { eventDate: updates.eventDate } : {}),
      ...(updates.eventTime !== undefined ? { eventTime: updates.eventTime } : {}),
      ...(updates.venue !== undefined ? { venue: updates.venue } : {}),
      ...(updates.guestCount !== undefined ? { guestCount: Number(updates.guestCount) || 0 } : {}),
    };
    const nextNotes = buildNotesWithCateringMeta(
      updates.notes !== undefined ? updates.notes : cleanNotes,
      nextMeta
    );

    const nextInvStatus =
      nextMeta.stage === "cancelled"
        ? "cancelled"
        : rawInv.status === "cancelled"
          ? Number(rawInv.balance_due) <= 0
            ? "paid"
            : Number(rawInv.paid_amount) > 0
              ? "partially_paid"
              : "issued"
          : rawInv.status;

    const nextPeriodDate = nextMeta.eventDate || rawInv.period_start;

    const { data: updatedInv, error: updErr } = await supabase
      .from("invoices")
      .update({
        notes: nextNotes,
        status: nextInvStatus,
        period_start: nextPeriodDate,
        period_end: nextPeriodDate,
        billing_month: nextPeriodDate.slice(0, 7),
        updated_at: new Date().toISOString(),
      })
      .eq("id", invoiceId)
      .select("*, items:invoice_items(*), customer:customers(*)")
      .single();

    if (updErr) throw new Error(`Failed to update catering order: ${updErr.message}`);
    return toCateringOrderRecord(updatedInv);
  }

  const store = loadLocalStore();
  const idx = store.invoices.findIndex((i) => i.id === invoiceId);
  if (idx === -1) return null;

  const existing = store.invoices[idx];
  const { cleanNotes, meta } = parseCateringMetaFromNotes(existing.notes);
  const nextMeta: CateringMeta = { ...meta, ...updates };
  const nextNotes = buildNotesWithCateringMeta(
    updates.notes !== undefined ? updates.notes : cleanNotes,
    nextMeta
  );
  const nextDate = nextMeta.eventDate || existing.period_start;

  store.invoices[idx] = {
    ...existing,
    notes: nextNotes,
    period_start: nextDate,
    period_end: nextDate,
    billing_month: nextDate.slice(0, 7),
    status:
      nextMeta.stage === "cancelled"
        ? "cancelled"
        : existing.status === "cancelled"
          ? Number(existing.balance_due) <= 0
            ? "paid"
            : Number(existing.paid_amount) > 0
              ? "partially_paid"
              : "issued"
          : existing.status,
    updated_at: new Date().toISOString(),
  };
  saveLocalStore(store);

  return toCateringOrderRecord({
    ...store.invoices[idx],
    customer: store.customers.find((c) => c.id === existing.customer_id),
  });
}

export async function deleteCateringOrder(
  invoiceId: string,
  providerId?: string
): Promise<boolean> {
  if (providerId) {
    const owned = await getInvoiceById(invoiceId, providerId);
    if (!owned) return false;
  }
  const supabase = getActiveSupabase();
  if (supabase) {
    await supabase.from("payments").update({ invoice_id: null }).eq("invoice_id", invoiceId);
    await supabase.from("invoice_items").delete().eq("invoice_id", invoiceId);
    const { error } = await supabase.from("invoices").delete().eq("id", invoiceId);
    if (error) throw new Error(`Failed to delete catering order: ${error.message}`);
    return true;
  }

  const store = loadLocalStore();
  const idx = store.invoices.findIndex((i) => i.id === invoiceId);
  if (idx === -1) return false;
  store.invoices.splice(idx, 1);
  saveLocalStore(store);
  return true;
}

// ----------------------------------------------------------------------
// AUTHENTICATION & CREDENTIALS
// ----------------------------------------------------------------------
export async function validateLogin(
  phone: string,
  password: string
): Promise<{
  success: boolean;
  error?: string;
  session?: {
    userId: string;
    role: "admin" | "customer";
    isSuperAdmin?: boolean;
    providerId: string;
    businessName?: string;
    phone: string;
    name: string;
    customerId?: string;
  };
}> {
  const cleanPhone = phone.replace(/[^0-9]/g, "");
  const normalized10 = cleanPhone.length >= 10 ? cleanPhone.slice(-10) : cleanPhone;
  const supabase = getActiveSupabase();

  // 1. Primary Thuso Super Admin Login check (Mobile: 7875732006)
  if (normalized10 === "7875732006" && password === "yasht007") {
    return {
      success: true,
      session: {
        userId: "admin-01",
        role: "admin",
        isSuperAdmin: true,
        providerId: DEFAULT_PROVIDER_ID,
        businessName: "Thuso – Rakhi's Kitchen",
        phone: "7875732006",
        name: "Chef Rakhi (Super Admin)",
      },
    };
  }

  // 2. Tiffin Service Provider Admin Login check (match by 10-digit phone or email)
  let providersList: Provider[] = [];
  if (supabase) {
    const { data: provData, error: provErr } = await supabase.from("providers").select("*");
    if (!provErr && Array.isArray(provData)) {
      providersList = provData as Provider[];
    }
  } else {
    const store = loadLocalStore();
    providersList = store.providers || [];
  }

  const trimmedInputLower = phone.trim().toLowerCase();
  const matchedProvider = providersList.find((p) => {
    if (p.id === DEFAULT_PROVIDER_ID) return false;
    const pDigits = String(p.phone || "").replace(/[^0-9]/g, "");
    const p10 = pDigits.length >= 10 ? pDigits.slice(-10) : pDigits;
    if (normalized10.length >= 10 && p10 === normalized10) return true;
    if (trimmedInputLower.includes("@") && p.email && p.email.toLowerCase() === trimmedInputLower) {
      return true;
    }
    return false;
  });

  if (matchedProvider && verifyProviderPassword(password, matchedProvider.password)) {
    if (matchedProvider.status === "pending") {
      return {
        success: false,
        error:
          "Your provider account is awaiting Super Admin approval. You can sign in once Thuso approves your request.",
      };
    }
    if (matchedProvider.status === "rejected") {
      const reasonText = matchedProvider.rejection_reason
        ? ` Reason: ${matchedProvider.rejection_reason}`
        : "";
      return {
        success: false,
        error: `Your provider registration was rejected by the Super Admin.${reasonText}`,
      };
    }
    if (matchedProvider.status === "suspended") {
      return {
        success: false,
        error: "Your provider account has been suspended. Please contact Thuso support.",
      };
    }
    return {
      success: true,
      session: {
        userId: matchedProvider.id,
        role: "admin",
        isSuperAdmin: false,
        providerId: matchedProvider.id,
        businessName: matchedProvider.business_name,
        phone: matchedProvider.phone,
        name: matchedProvider.owner_name,
      },
    };
  }

  // 3. Customer Login check (across all providers)
  let matchingCustomers: Customer[] = [];

  if (supabase) {
    const { data: customers, error } = await supabase.from("customers").select("*");
    if (error) {
      console.error("Supabase error during customer login:", error);
      throw new Error(`Authentication error: ${error.message}`);
    }

    matchingCustomers = (customers || []).filter((c: any) => {
      const cPhone = (c.phone || "").replace(/[^0-9]/g, "");
      return (
        cPhone === cleanPhone ||
        (cleanPhone.length >= 10 && cPhone.slice(-10) === cleanPhone.slice(-10))
      );
    }) as Customer[];
  } else {
    const store = loadLocalStore();
    matchingCustomers = store.customers.filter((c) => {
      const cPhone = c.phone.replace(/[^0-9]/g, "");
      return (
        cPhone === cleanPhone ||
        (cleanPhone.length >= 10 && cPhone.slice(-10) === cleanPhone.slice(-10))
      );
    });
  }

  if (matchingCustomers.length === 0) {
    if (matchedProvider) {
      return {
        success: false,
        error: "Incorrect password for your provider account.",
      };
    }
    return {
      success: false,
      error: "No account found with this phone number. Please check or contact your tiffin provider.",
    };
  }

  // Try matching password against all customer records for this phone number
  let authedCustomer: Customer | null = null;
  for (const candidate of matchingCustomers) {
    let expectedPassword = candidate.phone.replace(/[^0-9]/g, "").slice(-10) || "123456";
    if ((candidate as any).password) {
      expectedPassword = (candidate as any).password;
    } else if (candidate.delivery_notes && candidate.delivery_notes.includes("<!--PWD:")) {
      const match = candidate.delivery_notes.match(/<!--PWD:(.*?)-->/);
      if (match && match[1]) {
        expectedPassword = match[1];
      }
    }

    if (
      password === expectedPassword ||
      password === candidate.phone.replace(/[^0-9]/g, "") ||
      password === candidate.phone.replace(/[^0-9]/g, "").slice(-10)
    ) {
      authedCustomer = candidate;
      break;
    }
  }

  if (!authedCustomer) {
    return {
      success: false,
      error: "Incorrect password. If this is your first time, try your 10-digit mobile number.",
    };
  }

  const custProviderId = authedCustomer.provider_id || DEFAULT_PROVIDER_ID;
  const prov = providersList.find((p) => p.id === custProviderId);

  return {
    success: true,
    session: {
      userId: authedCustomer.id,
      role: "customer",
      providerId: custProviderId,
      businessName: prov?.business_name,
      phone: authedCustomer.phone,
      name: authedCustomer.name,
      customerId: authedCustomer.id,
    },
  };
}

export async function changeCustomerPassword(
  customerId: string,
  oldPass: string,
  newPass: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = getActiveSupabase();
  let rawCustomer: any = null;
  if (supabase) {
    const { data, error } = await supabase
      .from("customers")
      .select("*")
      .eq("id", customerId)
      .maybeSingle();
    if (error) throw new Error(`Failed to load customer: ${error.message}`);
    rawCustomer = data;
  } else {
    const store = loadLocalStore();
    rawCustomer = store.customers.find((c) => c.id === customerId) || null;
  }

  if (!rawCustomer) {
    return { success: false, error: "Customer account not found" };
  }

  const rawPhone = String(rawCustomer.phone || "");
  let currentPass = rawPhone.replace(/[^0-9]/g, "").slice(-10) || "123456";
  if (rawCustomer.password) {
    currentPass = rawCustomer.password;
  } else if (rawCustomer.delivery_notes && rawCustomer.delivery_notes.includes("<!--PWD:")) {
    const match = rawCustomer.delivery_notes.match(/<!--PWD:(.*?)-->/);
    if (match && match[1]) {
      currentPass = match[1];
    }
  }

  if (
    oldPass &&
    oldPass !== currentPass &&
    oldPass !== rawPhone.replace(/[^0-9]/g, "") &&
    oldPass !== rawPhone.replace(/[^0-9]/g, "").slice(-10)
  ) {
    return { success: false, error: "Current password does not match" };
  }

  if (!newPass || newPass.trim().length < 4) {
    return { success: false, error: "New password must be at least 4 characters" };
  }

  const cleanNotes = (rawCustomer.delivery_notes || "").replace(/<!--PWD:.*?-->/g, "").trim();
  const updatedNotes = cleanNotes ? `${cleanNotes} <!--PWD:${newPass.trim()}-->` : `<!--PWD:${newPass.trim()}-->`;

  if (supabase) {
    const { error } = await supabase
      .from("customers")
      .update({
        delivery_notes: updatedNotes,
        updated_at: new Date().toISOString(),
      })
      .eq("id", customerId);

    if (error) {
      console.error("Supabase error changing password:", error);
      throw new Error(`Failed to change password: ${error.message}`);
    }
    return { success: true };
  }

  const store = loadLocalStore();
  const custIndex = store.customers.findIndex((c) => c.id === customerId);
  if (custIndex >= 0) {
    store.customers[custIndex].password = newPass.trim();
    store.customers[custIndex].delivery_notes = updatedNotes;
    store.customers[custIndex].updated_at = new Date().toISOString();
    saveLocalStore(store);
  }

  return { success: true };
}

// ----------------------------------------------------------------------
// DATABASE HEALTH & DIAGNOSTICS
// ----------------------------------------------------------------------
export async function getDatabaseHealth() {
  const supabase = getSupabaseServerClient();
  if (supabase && isSupabaseConfigured) {
    try {
      const [cRes, sRes, dRes, iRes, pRes] = await Promise.all([
        supabase.from("customers").select("*", { count: "exact", head: true }),
        supabase.from("subscriptions").select("*", { count: "exact", head: true }),
        supabase.from("delivery_records").select("*", { count: "exact", head: true }),
        supabase.from("invoices").select("*", { count: "exact", head: true }),
        supabase.from("payments").select("*", { count: "exact", head: true }),
      ]);

      return {
        isCloudSyncActive: true,
        databaseType: "Supabase PostgreSQL (Cloud)",
        errors: {
          customers: cRes.error?.message || null,
          subscriptions: sRes.error?.message || null,
          deliveries: dRes.error?.message || null,
          invoices: iRes.error?.message || null,
          payments: pRes.error?.message || null,
        },
        counts: {
          customers: cRes.count ?? 0,
          subscriptions: sRes.count ?? 0,
          deliveries: dRes.count ?? 0,
          invoices: iRes.count ?? 0,
          payments: pRes.count ?? 0,
        },
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ? "Configured" : "Missing",
        hasServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
        serviceRoleKeyPrefix: process.env.SUPABASE_SERVICE_ROLE_KEY ? process.env.SUPABASE_SERVICE_ROLE_KEY.slice(0, 10) + "..." : "none",
        anonKeyPrefix: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY.slice(0, 10) + "..." : "none",
        lastChecked: new Date().toISOString(),
      };
    } catch (err: any) {
      console.error("Error checking Supabase health:", err);
      return {
        isCloudSyncActive: false,
        databaseType: "Supabase PostgreSQL (Error)",
        error: err.message,
        counts: { customers: 0, subscriptions: 0, deliveries: 0, invoices: 0, payments: 0 },
        lastChecked: new Date().toISOString(),
      };
    }
  }

  const store = loadLocalStore();
  return {
    isCloudSyncActive: false,
    databaseType: "Local JSON File Store (Development)",
    primaryPath: DB_FILE_PATH,
    counts: {
      customers: store.customers.length,
      subscriptions: store.subscriptions.length,
      deliveries: store.deliveryRecords.length,
      invoices: store.invoices.length,
      payments: store.payments.length,
    },
    lastChecked: new Date().toISOString(),
  };
}

export async function getRawStoreData(): Promise<StoreData> {
  const supabase = getActiveSupabase();
  if (supabase) {
    const [custs, subs, dels, invs, items, pays, notifs, sett] = await Promise.all([
      supabase.from("customers").select("*"),
      supabase.from("subscriptions").select("*"),
      supabase.from("delivery_records").select("*"),
      supabase.from("invoices").select("*"),
      supabase.from("invoice_items").select("*"),
      supabase.from("payments").select("*"),
      supabase.from("notifications").select("*"),
      supabase.from("business_settings").select("*").limit(1).maybeSingle(),
    ]);

    const invoiceList = (invs.data || []).map((inv: any) => ({
      ...inv,
      items: (items.data || []).filter((it: any) => it.invoice_id === inv.id),
      customer: (custs.data || []).find((c: any) => c.id === inv.customer_id),
    }));

    return {
      settings: (sett.data as BusinessSettings) || initialBusinessSettings,
      customers: (custs.data as Customer[]) || [],
      subscriptions: (subs.data as Subscription[]) || [],
      deliveryRecords: (dels.data as DeliveryRecord[]) || [],
      invoices: invoiceList,
      payments: (pays.data as Payment[]) || [],
      notifications: (notifs.data as Notification[]) || [],
      auditLogs: [],
      holidays: [],
    };
  }

  return loadLocalStore();
}

export async function restoreStoreData(data: StoreData): Promise<StoreData> {
  const supabase = getActiveSupabase();
  if (supabase) {
    if (data.customers && data.customers.length > 0) {
      await supabase.from("customers").upsert(data.customers);
    }
    if (data.subscriptions && data.subscriptions.length > 0) {
      await supabase.from("subscriptions").upsert(data.subscriptions);
    }
    if (data.deliveryRecords && data.deliveryRecords.length > 0) {
      await supabase.from("delivery_records").upsert(data.deliveryRecords);
    }
    if (data.invoices && data.invoices.length > 0) {
      await supabase.from("invoices").upsert(data.invoices);
    }
    if (data.payments && data.payments.length > 0) {
      await supabase.from("payments").upsert(data.payments);
    }
    return data;
  }

  saveLocalStore(data);
  return data;
}

// ----------------------------------------------------------------------
// UNIVERSAL MENU & CORPORATE COMPANY MENU
// ----------------------------------------------------------------------
const VALID_MENU_CATEGORIES: MenuCategory[] = [
  "breakfast",
  "lunch",
  "dinner",
  "refreshment",
];

const MENU_MIGRATION_MSG =
  "Menu tables not found in Supabase yet. Run supabase/migrations/20261226000000_universal_and_corporate_menu.sql in the Supabase SQL Editor.";

function isMissingMenuSchemaError(err: any): boolean {
  const msg = String(err?.message || err || "").toLowerCase();
  const code = String(err?.code || "");
  return (
    code === "42P01" ||
    code === "PGRST205" ||
    msg.includes("universal_menu_items") ||
    msg.includes("corporate_menu_items")
  );
}

function normalizeMenuCategory(cat?: string): MenuCategory {
  const c = String(cat || "").trim().toLowerCase() as MenuCategory;
  if (VALID_MENU_CATEGORIES.includes(c)) return c;
  throw new Error("Category must be breakfast, lunch, dinner, or refreshment.");
}

function normalizeMenuRate(val: any, label: string = "Rate"): number {
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`${label} must be a valid non-negative number.`);
  }
  return Math.round(n * 100) / 100;
}

export async function getUniversalMenu(
  providerId: string = DEFAULT_PROVIDER_ID,
  category?: string
): Promise<UniversalMenuItem[]> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const supabase = getActiveSupabase();
  const catFilter =
    category && category !== "all" ? normalizeMenuCategory(category) : undefined;

  if (supabase) {
    let q = supabase
      .from("universal_menu_items")
      .select("*")
      .eq("provider_id", targetProviderId)
      .order("category", { ascending: true })
      .order("name", { ascending: true });
    if (catFilter) q = q.eq("category", catFilter);
    const { data, error } = await q;
    if (error) {
      if (isMissingMenuSchemaError(error)) return [];
      throw new Error(`Failed to fetch universal menu: ${error.message}`);
    }
    return (data || []).map((row: any) => ({
      ...row,
      default_rate: Number(row.default_rate ?? 0),
    })) as UniversalMenuItem[];
  }

  const store = loadLocalStore();
  let items = (store.universalMenu || []).filter(
    (item) => (item.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
  );
  if (catFilter) {
    items = items.filter((item) => item.category === catFilter);
  }
  return items.sort(
    (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
  );
}

export async function createUniversalMenuItem(
  input: {
    name: string;
    category: MenuCategory | string;
    default_rate: number;
    unit?: string;
    description?: string;
    is_active?: boolean;
    is_default?: boolean;
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<UniversalMenuItem> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const name = String(input.name || "").trim();
  if (!name) throw new Error("Item name is required.");
  const category = normalizeMenuCategory(input.category);
  const default_rate = normalizeMenuRate(input.default_rate, "Default rate");
  const unit = String(input.unit || "per plate").trim() || "per plate";
  const description = String(input.description || "").trim() || undefined;
  const now = new Date().toISOString();
  const is_default = Boolean(input.is_default);

  const item: UniversalMenuItem = {
    id: crypto.randomUUID(),
    provider_id: targetProviderId,
    category,
    name,
    default_rate,
    unit,
    description,
    is_active: input.is_active !== false,
    is_default,
    created_at: now,
    updated_at: now,
  };

  const supabase = getActiveSupabase();
  if (supabase) {
    if (is_default) {
      await supabase
        .from("universal_menu_items")
        .update({ is_default: false, updated_at: now })
        .eq("provider_id", targetProviderId)
        .eq("category", category);
    }
    const { data, error } = await supabase
      .from("universal_menu_items")
      .insert({ ...item, description: description || null })
      .select()
      .single();
    if (error) {
      if (isMissingMenuSchemaError(error)) throw new Error(MENU_MIGRATION_MSG);
      throw new Error(`Failed to add menu item: ${error.message}`);
    }
    return { ...data, default_rate: Number(data.default_rate ?? 0) } as UniversalMenuItem;
  }

  const store = loadLocalStore();
  if (is_default) {
    store.universalMenu = (store.universalMenu || []).map((u) =>
      (u.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId && u.category === category
        ? { ...u, is_default: false, updated_at: now }
        : u
    );
  }
  store.universalMenu!.push(item);
  saveLocalStore(store);
  return item;
}

export async function updateUniversalMenuItem(
  id: string,
  updates: {
    name?: string;
    category?: MenuCategory | string;
    default_rate?: number;
    unit?: string;
    description?: string | null;
    is_active?: boolean;
    is_default?: boolean;
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<UniversalMenuItem | null> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const cleanUpdates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.name !== undefined) {
    const trimmed = String(updates.name || "").trim();
    if (!trimmed) throw new Error("Item name cannot be empty.");
    cleanUpdates.name = trimmed;
  }
  if (updates.category !== undefined) {
    cleanUpdates.category = normalizeMenuCategory(updates.category);
  }
  if (updates.default_rate !== undefined) {
    cleanUpdates.default_rate = normalizeMenuRate(updates.default_rate, "Default rate");
  }
  if (updates.unit !== undefined) {
    cleanUpdates.unit = String(updates.unit || "per plate").trim() || "per plate";
  }
  if (updates.description !== undefined) {
    cleanUpdates.description = updates.description ? String(updates.description).trim() : null;
  }
  if (updates.is_active !== undefined) {
    cleanUpdates.is_active = Boolean(updates.is_active);
  }
  if (updates.is_default !== undefined) {
    cleanUpdates.is_default = Boolean(updates.is_default);
  }

  const supabase = getActiveSupabase();
  if (supabase) {
    if (cleanUpdates.is_default === true) {
      let targetCat = cleanUpdates.category;
      if (!targetCat) {
        const { data: existingItem } = await supabase
          .from("universal_menu_items")
          .select("category")
          .eq("id", id)
          .eq("provider_id", targetProviderId)
          .maybeSingle();
        targetCat = existingItem?.category;
      }
      if (targetCat) {
        await supabase
          .from("universal_menu_items")
          .update({ is_default: false, updated_at: cleanUpdates.updated_at })
          .eq("provider_id", targetProviderId)
          .eq("category", targetCat)
          .neq("id", id);
      }
    }
    const { data, error } = await supabase
      .from("universal_menu_items")
      .update(cleanUpdates)
      .eq("id", id)
      .eq("provider_id", targetProviderId)
      .select()
      .maybeSingle();
    if (error) {
      if (isMissingMenuSchemaError(error)) throw new Error(MENU_MIGRATION_MSG);
      throw new Error(`Failed to update menu item: ${error.message}`);
    }
    return data
      ? ({ ...data, default_rate: Number(data.default_rate ?? 0) } as UniversalMenuItem)
      : null;
  }

  const store = loadLocalStore();
  const idx = (store.universalMenu || []).findIndex(
    (item) =>
      item.id === id &&
      (item.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
  );
  if (idx === -1) return null;
  const targetCat = cleanUpdates.category || store.universalMenu![idx].category;
  if (cleanUpdates.is_default === true) {
    store.universalMenu = (store.universalMenu || []).map((u, i) =>
      i !== idx &&
        (u.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId &&
        u.category === targetCat
        ? { ...u, is_default: false, updated_at: cleanUpdates.updated_at }
        : u
    );
  }
  store.universalMenu![idx] = {
    ...store.universalMenu![idx],
    ...cleanUpdates,
    description:
      cleanUpdates.description === null
        ? undefined
        : cleanUpdates.description ?? store.universalMenu![idx].description,
  };
  saveLocalStore(store);
  return store.universalMenu![idx];
}

export async function deleteUniversalMenuItem(
  id: string,
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<boolean> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const supabase = getActiveSupabase();
  if (supabase) {
    const { error, count } = await supabase
      .from("universal_menu_items")
      .delete({ count: "exact" })
      .eq("id", id)
      .eq("provider_id", targetProviderId);
    if (error) {
      if (isMissingMenuSchemaError(error)) throw new Error(MENU_MIGRATION_MSG);
      throw new Error(`Failed to delete menu item: ${error.message}`);
    }
    return (count ?? 0) > 0;
  }

  const store = loadLocalStore();
  const prevLen = (store.universalMenu || []).length;
  store.universalMenu = (store.universalMenu || []).filter(
    (item) =>
      !(
        item.id === id &&
        (item.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
      )
  );
  // Null out universal_item_id links on corporate menus while preserving company copies
  store.corporateMenu = (store.corporateMenu || []).map((cItem) =>
    cItem.universal_item_id === id ? { ...cItem, universal_item_id: null } : cItem
  );
  saveLocalStore(store);
  return (store.universalMenu || []).length < prevLen;
}

export async function getCorporateMenuSummariesByProvider(
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<Record<string, { count: number; categories: MenuCategory[] }>> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const result: Record<string, { count: number; categories: MenuCategory[] }> = {};
  const catSets = new Map<string, Set<MenuCategory>>();

  const addItem = (customerId: string, category: MenuCategory) => {
    if (!result[customerId]) {
      result[customerId] = { count: 0, categories: [] };
    }
    result[customerId].count += 1;
    let set = catSets.get(customerId);
    if (!set) {
      set = new Set<MenuCategory>();
      catSets.set(customerId, set);
    }
    set.add(category);
  };

  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("corporate_menu_items")
      .select("customer_id, category")
      .eq("provider_id", targetProviderId)
      .eq("is_active", true);
    if (!error && Array.isArray(data)) {
      for (const row of data as any[]) {
        if (row.customer_id && row.category) {
          addItem(row.customer_id, row.category as MenuCategory);
        }
      }
    }
  } else {
    const store = loadLocalStore();
    for (const item of store.corporateMenu || []) {
      if (
        (item.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId &&
        item.is_active !== false
      ) {
        addItem(item.customer_id, item.category);
      }
    }
  }

  catSets.forEach((set, cid) => {
    result[cid].categories = Array.from(set).sort(
      (a, b) => (MENU_CATEGORY_SORT_ORDER[a] ?? 9) - (MENU_CATEGORY_SORT_ORDER[b] ?? 9)
    );
  });

  return result;
}

export async function getCorporateMenu(
  customerId: string,
  providerId: string = DEFAULT_PROVIDER_ID,
  category?: string
): Promise<CorporateMenuItem[]> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const customer = await getCustomerById(customerId, targetProviderId);
  if (!customer) return [];

  const catFilter =
    category && category !== "all" ? normalizeMenuCategory(category) : undefined;
  const supabase = getActiveSupabase();
  if (supabase) {
    let q = supabase
      .from("corporate_menu_items")
      .select("*")
      .eq("customer_id", customerId)
      .eq("provider_id", targetProviderId)
      .order("category", { ascending: true })
      .order("name", { ascending: true });
    if (catFilter) q = q.eq("category", catFilter);
    const { data, error } = await q;
    if (error) {
      if (isMissingMenuSchemaError(error)) return [];
      throw new Error(`Failed to fetch company menu: ${error.message}`);
    }
    return (data || []).map((row: any) => ({
      ...row,
      default_rate: row.default_rate !== null && row.default_rate !== undefined ? Number(row.default_rate) : null,
      company_rate: Number(row.company_rate ?? 0),
    })) as CorporateMenuItem[];
  }

  const store = loadLocalStore();
  let items = (store.corporateMenu || []).filter(
    (item) =>
      item.customer_id === customerId &&
      (item.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
  );
  if (catFilter) items = items.filter((item) => item.category === catFilter);
  return items.sort(
    (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)
  );
}

export async function createCorporateMenuItem(
  customerId: string,
  input: {
    name: string;
    category: MenuCategory | string;
    company_rate: number;
    default_rate?: number | null;
    universal_item_id?: string | null;
    unit?: string;
    description?: string;
    is_active?: boolean;
    is_default?: boolean;
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<CorporateMenuItem> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const customer = await getCustomerById(customerId, targetProviderId);
  if (!customer) throw new Error("Customer not found.");

  const name = String(input.name || "").trim();
  if (!name) throw new Error("Item name is required.");
  const category = normalizeMenuCategory(input.category);
  const company_rate = normalizeMenuRate(input.company_rate, "Company rate");
  const default_rate =
    input.default_rate !== undefined && input.default_rate !== null
      ? normalizeMenuRate(input.default_rate, "Default rate")
      : null;
  const unit = String(input.unit || "per plate").trim() || "per plate";
  const description = String(input.description || "").trim() || undefined;
  const now = new Date().toISOString();
  const is_default = Boolean(input.is_default);

  const item: CorporateMenuItem = {
    id: crypto.randomUUID(),
    provider_id: targetProviderId,
    customer_id: customerId,
    universal_item_id: input.universal_item_id || null,
    category,
    name,
    default_rate,
    company_rate,
    unit,
    description,
    is_active: input.is_active !== false,
    is_default,
    created_at: now,
    updated_at: now,
  };

  const supabase = getActiveSupabase();
  if (supabase) {
    if (is_default) {
      await supabase
        .from("corporate_menu_items")
        .update({ is_default: false, updated_at: now })
        .eq("customer_id", customerId)
        .eq("provider_id", targetProviderId)
        .eq("category", category);
    }
    const { data, error } = await supabase
      .from("corporate_menu_items")
      .insert({ ...item, description: description || null })
      .select()
      .single();
    if (error) {
      if (isMissingMenuSchemaError(error)) throw new Error(MENU_MIGRATION_MSG);
      throw new Error(`Failed to add company menu item: ${error.message}`);
    }
    return {
      ...data,
      default_rate: data.default_rate !== null && data.default_rate !== undefined ? Number(data.default_rate) : null,
      company_rate: Number(data.company_rate ?? 0),
    } as CorporateMenuItem;
  }

  const store = loadLocalStore();
  if (is_default) {
    store.corporateMenu = (store.corporateMenu || []).map((c) =>
      c.customer_id === customerId &&
        (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId &&
        c.category === category
        ? { ...c, is_default: false, updated_at: now }
        : c
    );
  }
  store.corporateMenu!.push(item);
  saveLocalStore(store);
  return item;
}

export async function updateCorporateMenuItem(
  itemId: string,
  customerId: string,
  updates: {
    name?: string;
    category?: MenuCategory | string;
    company_rate?: number;
    unit?: string;
    description?: string | null;
    is_active?: boolean;
    is_default?: boolean;
  },
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<CorporateMenuItem | null> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const cleanUpdates: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };
  if (updates.name !== undefined) {
    const trimmed = String(updates.name || "").trim();
    if (!trimmed) throw new Error("Item name cannot be empty.");
    cleanUpdates.name = trimmed;
  }
  if (updates.category !== undefined) {
    cleanUpdates.category = normalizeMenuCategory(updates.category);
  }
  if (updates.company_rate !== undefined) {
    cleanUpdates.company_rate = normalizeMenuRate(updates.company_rate, "Company rate");
  }
  if (updates.unit !== undefined) {
    cleanUpdates.unit = String(updates.unit || "per plate").trim() || "per plate";
  }
  if (updates.description !== undefined) {
    cleanUpdates.description = updates.description ? String(updates.description).trim() : null;
  }
  if (updates.is_active !== undefined) {
    cleanUpdates.is_active = Boolean(updates.is_active);
  }
  if (updates.is_default !== undefined) {
    cleanUpdates.is_default = Boolean(updates.is_default);
  }

  const supabase = getActiveSupabase();
  if (supabase) {
    if (cleanUpdates.is_default === true) {
      let targetCat = cleanUpdates.category;
      if (!targetCat) {
        const { data: existingItem } = await supabase
          .from("corporate_menu_items")
          .select("category")
          .eq("id", itemId)
          .eq("customer_id", customerId)
          .eq("provider_id", targetProviderId)
          .maybeSingle();
        targetCat = existingItem?.category;
      }
      if (targetCat) {
        await supabase
          .from("corporate_menu_items")
          .update({ is_default: false, updated_at: cleanUpdates.updated_at })
          .eq("customer_id", customerId)
          .eq("provider_id", targetProviderId)
          .eq("category", targetCat)
          .neq("id", itemId);
      }
    }
    const { data, error } = await supabase
      .from("corporate_menu_items")
      .update(cleanUpdates)
      .eq("id", itemId)
      .eq("customer_id", customerId)
      .eq("provider_id", targetProviderId)
      .select()
      .maybeSingle();
    if (error) {
      if (isMissingMenuSchemaError(error)) throw new Error(MENU_MIGRATION_MSG);
      throw new Error(`Failed to update company menu item: ${error.message}`);
    }
    return data
      ? ({
        ...data,
        default_rate: data.default_rate !== null && data.default_rate !== undefined ? Number(data.default_rate) : null,
        company_rate: Number(data.company_rate ?? 0),
      } as CorporateMenuItem)
      : null;
  }

  const store = loadLocalStore();
  const idx = (store.corporateMenu || []).findIndex(
    (item) =>
      item.id === itemId &&
      item.customer_id === customerId &&
      (item.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
  );
  if (idx === -1) return null;
  const targetCat = cleanUpdates.category || store.corporateMenu![idx].category;
  if (cleanUpdates.is_default === true) {
    store.corporateMenu = (store.corporateMenu || []).map((c, i) =>
      i !== idx &&
        c.customer_id === customerId &&
        (c.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId &&
        c.category === targetCat
        ? { ...c, is_default: false, updated_at: cleanUpdates.updated_at }
        : c
    );
  }
  store.corporateMenu![idx] = {
    ...store.corporateMenu![idx],
    ...cleanUpdates,
    description:
      cleanUpdates.description === null
        ? undefined
        : cleanUpdates.description ?? store.corporateMenu![idx].description,
  };
  saveLocalStore(store);
  return store.corporateMenu![idx];
}

export async function deleteCorporateMenuItem(
  itemId: string,
  customerId: string,
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<boolean> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const supabase = getActiveSupabase();
  if (supabase) {
    const { error, count } = await supabase
      .from("corporate_menu_items")
      .delete({ count: "exact" })
      .eq("id", itemId)
      .eq("customer_id", customerId)
      .eq("provider_id", targetProviderId);
    if (error) {
      if (isMissingMenuSchemaError(error)) throw new Error(MENU_MIGRATION_MSG);
      throw new Error(`Failed to remove company menu item: ${error.message}`);
    }
    return (count ?? 0) > 0;
  }

  const store = loadLocalStore();
  const prevLen = (store.corporateMenu || []).length;
  store.corporateMenu = (store.corporateMenu || []).filter(
    (item) =>
      !(
        item.id === itemId &&
        item.customer_id === customerId &&
        (item.provider_id || DEFAULT_PROVIDER_ID) === targetProviderId
      )
  );
  saveLocalStore(store);
  return (store.corporateMenu || []).length < prevLen;
}

export async function importUniversalItemsToCorporate(
  customerId: string,
  selections: { universal_item_id: string; company_rate?: number }[],
  providerId: string = DEFAULT_PROVIDER_ID
): Promise<{ imported: CorporateMenuItem[]; skipped: number }> {
  const targetProviderId = providerId || DEFAULT_PROVIDER_ID;
  const customer = await getCustomerById(customerId, targetProviderId);
  if (!customer) throw new Error("Customer not found.");
  if (!Array.isArray(selections) || selections.length === 0) {
    throw new Error("Please select at least one item to import.");
  }

  const [universalItems, existingCompanyItems] = await Promise.all([
    getUniversalMenu(targetProviderId),
    getCorporateMenu(customerId, targetProviderId),
  ]);

  const universalMap = new Map(universalItems.map((u) => [u.id, u]));
  const existingUniversalIds = new Set(
    existingCompanyItems
      .map((c) => c.universal_item_id)
      .filter((id): id is string => Boolean(id))
  );

  const now = new Date().toISOString();
  const rowsToInsert: CorporateMenuItem[] = [];
  let skipped = 0;

  for (const sel of selections) {
    const uItem = universalMap.get(sel.universal_item_id);
    if (!uItem || existingUniversalIds.has(uItem.id)) {
      skipped++;
      continue;
    }
    const rate =
      sel.company_rate !== undefined && sel.company_rate !== null && String(sel.company_rate) !== ""
        ? normalizeMenuRate(sel.company_rate, `Rate for ${uItem.name}`)
        : uItem.default_rate;
    existingUniversalIds.add(uItem.id);
    rowsToInsert.push({
      id: crypto.randomUUID(),
      provider_id: targetProviderId,
      customer_id: customerId,
      universal_item_id: uItem.id,
      category: uItem.category,
      name: uItem.name,
      default_rate: uItem.default_rate,
      company_rate: rate,
      unit: uItem.unit || "per plate",
      description: uItem.description,
      is_active: true,
      created_at: now,
      updated_at: now,
    });
  }

  if (rowsToInsert.length === 0) {
    return { imported: [], skipped };
  }

  const supabase = getActiveSupabase();
  if (supabase) {
    const { data, error } = await supabase
      .from("corporate_menu_items")
      .insert(
        rowsToInsert.map((r) => ({ ...r, description: r.description || null }))
      )
      .select();
    if (error) {
      if (isMissingMenuSchemaError(error)) throw new Error(MENU_MIGRATION_MSG);
      throw new Error(`Failed to import menu items: ${error.message}`);
    }
    return {
      imported: (data || []).map((row: any) => ({
        ...row,
        default_rate:
          row.default_rate !== null && row.default_rate !== undefined
            ? Number(row.default_rate)
            : null,
        company_rate: Number(row.company_rate ?? 0),
      })) as CorporateMenuItem[],
      skipped,
    };
  }

  const store = loadLocalStore();
  store.corporateMenu!.push(...rowsToInsert);
  saveLocalStore(store);
  return { imported: rowsToInsert, skipped };
}
