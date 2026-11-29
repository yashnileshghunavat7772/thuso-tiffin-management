import {
  Customer,
  Subscription,
  DeliveryRecord,
  Invoice,
  Payment,
  Notification,
  AuditLog,
  BusinessSettings,
  Holiday,
} from "@/types";

export const initialBusinessSettings: BusinessSettings = {
  id: "setting-01",
  business_name: "Thuso – Rakhi's Kitchen",
  tagline: "Tiffin Service • Catering • Party Orders",
  phone: "7875732006",
  alternate_phone: "7385843281",
  email: "care@thusotiffin.com",
  address: "Green Park, Lohegaon Wagoli Road, Opposite Yojna Poultry Farm, Lohegaon, Pune – Maharashtra",
  gst_number: "27AABCU9603R1ZM",
  upi_id: "7875732006",
  account_name: "Rakhi",
  default_lunch_rate: 60,
  default_dinner_rate: 60,
  default_extra_rate: 70,
  billing_cycle_day: 1,
  due_days_after_issue: 7,
  timezone: "Asia/Kolkata",
  currency: "INR",
  date_format: "DD MMM YYYY",
  updated_at: new Date().toISOString(),
};

export const initialCustomers: Customer[] = [
  {
    id: "cust-001",
    customer_number: "THU-001",
    name: "Rahul",
    phone: "+91 98230 11223",
    email: "rahul@example.com",
    address: "Flat 402, Sunshine Heights, FC Road, Pune - 411004",
    company: "Infosys Tech Park",
    delivery_notes: "Leave with security if flat locked. Less spicy.",
    status: "active",
    join_date: "2026-08-01",
    created_at: "2026-08-01T10:00:00Z",
    updated_at: "2026-08-01T10:00:00Z",
  },
  {
    id: "cust-002",
    customer_number: "THU-002",
    name: "Amit Sharma",
    phone: "9875892210",
    email: "amit.sharma@example.com",
    address: "Flat 304, Sunrise Residency, Wagholi, Pune – 412207",
    company: "Zomato HQ",
    delivery_notes: "Deliver at flat or security. Prefers extra salad.",
    status: "active",
    join_date: "2026-09-15",
    created_at: "2026-09-15T11:00:00Z",
    updated_at: "2026-09-15T11:00:00Z",
  },
  {
    id: "cust-003",
    customer_number: "THU-003",
    name: "Sneha",
    phone: "+91 98760 99881",
    email: "sneha@example.com",
    address: "B-12, Green Acres Society, Aundh, Pune - 411007",
    company: "Cognizant",
    delivery_notes: "Mild spice only, less oil requested.",
    status: "active",
    join_date: "2026-10-01",
    created_at: "2026-10-01T09:30:00Z",
    updated_at: "2026-10-01T09:30:00Z",
  },
  {
    id: "cust-004",
    customer_number: "THU-004",
    name: "Priya Patel",
    phone: "+91 97654 32110",
    email: "priya.p@example.com",
    address: "Tower 3, Apt 1104, Blue Ridge, Hinjawadi Phase 1, Pune",
    company: "Wipro Technologies",
    delivery_notes: "Prefers 4 chapatis instead of rice on Wednesdays.",
    status: "active",
    join_date: "2026-10-10",
    created_at: "2026-10-10T14:00:00Z",
    updated_at: "2026-10-10T14:00:00Z",
  },
  {
    id: "cust-005",
    customer_number: "THU-005",
    name: "Ramesh Sharma",
    phone: "+91 98901 77665",
    email: "ramesh.s@example.com",
    address: "Flat 101, Om Residency, Baner Road, Pune - 411045",
    company: "TCS Hinjawadi",
    delivery_notes: "Ring bell twice.",
    status: "active",
    join_date: "2026-11-01",
    created_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-11-01T10:00:00Z",
  },
  {
    id: "cust-006",
    customer_number: "THU-006",
    name: "Neha Kulkarni",
    phone: "+91 98555 12344",
    email: "neha.k@example.com",
    address: "Row House 7, Silver Oak, Koregaon Park, Pune - 411001",
    company: "Symbiosis Institute",
    delivery_notes: "Strict Jain food (no onion/garlic).",
    status: "active",
    join_date: "2026-11-05",
    created_at: "2026-11-05T08:00:00Z",
    updated_at: "2026-11-05T08:00:00Z",
  },
];

