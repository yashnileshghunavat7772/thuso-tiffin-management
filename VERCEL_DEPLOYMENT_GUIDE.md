# 🚀 Hosting Thuso Tiffin on Vercel with Cloud Database (Supabase)

This guide provides step-by-step instructions to host **Thuso – Rakhi's Kitchen** live on **Vercel** with a free, persistent cloud PostgreSQL database (**Supabase**).

---

## 📌 Prerequisites (All Free)
1. A **GitHub Account**: [github.com](https://github.com)
2. A **Supabase Account**: [supabase.com](https://supabase.com) (Free cloud PostgreSQL database)
3. A **Vercel Account**: [vercel.com](https://vercel.com) (Free high-speed hosting with SSL)

---

## Step 1: Create Your Free Cloud Database on Supabase (5 mins)

1. Go to [supabase.com](https://supabase.com) and click **Sign In** (you can sign in with GitHub).
2. Click **New Project**:
   - **Name**: `thuso-tiffin-db`
   - **Database Password**: Set a strong password (and save it).
   - **Region**: Choose `South Asia (Mumbai)` for fastest performance in India.
   - **Pricing Plan**: Free.
3. Click **Create new project** and wait ~1 minute for it to set up.

### Run Database Tables & Migrations:
4. On the left sidebar of Supabase, click **SQL Editor** (icon with `>_`).
5. Open the project file [supabase/migrations/20261129000000_thuso_initial_schema.sql](file:///c:/Users/yashn/OneDrive/Desktop/thuso%20tiffin%20record%20and%20invoice/supabase/migrations/20261129000000_thuso_initial_schema.sql) in your code editor.
6. Copy its entire content, paste it into the Supabase SQL Editor, and click **Run** (green button).
7. Next, open [supabase/seed.sql](file:///c:/Users/yashn/OneDrive/Desktop/thuso%20tiffin%20record%20and%20invoice/supabase/seed.sql), copy its content, paste into SQL Editor, and click **Run**.
   *This initializes the database with Thuso's business profile, customer accounts (Rahul, Amit Sharma, Sneha, etc.), pricing rates, and sample invoices.*

### Copy Your Supabase API Keys:
8. Go to **Project Settings** (gear icon at the bottom left) -> **API**.
9. Note down these two values:
   - **Project URL** (e.g. `https://xyzcompany.supabase.co`)
   - **Project API Keys** -> `anon` / `public` key

---

## Step 2: Push Code to GitHub (3 mins)

Open PowerShell or terminal in your project directory:
`c:\Users\yashn\OneDrive\Desktop\thuso tiffin record and invoice`

Run the following commands:

```powershell
# 1. Initialize git
git init

# 2. Stage all files
git add .

# 3. Create your first commit
git commit -m "Thuso Tiffin Management System with invoice template and logo theme"
```

Next:
1. Go to [github.com/new](https://github.com/new).
2. Repository name: `thuso-tiffin-management`.
3. Keep it **Private** (or Public) and click **Create repository**.
4. Run the commands shown by GitHub to push:

```powershell
git remote add origin https://github.com/YOUR_GITHUB_USERNAME/thuso-tiffin-management.git
git branch -M main
git push -u origin main
```

---

## Step 3: Deploy to Vercel (2 mins)

1. Go to [vercel.com](https://vercel.com) and log in with your GitHub account.
2. In your Vercel Dashboard, click **Add New...** -> **Project**.
3. Under **Import Git Repository**, locate `thuso-tiffin-management` and click **Import**.
4. In the configuration screen:
   - **Framework Preset**: `Next.js` (auto-detected).
   - **Root Directory**: `./` (leave default).
5. Expand **Environment Variables** and add the following 3 variables:

| Key | Value | Notes |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://your-project.supabase.co` | From Supabase Settings -> API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGciOi...` | From Supabase Settings -> API |
| `NEXT_PUBLIC_APP_NAME` | `Thuso Tiffin Management` | App title |

6. Click **Deploy**!

Vercel will build the project and output your live production URL in under 60 seconds:
`https://thuso-tiffin-management.vercel.app` (or your custom name).

---

## Step 4: Verification & Day-to-Day Use

Once deployed:
1. **Admin Portal**: Open `https://your-app.vercel.app/admin/dashboard` or `/admin/daily-register` to log daily WhatsApp poll votes and meal handovers.
2. **Customer Portal**: Customers can access `https://your-app.vercel.app/customer/dashboard` directly from their smartphones to see whether their tiffins were delivered.
3. **Bill Generation**: In `/admin/invoices/inv-2026-11-002`, test **Print / Save as PDF** and **Send on WhatsApp**.
4. **Custom Domain (Optional)**: In Vercel -> Project Settings -> **Domains**, you can connect your own domain (e.g. `thusotiffin.com` or `kitchen.thusotiffin.com`) with automated free SSL.
