export type MealType = "breakfast" | "lunch" | "refreshment" | "dinner";

export type DeliveryStatus =
  | "ordered"
  | "delivered"
  | "no_meal"
  | "cancelled"
  | "extra"
  | "pending"
  | "scheduled"
  | "not_taken";

export type SubscriptionMeal = "lunch" | "dinner" | "both";

export type SubscriptionSchedule = "daily" | "weekdays" | "custom";

export type BillingType = "fixed_monthly" | "per_tiffin" | "hybrid";

export type CustomerStatus = "active" | "paused" | "inactive";

export type CustomerType = "individual" | "corporate";

export type BillingCycleType = "monthly" | "biweekly" | "weekly" | "custom_day";

export type MenuCategory = "breakfast" | "lunch" | "dinner" | "refreshment";

export interface UniversalMenuItem {
  id: string;
  provider_id: string;
  category: MenuCategory;
  name: string;
  default_rate: number;
  unit?: string;
  description?: string;
  is_active: boolean;
  is_default?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CorporateMenuItem {
  id: string;
  provider_id: string;
  customer_id: string;
  universal_item_id?: string | null;
  category: MenuCategory;
  name: string;
  default_rate?: number | null;
  company_rate: number;
  unit?: string;
  description?: string;
  is_active: boolean;
  is_default?: boolean;
  created_at: string;
  updated_at: string;
}

export type ProviderStatus = "pending" | "active" | "rejected" | "suspended";

export const DEFAULT_PROVIDER_ID = "provider-thuso";

export interface Provider {
  id: string;
  business_name: string;
  owner_name: string;
  phone: string;
  email?: string;
  password?: string;
  address?: string;
  city?: string;
  status: ProviderStatus;
  rejection_reason?: string;
  is_super_admin?: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProviderWithStats extends Provider {
  stats: {
    totalCustomers: number;
    activeCustomers: number;
    todayMeals: number;
    totalInvoices: number;
    totalRevenue: number;
    pendingDues: number;
  };
}

export type SubscriptionStatus = "active" | "paused" | "inactive" | "completed";

export type InvoiceStatus =
  | "draft"
  | "issued"
  | "partially_paid"
  | "paid"
  | "overdue"
  | "cancelled";

export type PaymentMethod =
  | "upi"
  | "cash"
  | "bank_transfer"
  | "card"
  | "razorpay"
  | "other";

export type PaymentStatus = "completed" | "pending" | "failed" | "refunded";

export type NotificationType =
  | "delivery"
  | "invoice"
  | "payment"
  | "subscription"
  | "system";

export interface Customer {
  id: string;
  provider_id?: string;
  user_id?: string;
  customer_number: string;
  name: string;
  phone: string;
  password?: string;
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
  payment_terms_days?: number;
  delivery_notes?: string;
  status: CustomerStatus;
  join_date: string; // YYYY-MM-DD
  created_at: string;
  updated_at: string;
}

export type UserRole = "admin" | "customer";

export interface AuthSession {
  userId: string;
  role: UserRole;
  isSuperAdmin?: boolean;
  providerId: string;
  businessName?: string;
  phone: string;
  name: string;
  customerId?: string;
}

export interface Subscription {
  id: string;
  customer_id: string;
  plan_name: string;
  meals: SubscriptionMeal;
  schedule: SubscriptionSchedule;
  custom_days?: string[]; // e.g. ['mon', 'tue', 'wed', 'thu', 'fri']
  billing_type: BillingType;
  monthly_rate: number;
  lunch_rate: number;
  dinner_rate: number;
  extra_meal_rate: number;
  start_date: string;
  end_date?: string;
  status: SubscriptionStatus;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface DeliveryRecord {
  id: string;
  customer_id: string;
  subscription_id?: string;
  delivery_date: string; // YYYY-MM-DD
  meal_type: MealType;
  status: DeliveryStatus;
  quantity: number;
  price: number;
  notes?: string;
  updated_by?: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
  unit?: string;
  meal_type?: "lunch" | "dinner" | "extra" | "discount" | "monthly_fee" | "adjustment";
  created_at: string;
}

export interface Invoice {
  id: string;
  customer_id: string;
  invoice_number: string;
  billing_month: string; // YYYY-MM
  period_start: string;
  period_end: string;
  total_amount: number;
  paid_amount: number;
  balance_due: number;
  status: InvoiceStatus;
  due_date: string;
  invoice_date?: string;
  event_time?: string;
  order_type?: string;
  subtotal?: number;
  discount_amount?: number;
  discount_percent?: number;
  delivery_charges?: number;
  gst_amount?: number;
  advance_paid?: number;
  payment_mode?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
  items?: InvoiceItem[];
  customer?: Customer;
}

export interface Payment {
  id: string;
  customer_id: string;
  invoice_id?: string;
  amount: number;
  payment_method: PaymentMethod;
  transaction_id?: string;
  status: PaymentStatus;
  payment_date: string;
  receipt_number: string;
  notes?: string;
  created_at: string;
  customer?: Customer;
  invoice?: Invoice;
}

export interface Notification {
  id: string;
  customer_id: string;
  title: string;
  message: string;
  type: NotificationType;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  actor_email?: string;
  action: string;
  record_type: string;
  record_id?: string;
  previous_values?: Record<string, any>;
  new_values?: Record<string, any>;
  created_at: string;
}

export interface BusinessSettings {
  id: string;
  provider_id?: string;
  business_name: string;
  tagline: string;
  phone: string;
  alternate_phone?: string;
  email: string;
  address: string;
  gst_number: string;
  upi_id?: string;
  account_name?: string;
  default_lunch_rate: number;
  default_dinner_rate: number;
  default_extra_rate: number;
  billing_cycle_day: number;
  due_days_after_issue: number;
  timezone: string;
  currency: string;
  date_format: string;
  updated_at: string;
}

export interface Holiday {
  id: string;
  provider_id?: string;
  holiday_date: string;
  name: string;
  skip_lunch: boolean;
  skip_dinner: boolean;
  created_at: string;
}

export interface DailyMenuOption {
  id: string;
  name: string;
  rate: number;
  unit?: string;
  category?: MenuCategory;
  source: "universal" | "company";
}

export interface DailyRegisterRow {
  customer: Customer;
  subscription: Subscription;
  deliveryRecord?: DeliveryRecord;
  effectiveStatus: DeliveryStatus;
  effectivePrice: number;
  quantity: number;
  selectedMenuItemId?: string | null;
  selectedMenuItemName?: string | null;
  selectedMenuSource?: "universal" | "company" | null;
  defaultCompanyMenuItemId?: string | null;
  menuOptions?: DailyMenuOption[];
}
