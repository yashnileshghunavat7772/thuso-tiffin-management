# Thuso — Tiffin Management & Customer Portal

> **Production-grade SaaS web application built specifically for Thuso Tiffin Services.**
> Complete digital platform for managing customers, subscriptions, daily lunch/dinner delivery records, consumption history, monthly billing, invoices, payments, and live customer transparency.

---

## 🌟 Highlights & Core Principles

1. **Daily Operational Transparency (#1 Product Principle)**
   - Customers can log into their portal and immediately verify whether their lunch or dinner was delivered today.
   - Statuses: **Delivered** (Emerald), **Pending** (Amber), **Cancelled** (Rose), **Extra Tiffin** (Sky), **Not Taken** (Slate).

2. **Independent Lunch & Dinner Tracking**
   - Lunch and dinner are recorded as separate, independent events.
   - Marking lunch delivered never affects dinner status.

3. **High-Priority Daily Register (`/admin/daily-register`)**
   - Quick date selector and Lunch/Dinner meal tabs.
   - Status summary counter pills (Delivered, Pending, Cancelled, Extra, Not Taken, Total).
   - Fast 1-click bulk status updating with confirmation modal.
   - Desktop responsive table & mobile card layouts with direct phone call links.

4. **Automated Billing Engine & PDF Invoices (`/admin/billing` & `/admin/invoices`)**
   - Computes bills strictly from verified delivery records (delivered & extra meals).
   - Never silently recalculates finalized invoices.
   - Professional Thuso Tax Invoices with business GSTIN, customer details, itemized meal counts, rates, loyalty adjustments, balance due, and printable PDF styling.

5. **Integrated Payment & Receipt System (`/admin/payments`)**
   - Supports online UPI/Card payment simulation as well as offline recording of Cash, UPI (GPay/PhonePe/Paytm), and Bank Transfers.
   - Generates unique receipt numbers (`REC-2026-XXX`) and updates invoice balances in real-time.

6. **Interactive Customer Portal (`/customer/*`)**
   - **Today's Status**: Live delivery status badges with timestamps.
   - **Delivery Calendar**: Interactive monthly visual calendar with color-coded meal indicators.
   - **History**: Full historical delivery records and daily charges.
   - **Bills & Invoices**: View itemized invoices, balance due, and 1-click **Pay Now**.
   - **Receipts**: Official payment confirmation receipts.
   - **Quick Demo Customer Switcher**: Instantly switch between sample customer profiles (Ramesh Sharma, Priya Patel, Amit Verma, Neha Kulkarni, Rahul Singh, Sunita Deshmukh).

---

## 🛠️ Technology Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript (strict mode)
- **Styling**: Tailwind CSS & Thuso Brand Design System (Forest Green, Ivory Cream, Crisp White, Charcoal)
- **Icons**: Lucide React
- **Database Architecture**:
  - Supabase PostgreSQL schema with Row Level Security (RLS) policies (`supabase/migrations/`)
  - Out-of-the-box local persistent file database (`data/store.json`) for instant zero-dependency running and persistence
- **Timezone**: `Asia/Kolkata` (IST)

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js 18+ (Node.js LTS 26 is installed)
- npm or pnpm

### 2. Run the Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

- **Admin Portal**: [http://localhost:3000/admin/dashboard](http://localhost:3000/admin/dashboard)
- **Daily Register (Priority)**: [http://localhost:3000/admin/daily-register](http://localhost:3000/admin/daily-register)
- **Customer Portal**: [http://localhost:3000/customer/dashboard](http://localhost:3000/customer/dashboard)

### 3. Production Build
```bash
npm run build
npm start
```

---

## 🗄️ Database & Supabase Migrations

The full PostgreSQL migration file is located at:
`supabase/migrations/20261129000000_thuso_initial_schema.sql`

And seed data at:
`supabase/seed.sql`

Tables included:
- `profiles`
- `customers`
- `subscriptions`
- `delivery_records` (with `UNIQUE(customer_id, delivery_date, meal_type)`)
- `invoices`
- `invoice_items`
- `payments`
- `notifications`
- `audit_logs`
- `business_settings`
- `holidays`

---

## 📄 License
Proprietary — Developed for Thuso Tiffin Services.