export const initialSubscriptions: Subscription[] = [
  {
    id: "sub-001",
    customer_id: "cust-001",
    plan_name: "Daily Flexible Tiffin",
    meals: "both",
    schedule: "daily",
    billing_type: "per_tiffin",
    monthly_rate: 0,
    lunch_rate: 60,
    dinner_rate: 60,
    extra_meal_rate: 70,
    start_date: "2026-08-01",
    status: "active",
    notes: "Votes daily in WhatsApp poll",
    created_at: "2026-08-01T10:00:00Z",
    updated_at: "2026-08-01T10:00:00Z",
  },
  {
    id: "sub-002",
    customer_id: "cust-002",
    plan_name: "Daily Flexible Tiffin",
    meals: "both",
    schedule: "daily",
    billing_type: "per_tiffin",
    monthly_rate: 0,
    lunch_rate: 60,
    dinner_rate: 60,
    extra_meal_rate: 70,
    start_date: "2026-09-15",
    status: "active",
    notes: "Votes daily in WhatsApp poll",
    created_at: "2026-09-15T11:00:00Z",
    updated_at: "2026-09-15T11:00:00Z",
  },
  {
    id: "sub-003",
    customer_id: "cust-003",
    plan_name: "Daily Flexible Tiffin",
    meals: "both",
    schedule: "daily",
    billing_type: "per_tiffin",
    monthly_rate: 0,
    lunch_rate: 60,
    dinner_rate: 60,
    extra_meal_rate: 70,
    start_date: "2026-10-01",
    status: "active",
    notes: "Votes daily in WhatsApp poll",
    created_at: "2026-10-01T09:30:00Z",
    updated_at: "2026-10-01T09:30:00Z",
  },
  {
    id: "sub-004",
    customer_id: "cust-004",
    plan_name: "Daily Flexible Tiffin",
    meals: "both",
    schedule: "daily",
    billing_type: "per_tiffin",
    monthly_rate: 0,
    lunch_rate: 60,
    dinner_rate: 60,
    extra_meal_rate: 70,
    start_date: "2026-10-10",
    status: "active",
    notes: "Votes daily in WhatsApp poll",
    created_at: "2026-10-10T14:00:00Z",
    updated_at: "2026-10-10T14:00:00Z",
  },
  {
    id: "sub-005",
    customer_id: "cust-005",
    plan_name: "Daily Flexible Tiffin",
    meals: "both",
    schedule: "daily",
    billing_type: "per_tiffin",
    monthly_rate: 0,
    lunch_rate: 60,
    dinner_rate: 60,
    extra_meal_rate: 70,
    start_date: "2026-11-01",
    status: "active",
    notes: "Votes daily in WhatsApp poll",
    created_at: "2026-11-01T10:00:00Z",
    updated_at: "2026-11-01T10:00:00Z",
  },
  {
    id: "sub-006",
    customer_id: "cust-006",
    plan_name: "Jain Special Tiffin",
    meals: "both",
    schedule: "daily",
    billing_type: "per_tiffin",
    monthly_rate: 0,
    lunch_rate: 65,
    dinner_rate: 65,
    extra_meal_rate: 75,
    start_date: "2026-11-05",
    status: "active",
    notes: "Jain preparation",
    created_at: "2026-11-05T08:00:00Z",
    updated_at: "2026-11-05T08:00:00Z",
  },
];

