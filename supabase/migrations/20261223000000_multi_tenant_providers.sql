-- ==============================================================================
-- MULTI-TENANT PROVIDERS MIGRATION (Run in Supabase SQL Editor before deploying)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS providers (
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

-- Seed primary Thuso Super Admin provider (idempotent)
INSERT INTO providers (id, business_name, owner_name, phone, email, password, address, city, status, is_super_admin)
VALUES (
    'provider-thuso',
    'Thuso – Rakhi''s Kitchen',
    'Chef Rakhi',
    '7875732006',
    'care@thusotiffin.com',
    'yasht007',
    'Green Park, Lohegaon Wagholi Rd, Opp. Yojna Poultry Farm, Lohegaon, Pune',
    'Pune',
    'active',
    TRUE
)
ON CONFLICT (id) DO NOTHING;

-- Add provider_id tenant isolation columns
ALTER TABLE customers ADD COLUMN IF NOT EXISTS provider_id VARCHAR(80) NOT NULL DEFAULT 'provider-thuso';
ALTER TABLE business_settings ADD COLUMN IF NOT EXISTS provider_id VARCHAR(80) NOT NULL DEFAULT 'provider-thuso';
ALTER TABLE holidays ADD COLUMN IF NOT EXISTS provider_id VARCHAR(80) NOT NULL DEFAULT 'provider-thuso';

-- Backfill any existing NULL rows to primary Thuso provider
UPDATE customers SET provider_id = 'provider-thuso' WHERE provider_id IS NULL;
UPDATE business_settings SET provider_id = 'provider-thuso' WHERE provider_id IS NULL;
UPDATE holidays SET provider_id = 'provider-thuso' WHERE provider_id IS NULL;

-- Ensure unique provider_id on business_settings
CREATE UNIQUE INDEX IF NOT EXISTS uq_business_settings_provider ON business_settings(provider_id);
CREATE INDEX IF NOT EXISTS idx_customers_provider ON customers(provider_id);
CREATE INDEX IF NOT EXISTS idx_holidays_provider ON holidays(provider_id);
CREATE INDEX IF NOT EXISTS idx_providers_phone ON providers(phone);
