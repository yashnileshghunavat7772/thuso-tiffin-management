const fs = require('fs');
const path = require('path');

const storeData = {
  settings: {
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
    default_lunch_rate: 80,
    default_dinner_rate: 80,
    default_extra_rate: 80,
    billing_cycle_day: 1,
    due_days_after_issue: 7,
    timezone: "Asia/Kolkata",
    currency: "INR",
    date_format: "DD MMM YYYY",
    updated_at: new Date().toISOString()
  },
  customers: [],
  subscriptions: [],
  deliveryRecords: [],
  invoices: [],
  payments: [],
  notifications: [],
  auditLogs: [],
  holidays: []
};

const targetPath = path.join(__dirname, '..', 'data', 'store.json');
fs.writeFileSync(targetPath, JSON.stringify(storeData, null, 2), 'utf-8');
console.log('Clean production store with 0 dummy customers written to:', targetPath);