function generateDailyPollDeliveries(): DeliveryRecord[] {
  const records: DeliveryRecord[] = [];

  // Generate historical poll records for Nov 1 to 28
  for (let day = 1; day <= 28; day++) {
    const dayStr = day < 10 ? `0${day}` : `${day}`;
    const dateStr = `2026-11-${dayStr}`;

    // For Rahul (cust-001): ordered mostly, took 22 lunches, 18 dinners
    if (day % 4 !== 0) {
      records.push({
        id: `del-001-${dateStr}-l`,
        customer_id: "cust-001",
        subscription_id: "sub-001",
        delivery_date: dateStr,
        meal_type: "lunch",
        status: "delivered",
        quantity: 1,
        price: 60,
        notes: "Voted Yes in WhatsApp poll",
        created_at: `${dateStr}T10:00:00Z`,
        updated_at: `${dateStr}T13:00:00Z`,
      });
    } else {
      records.push({
        id: `del-001-${dateStr}-l`,
        customer_id: "cust-001",
        subscription_id: "sub-001",
        delivery_date: dateStr,
        meal_type: "lunch",
        status: "no_meal",
        quantity: 0,
        price: 0,
        notes: "Voted No (Out of station)",
        created_at: `${dateStr}T10:00:00Z`,
        updated_at: `${dateStr}T10:00:00Z`,
      });
    }

    if (day % 3 !== 0) {
      records.push({
        id: `del-001-${dateStr}-d`,
        customer_id: "cust-001",
        subscription_id: "sub-001",
        delivery_date: dateStr,
        meal_type: "dinner",
        status: "delivered",
        quantity: 1,
        price: 60,
        notes: "Voted Yes in WhatsApp poll",
        created_at: `${dateStr}T17:00:00Z`,
        updated_at: `${dateStr}T20:30:00Z`,
      });
    } else {
      records.push({
        id: `del-001-${dateStr}-d`,
        customer_id: "cust-001",
        subscription_id: "sub-001",
        delivery_date: dateStr,
        meal_type: "dinner",
        status: "no_meal",
        quantity: 0,
        price: 0,
        notes: "Voted No",
        created_at: `${dateStr}T17:00:00Z`,
        updated_at: `${dateStr}T17:00:00Z`,
      });
    }

    // Amit (cust-002)
    records.push({
      id: `del-002-${dateStr}-l`,
      customer_id: "cust-002",
      subscription_id: "sub-002",
      delivery_date: dateStr,
      meal_type: "lunch",
      status: day % 2 === 0 ? "delivered" : "no_meal",
      quantity: day % 2 === 0 ? 1 : 0,
      price: day % 2 === 0 ? 60 : 0,
      created_at: `${dateStr}T10:00:00Z`,
      updated_at: `${dateStr}T13:00:00Z`,
    });

    records.push({
      id: `del-002-${dateStr}-d`,
      customer_id: "cust-002",
      subscription_id: "sub-002",
      delivery_date: dateStr,
      meal_type: "dinner",
      status: "delivered",
      quantity: 1,
      price: 60,
      created_at: `${dateStr}T17:00:00Z`,
      updated_at: `${dateStr}T20:30:00Z`,
    });

    // Sneha (cust-003)
    records.push({
      id: `del-003-${dateStr}-l`,
      customer_id: "cust-003",
      subscription_id: "sub-003",
      delivery_date: dateStr,
      meal_type: "lunch",
      status: "delivered",
      quantity: 1,
      price: 60,
      created_at: `${dateStr}T10:00:00Z`,
      updated_at: `${dateStr}T13:00:00Z`,
    });

    records.push({
      id: `del-003-${dateStr}-d`,
      customer_id: "cust-003",
      subscription_id: "sub-003",
      delivery_date: dateStr,
      meal_type: "dinner",
      status: "delivered",
      quantity: 1,
      price: 60,
      created_at: `${dateStr}T17:00:00Z`,
      updated_at: `${dateStr}T20:30:00Z`,
    });
  }

  // -------------------------------------------------------------
  // TODAY: 29 NOVEMBER 2026 (EXACT MATCH FOR USER'S WHATSAPP POLL!)
  // -------------------------------------------------------------
  // Lunch:
  // Rahul: Yes (Delivered)
  // Amit: No (No Tiffin)
  // Sneha: Yes (Delivered)
  // Total Lunch = 2 tiffins (+ others if any)
  records.push({
    id: "del-001-2026-11-29-l",
    customer_id: "cust-001",
    subscription_id: "sub-001",
    delivery_date: "2026-11-29",
    meal_type: "lunch",
    status: "delivered",
    quantity: 1,
    price: 60,
    notes: "WhatsApp Poll: YES",
    created_at: "2026-11-29T10:00:00Z",
    updated_at: "2026-11-29T13:00:00Z",
  });

  records.push({
    id: "del-002-2026-11-29-l",
    customer_id: "cust-002",
    subscription_id: "sub-002",
    delivery_date: "2026-11-29",
    meal_type: "lunch",
    status: "no_meal",
    quantity: 0,
    price: 0,
    notes: "WhatsApp Poll: NO",
    created_at: "2026-11-29T10:00:00Z",
    updated_at: "2026-11-29T10:00:00Z",
  });

  records.push({
    id: "del-003-2026-11-29-l",
    customer_id: "cust-003",
    subscription_id: "sub-003",
    delivery_date: "2026-11-29",
    meal_type: "lunch",
    status: "delivered",
    quantity: 1,
    price: 60,
    notes: "WhatsApp Poll: YES",
    created_at: "2026-11-29T10:00:00Z",
    updated_at: "2026-11-29T13:00:00Z",
  });

  // Dinner:
  // Rahul: No (No Tiffin)
  // Amit: Yes (Ordered / Preparing)
  // Sneha: Yes (Ordered / Preparing)
  // Total Dinner = 2 tiffins
  records.push({
    id: "del-001-2026-11-29-d",
    customer_id: "cust-001",
    subscription_id: "sub-001",
    delivery_date: "2026-11-29",
    meal_type: "dinner",
    status: "no_meal",
    quantity: 0,
    price: 0,
    notes: "WhatsApp Poll: NO",
    created_at: "2026-11-29T16:00:00Z",
    updated_at: "2026-11-29T16:00:00Z",
  });

  records.push({
    id: "del-002-2026-11-29-d",
    customer_id: "cust-002",
    subscription_id: "sub-002",
    delivery_date: "2026-11-29",
    meal_type: "dinner",
    status: "ordered",
    quantity: 1,
    price: 60,
    notes: "WhatsApp Poll: YES",
    created_at: "2026-11-29T16:00:00Z",
    updated_at: "2026-11-29T16:00:00Z",
  });

  records.push({
    id: "del-003-2026-11-29-d",
    customer_id: "cust-003",
    subscription_id: "sub-003",
    delivery_date: "2026-11-29",
    meal_type: "dinner",
    status: "ordered",
    quantity: 1,
    price: 60,
    notes: "WhatsApp Poll: YES",
    created_at: "2026-11-29T16:00:00Z",
    updated_at: "2026-11-29T16:00:00Z",
  });

  return records;
}

