-- ==============================================================================
-- THUSO TIFFIN MANAGEMENT SYSTEM - SEED DATA
-- ==============================================================================

-- 1. Business Settings
INSERT INTO business_settings (
    id,
    business_name,
    tagline,
    phone,
    email,
    address,
    gst_number,
    default_lunch_rate,
    default_dinner_rate,
    default_extra_rate,
    billing_cycle_day,
    due_days_after_issue,
    timezone,
    currency,
    date_format
) VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'Thuso Tiffin Services',
    'Fresh, Pure & Nutritious Homemade Meals Daily',
    '+91 98765 43210',
    'admin@thusotiffin.com',
    'Plot 42, Food Tech Park, Shivaji Nagar, Pune, Maharashtra 411005',
    '27AABCU9603R1ZM',
    60.00,
    60.00,
    70.00,
    1,
    7,
    'Asia/Kolkata',
    'INR',
    'DD MMM YYYY'
) ON CONFLICT DO NOTHING;

-- 2. Customers
INSERT INTO customers (id, customer_number, name, phone, email, address, company, delivery_notes, status, join_date) VALUES
('b0000000-0000-0000-0000-000000000001', 'THU-001', 'Ramesh Sharma', '+91 98230 11223', 'ramesh.sharma@example.com', 'Flat 402, Sunshine Heights, FC Road, Pune', 'Infosys Tech Park', 'Leave with security if flat door locked. Ring bell twice.', 'active', '2026-08-01'),
('b0000000-0000-0000-0000-000000000002', 'THU-002', 'Priya Patel', '+91 98760 99881', 'priya.patel@example.com', 'B-12, Green Acres Society, Aundh, Pune', 'Cognizant', 'Mild spice only, less oil requested.', 'active', '2026-09-15'),
('b0000000-0000-0000-0000-000000000003', 'THU-003', 'Amit Verma', '+91 99221 44556', 'amit.verma@example.com', 'Cabin 304, WeWork Futura, Magarpatta City, Pune', 'Zomato HQ', 'Deliver at office reception before 12:45 PM.', 'active', '2026-10-01'),
('b0000000-0000-0000-0000-000000000004', 'THU-004', 'Neha Kulkarni', '+91 97654 32110', 'neha.k@example.com', 'Tower 3, Apt 1104, Blue Ridge, Hinjawadi Phase 1, Pune', 'Wipro Technologies', 'Prefers 4 chapatis instead of rice on Wednesdays.', 'active', '2026-10-10'),
('b0000000-0000-0000-0000-000000000005', 'THU-005', 'Rahul Singh', '+91 98901 77665', 'rahul.singh@example.com', 'Flat 101, Om Residency, Baner, Pune', 'TCS Hinjawadi', 'Dinner delivery between 8:00 PM and 8:30 PM.', 'active', '2026-11-01'),
('b0000000-0000-0000-0000-000000000006', 'THU-006', 'Sunita Deshmukh', '+91 98555 12344', 'sunita.d@example.com', 'Row House 7, Silver Oak, Koregaon Park, Pune', 'Symbiosis College', 'Strict Jain preparation (no onion, no garlic).', 'active', '2026-11-05')
ON CONFLICT DO NOTHING;

-- 3. Subscriptions
INSERT INTO subscriptions (id, customer_id, plan_name, meals, schedule, billing_type, lunch_rate, dinner_rate, extra_meal_rate, start_date, status) VALUES
('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'Both Meals (Daily)', 'both', 'daily', 'per_tiffin', 60.00, 60.00, 70.00, '2026-08-01', 'active'),
('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'Lunch Only (Weekdays)', 'lunch', 'weekdays', 'per_tiffin', 60.00, 60.00, 70.00, '2026-09-15', 'active'),
('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000003', 'Lunch Only (Daily)', 'lunch', 'daily', 'per_tiffin', 60.00, 60.00, 70.00, '2026-10-01', 'active'),
('c0000000-0000-0000-0000-000000000004', 'b0000000-0000-0000-0000-000000000004', 'Both Meals (Daily)', 'both', 'daily', 'per_tiffin', 60.00, 60.00, 70.00, '2026-10-10', 'active'),
('c0000000-0000-0000-0000-000000000005', 'b0000000-0000-0000-0000-000000000005', 'Dinner Only (Daily)', 'dinner', 'daily', 'per_tiffin', 60.00, 60.00, 70.00, '2026-11-01', 'active'),
('c0000000-0000-0000-0000-000000000006', 'b0000000-0000-0000-0000-000000000006', 'Both Meals (Weekdays)', 'both', 'weekdays', 'per_tiffin', 65.00, 65.00, 75.00, '2026-11-05', 'active')
ON CONFLICT DO NOTHING;
