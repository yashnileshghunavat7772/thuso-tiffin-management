-- ==============================================================================
-- THUSO TIFFIN MANAGEMENT SYSTEM - COMPLETE POSTGRESQL / SUPABASE SCHEMA
-- ==============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES & ROLES
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'customer', 'staff')),
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. CUSTOMERS
CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    customer_number VARCHAR(30) UNIQUE NOT NULL, -- e.g. THU-001
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100),
    address TEXT NOT NULL,
    company VARCHAR(100),
    delivery_notes TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'inactive')),
    join_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. SUBSCRIPTIONS
CREATE TABLE IF NOT EXISTS subscriptions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    plan_name VARCHAR(50) NOT NULL DEFAULT 'Standard Daily',
    meals VARCHAR(20) NOT NULL DEFAULT 'both' CHECK (meals IN ('lunch', 'dinner', 'both')),
    schedule VARCHAR(20) NOT NULL DEFAULT 'daily' CHECK (schedule IN ('daily', 'weekdays', 'custom')),
    custom_days TEXT[], -- e.g. ARRAY['mon', 'tue', 'wed', 'thu', 'fri']
    billing_type VARCHAR(20) NOT NULL DEFAULT 'per_tiffin' CHECK (billing_type IN ('per_tiffin', 'fixed_monthly', 'hybrid')),
    monthly_rate NUMERIC(10,2) DEFAULT 0.00,
    lunch_rate NUMERIC(10,2) NOT NULL DEFAULT 60.00,
    dinner_rate NUMERIC(10,2) NOT NULL DEFAULT 60.00,
    extra_meal_rate NUMERIC(10,2) NOT NULL DEFAULT 70.00,
    start_date DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date DATE,
    status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'inactive', 'completed')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. DELIVERY RECORDS (LUNCH & DINNER ARE STRICTLY INDEPENDENT)
CREATE TABLE IF NOT EXISTS delivery_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    subscription_id UUID REFERENCES subscriptions(id) ON DELETE SET NULL,
    delivery_date DATE NOT NULL,
    meal_type VARCHAR(10) NOT NULL CHECK (meal_type IN ('lunch', 'dinner')),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('scheduled', 'delivered', 'not_taken', 'cancelled', 'extra', 'pending')),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    price NUMERIC(10,2) NOT NULL DEFAULT 60.00,
    notes TEXT,
    updated_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_customer_date_meal UNIQUE (customer_id, delivery_date, meal_type)
);

-- 5. INVOICES
CREATE TABLE IF NOT EXISTS invoices (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    invoice_number VARCHAR(50) UNIQUE NOT NULL, -- e.g. INV-202611-001
    billing_month VARCHAR(7) NOT NULL, -- YYYY-MM
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    total_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    paid_amount NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    balance_due NUMERIC(10,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(20) NOT NULL DEFAULT 'issued' CHECK (status IN ('draft', 'issued', 'partially_paid', 'paid', 'overdue', 'cancelled')),
    due_date DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. INVOICE LINE ITEMS
CREATE TABLE IF NOT EXISTS invoice_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price NUMERIC(10,2) NOT NULL,
    amount NUMERIC(10,2) NOT NULL,
    meal_type VARCHAR(20), -- lunch, dinner, extra, discount, monthly_fee
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. PAYMENTS
CREATE TABLE IF NOT EXISTS payments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
    invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
    amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('upi', 'cash', 'bank_transfer', 'card', 'razorpay', 'other')),
    transaction_id VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'failed', 'refunded')),
    payment_date TIMESTAMPTZ DEFAULT NOW(),
    receipt_number VARCHAR(50) UNIQUE,
    notes TEXT,
    recorded_by UUID REFERENCES auth.users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(30) NOT NULL DEFAULT 'delivery' CHECK (type IN ('delivery', 'invoice', 'payment', 'subscription', 'system')),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    actor_email VARCHAR(100),
    action VARCHAR(50) NOT NULL, -- 'create_customer', 'update_delivery', 'record_payment', etc.
    record_type VARCHAR(50) NOT NULL, -- 'delivery_record', 'invoice', 'payment', 'customer'
    record_id UUID,
    previous_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. BUSINESS SETTINGS