export const initialDeliveryRecords: DeliveryRecord[] = generateDailyPollDeliveries();

export const initialInvoices: Invoice[] = [
  {
    id: "inv-2026-11-001",
    customer_id: "cust-001",
    invoice_number: "INV-202611-001",
    billing_month: "2026-11",
    period_start: "2026-11-01",
    period_end: "2026-11-30",
    total_amount: 2400,
    paid_amount: 1500,
    balance_due: 900,
    status: "partially_paid",
    due_date: "2026-12-05",
    notes: "Rahul - November bill: 22 Lunches, 18 Dinners ordered & delivered",
    created_at: "2026-11-28T18:00:00Z",
    updated_at: "2026-11-28T20:00:00Z",
    items: [
      {
        id: "item-11-01",
        invoice_id: "inv-2026-11-001",
        description: "Lunch Tiffins (22 delivered @ ₹60)",
        quantity: 22,
        unit_price: 60,
        amount: 1320,
        meal_type: "lunch",
        created_at: "2026-11-28T18:00:00Z",
      },
      {
        id: "item-11-02",
        invoice_id: "inv-2026-11-001",
        description: "Dinner Tiffins (18 delivered @ ₹60)",
        quantity: 18,
        unit_price: 60,
        amount: 1080,
        meal_type: "dinner",
        created_at: "2026-11-28T18:00:00Z",
      },
    ],
  },
  {
    id: "inv-2026-11-002",
    customer_id: "cust-002",
    invoice_number: "THU-2026-0105",
    billing_month: "2026-11",
    period_start: "2026-11-01",
    period_end: "2026-11-30",
    order_type: "Tiffin + Catering",
    subtotal: 12890,
    discount_amount: 644.50,
    discount_percent: 5,
    delivery_charges: 300,
    gst_amount: 627.28,
    total_amount: 13172.78,
    paid_amount: 2000,
    balance_due: 11172.78,
    status: "partially_paid",
    due_date: "2026-11-12",
    notes: "Amit Sharma - Monthly Tiffin & Catering Order",
    created_at: "2026-11-05T10:00:00Z",
    updated_at: "2026-11-05T12:00:00Z",
    items: [
      {
        id: "item-11-01",
        invoice_id: "inv-2026-11-002",
        description: "Monthly Tiffin – Veg Thali (Lunch)",
        quantity: 26,
        unit: "days",
        unit_price: 90.0,
        amount: 2340.0,
        meal_type: "lunch",
        created_at: "2026-11-05T10:00:00Z",
      },
      {
        id: "item-11-02",
        invoice_id: "inv-2026-11-002",
        description: "Monthly Tiffin – Dinner (Veg)",
        quantity: 26,
        unit: "days",
        unit_price: 80.0,
        amount: 2080.0,
        meal_type: "dinner",
        created_at: "2026-11-05T10:00:00Z",
      },
      {
        id: "item-11-03",
        invoice_id: "inv-2026-11-002",
        description: "Extra Roti / Chapati",
        quantity: 60,
        unit: "pcs",
        unit_price: 8.0,
        amount: 480.0,
        meal_type: "extra",
        created_at: "2026-11-05T10:00:00Z",
      },
      {
        id: "item-11-04",
        invoice_id: "inv-2026-11-002",
        description: "Sweet Dish (Gulab Jamun / Kheer)",
        quantity: 12,
        unit: "pcs",
        unit_price: 20.0,
        amount: 240.0,
        meal_type: "extra",
        created_at: "2026-11-05T10:00:00Z",
      },
      {
        id: "item-11-05",
        invoice_id: "inv-2026-11-002",
        description: "Catering – Birthday Party (Veg Buffet)",
        quantity: 25,
        unit: "guests",
        unit_price: 250.0,
        amount: 6250.0,
        meal_type: "monthly_fee",
        created_at: "2026-11-05T10:00:00Z",
      },
      {
        id: "item-11-06",
        invoice_id: "inv-2026-11-002",
        description: "Catering – Snacks (Vada Pav / Pasta / Fries)",
        quantity: 25,
        unit: "plates",
        unit_price: 60.0,
        amount: 1500.0,
        meal_type: "extra",
        created_at: "2026-11-05T10:00:00Z",
      },
    ],
  },
];

export const initialPayments: Payment[] = [
  {
    id: "pay-001",
    customer_id: "cust-001",
    invoice_id: "inv-2026-11-001",
    amount: 1500,
    payment_method: "upi",
    transaction_id: "UPI/20261128/998124881",
    status: "completed",
    payment_date: "2026-11-28T20:00:00Z",
    receipt_number: "REC-2026-112",
    notes: "Advance UPI via GPay",
    created_at: "2026-11-28T20:00:00Z",
  },
];

export const initialNotifications: Notification[] = [
  {
    id: "notif-001",
    customer_id: "cust-001",
    title: "Lunch Tiffin Delivered",
    message: "Your voted lunch tiffin was delivered at 12:45 PM. Enjoy your meal!",
    type: "delivery",
    is_read: false,
    created_at: "2026-11-29T12:45:00Z",
  },
];

export const initialAuditLogs: AuditLog[] = [];

export const initialHolidays: Holiday[] = [];
