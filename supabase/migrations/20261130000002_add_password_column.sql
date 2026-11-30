-- ==============================================================================
-- ADD OPTIONAL PASSWORD COLUMN TO CUSTOMERS
-- ==============================================================================

ALTER TABLE IF EXISTS customers ADD COLUMN IF NOT EXISTS password TEXT;

-- Refresh table grants
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