CREATE TABLE IF NOT EXISTS business_settings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    business_name VARCHAR(100) NOT NULL DEFAULT 'Thuso Tiffin Services',
    tagline VARCHAR(200) DEFAULT 'Fresh & Nutritious Home-Cooked Meals Daily',
    phone VARCHAR(30) DEFAULT '+91 98765 43210',
    email VARCHAR(100) DEFAULT 'care@thusotiffin.com',
    address TEXT DEFAULT '104, Green Park Avenue, Near City Centre, Pune, MH 411001',
    gst_number VARCHAR(30) DEFAULT '27AABCU9603R1ZM',
    default_lunch_rate NUMERIC(10,2) NOT NULL DEFAULT 60.00,
    default_dinner_rate NUMERIC(10,2) NOT NULL DEFAULT 60.00,
    default_extra_rate NUMERIC(10,2) NOT NULL DEFAULT 70.00,
    billing_cycle_day INTEGER NOT NULL DEFAULT 1,
    due_days_after_issue INTEGER NOT NULL DEFAULT 7,
    timezone VARCHAR(50) NOT NULL DEFAULT 'Asia/Kolkata',
    currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    date_format VARCHAR(30) NOT NULL DEFAULT 'DD MMM YYYY',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 11. HOLIDAYS / EXCEPTIONS
CREATE TABLE IF NOT EXISTS holidays (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    holiday_date DATE NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    skip_lunch BOOLEAN NOT NULL DEFAULT TRUE,
    skip_dinner BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- INDEXES FOR MAXIMUM QUERY PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone);
CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_customer ON subscriptions(customer_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_customer_date ON delivery_records(customer_id, delivery_date);
CREATE INDEX IF NOT EXISTS idx_deliveries_date_meal ON delivery_records(delivery_date, meal_type);
CREATE INDEX IF NOT EXISTS idx_invoices_customer ON invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_month ON invoices(billing_month);
CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_notifications_customer ON notifications(customer_id, is_read);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);

-- ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE delivery_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE holidays ENABLE ROW LEVEL SECURITY;

-- Helper function to check if auth.uid() is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM profiles
        WHERE id = auth.uid() AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Profiles: Users can view own, Admin can view/edit all
CREATE POLICY profiles_user_policy ON profiles
    FOR SELECT USING (auth.uid() = id OR is_admin());

CREATE POLICY profiles_admin_all ON profiles
    FOR ALL USING (is_admin());

-- Customers: Customer can view their own record; Admin has full access
CREATE POLICY customers_select_policy ON customers
    FOR SELECT USING (user_id = auth.uid() OR is_admin());

CREATE POLICY customers_admin_manage ON customers
    FOR ALL USING (is_admin());

-- Subscriptions: Customer can view their own; Admin manages
CREATE POLICY subscriptions_customer_select ON subscriptions
    FOR SELECT USING (customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid()) OR is_admin());

CREATE POLICY subscriptions_admin_manage ON subscriptions
    FOR ALL USING (is_admin());

-- Delivery Records: Customer can view their own; Customer CANNOT edit delivery records; Admin manages
CREATE POLICY deliveries_customer_select ON delivery_records
    FOR SELECT USING (customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid()) OR is_admin());

CREATE POLICY deliveries_admin_manage ON delivery_records
    FOR ALL USING (is_admin());

-- Invoices: Customer can view their own; Admin manages
CREATE POLICY invoices_customer_select ON invoices
    FOR SELECT USING (customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid()) OR is_admin());

CREATE POLICY invoices_admin_manage ON invoices
    FOR ALL USING (is_admin());

-- Invoice Items: Customer can view their own
CREATE POLICY invoice_items_customer_select ON invoice_items
    FOR SELECT USING (invoice_id IN (SELECT id FROM invoices WHERE customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid())) OR is_admin());

CREATE POLICY invoice_items_admin_manage ON invoice_items
    FOR ALL USING (is_admin());

-- Payments: Customer can view their own; Admin manages
CREATE POLICY payments_customer_select ON payments
    FOR SELECT USING (customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid()) OR is_admin());

CREATE POLICY payments_admin_manage ON payments
    FOR ALL USING (is_admin());

-- Notifications: Customer manages own
CREATE POLICY notifications_customer_all ON notifications
    FOR ALL USING (customer_id IN (SELECT id FROM customers WHERE user_id = auth.uid()) OR is_admin());

-- Business Settings & Holidays: Public / authenticated read-only, Admin update
CREATE POLICY business_settings_read ON business_settings
    FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY business_settings_admin ON business_settings
    FOR ALL USING (is_admin());

CREATE POLICY holidays_read ON holidays
    FOR SELECT TO authenticated, anon USING (true);

CREATE POLICY holidays_admin ON holidays
    FOR ALL USING (is_admin());

-- Audit logs: Admin read-only, never customer-editable
CREATE POLICY audit_logs_admin_only ON audit_logs
    FOR SELECT USING (is_admin());
