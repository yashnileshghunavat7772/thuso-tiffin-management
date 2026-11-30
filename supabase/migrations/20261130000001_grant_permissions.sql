-- ==============================================================================
-- THUSO TIFFIN MANAGEMENT - POSTGREST ROLE PERMISSIONS FIX
-- ==============================================================================

-- 1. Grant schema usage
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON SCHEMA public TO postgres, service_role;

-- 2. Grant table and sequence permissions to service_role, authenticated, and anon
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

-- 3. Set default privileges for all future tables, sequences, and functions
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated, service_role;

-- 4. Explicit service_role full-access policies on all tables
DROP POLICY IF EXISTS service_role_customers_all ON customers;
CREATE POLICY service_role_customers_all ON customers FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_role_subscriptions_all ON subscriptions;
CREATE POLICY service_role_subscriptions_all ON subscriptions FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_role_deliveries_all ON delivery_records;
CREATE POLICY service_role_deliveries_all ON delivery_records FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_role_invoices_all ON invoices;
CREATE POLICY service_role_invoices_all ON invoices FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_role_invoice_items_all ON invoice_items;
CREATE POLICY service_role_invoice_items_all ON invoice_items FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_role_payments_all ON payments;
CREATE POLICY service_role_payments_all ON payments FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_role_notifications_all ON notifications;
CREATE POLICY service_role_notifications_all ON notifications FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS service_role_settings_all ON business_settings;
CREATE POLICY service_role_settings_all ON business_settings FOR ALL TO service_role USING (true) WITH CHECK (true);
