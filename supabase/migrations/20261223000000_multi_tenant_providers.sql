-- ==============================================================================
-- MULTI-TENANT PROVIDERS MIGRATION (Applied to live Supabase project)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.providers (
    id VARCHAR(80) PRIMARY KEY,
    business_name VARCHAR(150) NOT NULL,
    owner_name VARCHAR(100) NOT NULL,
    phone VARCHAR(30) UNIQUE NOT NULL,
    email VARCHAR(120),
    password TEXT NOT NULL,
    address TEXT,
    city VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected', 'suspended')),
    rejection_reason TEXT,
    is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Secure providers table (only server-side service_role can read/write)
ALTER TABLE public.providers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.providers FROM anon, authenticated;
GRANT ALL ON TABLE public.providers TO service_role;

DROP POLICY IF EXISTS service_role_providers_all ON public.providers;
CREATE POLICY service_role_providers_all
    ON public.providers
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Seed primary Thuso Super Admin provider (idempotent)
INSERT INTO public.providers (id, business_name, owner_name, phone, email, password, address, city, status, is_super_admin)
VALUES (
    'provider-thuso',
    'Thuso – Rakhi''s Kitchen',
    'Chef Rakhi',
    '7875732006',
    'care@thusotiffin.com',
    'MANAGED_BY_SUPER_ADMIN',
    'Green Park, Lohegaon Wagholi Rd, Opp. Yojna Poultry Farm, Lohegaon, Pune',
    'Pune',
    'active',
    TRUE
)
ON CONFLICT (id) DO NOTHING;

-- Add provider_id tenant isolation columns and provider invoice/UPI fields
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS provider_id VARCHAR(80) NOT NULL DEFAULT 'provider-thuso';
ALTER TABLE public.business_settings ADD COLUMN IF NOT EXISTS provider_id VARCHAR(80) NOT NULL DEFAULT 'provider-thuso';
ALTER TABLE public.business_settings ADD COLUMN IF NOT EXISTS alternate_phone VARCHAR(30);
ALTER TABLE public.business_settings ADD COLUMN IF NOT EXISTS upi_id VARCHAR(120);
ALTER TABLE public.business_settings ADD COLUMN IF NOT EXISTS account_name VARCHAR(150);
ALTER TABLE public.holidays ADD COLUMN IF NOT EXISTS provider_id VARCHAR(80) NOT NULL DEFAULT 'provider-thuso';

-- Backfill any existing NULL rows to primary Thuso provider
UPDATE public.customers SET provider_id = 'provider-thuso' WHERE provider_id IS NULL;
UPDATE public.business_settings SET provider_id = 'provider-thuso' WHERE provider_id IS NULL;
UPDATE public.holidays SET provider_id = 'provider-thuso' WHERE provider_id IS NULL;

-- Ensure unique provider_id on business_settings and lookup indexes
CREATE UNIQUE INDEX IF NOT EXISTS uq_business_settings_provider ON public.business_settings(provider_id);
CREATE INDEX IF NOT EXISTS idx_customers_provider ON public.customers(provider_id);
CREATE INDEX IF NOT EXISTS idx_holidays_provider ON public.holidays(provider_id);
CREATE INDEX IF NOT EXISTS idx_providers_phone ON public.providers(phone);

NOTIFY pgrst, 'reload schema';
