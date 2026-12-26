-- ==============================================================================
-- UNIVERSAL MENU & CORPORATE COMPANY MENU MIGRATION
-- Run in Supabase SQL Editor before deploying the Menu feature to production.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.universal_menu_items (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    provider_id VARCHAR(80) NOT NULL DEFAULT 'provider-thuso',
    category VARCHAR(20) NOT NULL CHECK (category IN ('breakfast', 'lunch', 'dinner', 'refreshment')),
    name VARCHAR(150) NOT NULL,
    default_rate NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (default_rate >= 0),
    unit VARCHAR(40) NOT NULL DEFAULT 'per plate',
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.corporate_menu_items (
    id UUID PRIMARY KEY DEFAULT extensions.uuid_generate_v4(),
    provider_id VARCHAR(80) NOT NULL DEFAULT 'provider-thuso',
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
    universal_item_id UUID REFERENCES public.universal_menu_items(id) ON DELETE SET NULL,
    category VARCHAR(20) NOT NULL CHECK (category IN ('breakfast', 'lunch', 'dinner', 'refreshment')),
    name VARCHAR(150) NOT NULL,
    default_rate NUMERIC(10, 2),
    company_rate NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (company_rate >= 0),
    unit VARCHAR(40) NOT NULL DEFAULT 'per plate',
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Secure both tables (server-side service_role only)
ALTER TABLE public.universal_menu_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.universal_menu_items FROM anon, authenticated;
GRANT ALL ON TABLE public.universal_menu_items TO service_role;

DROP POLICY IF EXISTS service_role_universal_menu_all ON public.universal_menu_items;
CREATE POLICY service_role_universal_menu_all
    ON public.universal_menu_items
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

ALTER TABLE public.corporate_menu_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.corporate_menu_items FROM anon, authenticated;
GRANT ALL ON TABLE public.corporate_menu_items TO service_role;

DROP POLICY IF EXISTS service_role_corporate_menu_all ON public.corporate_menu_items;
CREATE POLICY service_role_corporate_menu_all
    ON public.corporate_menu_items
    FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Indexes & duplicate-import protection
CREATE INDEX IF NOT EXISTS idx_universal_menu_provider_cat
    ON public.universal_menu_items(provider_id, category);
CREATE INDEX IF NOT EXISTS idx_universal_menu_provider_active
    ON public.universal_menu_items(provider_id, is_active);
CREATE INDEX IF NOT EXISTS idx_corporate_menu_provider_customer
    ON public.corporate_menu_items(provider_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_corporate_menu_customer_cat
    ON public.corporate_menu_items(customer_id, category);
CREATE UNIQUE INDEX IF NOT EXISTS uq_corporate_menu_universal_item
    ON public.corporate_menu_items(customer_id, universal_item_id)
    WHERE universal_item_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_universal_menu_default_per_cat
    ON public.universal_menu_items(provider_id, category)
    WHERE is_default = TRUE;
CREATE UNIQUE INDEX IF NOT EXISTS uq_corporate_menu_default_per_cat
    ON public.corporate_menu_items(customer_id, category)
    WHERE is_default = TRUE;

-- Allow Breakfast, Lunch, Refreshment, and Dinner in Daily Register
ALTER TABLE public.delivery_records
    DROP CONSTRAINT IF EXISTS delivery_records_meal_type_check;
ALTER TABLE public.delivery_records
    ADD CONSTRAINT delivery_records_meal_type_check
    CHECK (meal_type IN ('breakfast', 'lunch', 'refreshment', 'dinner'));

NOTIFY pgrst, 'reload schema';
