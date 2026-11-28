import { Customer, Profile, Transaction } from '../types';

export const DEMO_USER_ID = 'demo-kirana-owner-uuid';

export const DEMO_PROFILE: Profile = {
  id: DEMO_USER_ID,
  full_name: 'Ramesh Sharma',
  shop_name: 'Sharma General Kirana Store',
  preferred_language: 'en-IN',
  created_at: '2026-01-01T08:00:00Z',
};

export const INITIAL_DEMO_CUSTOMERS: Customer[] = [
  {
    id: 'cust-raju-01',
    user_id: DEMO_USER_ID,
    name: 'Raju',
    phone: '+91 98450 12345',
    created_at: '2026-11-01T10:00:00Z',
  },
  {
    id: 'cust-priya-02',
    user_id: DEMO_USER_ID,
    name: 'Priya Sharma',
    phone: '+91 98451 23456',
    created_at: '2026-11-02T11:30:00Z',
  },
  {
    id: 'cust-suresh-03',
    user_id: DEMO_USER_ID,
    name: 'Suresh Kumar',
    phone: '+91 98452 34567',
    created_at: '2026-11-03T09:15:00Z',
  },
  {
    id: 'cust-anita-04',
    user_id: DEMO_USER_ID,
    name: 'Anita Devi',
    phone: '+91 98453 45678',
    created_at: '2026-11-04T14:20:00Z',
  },
  {
    id: 'cust-vikram-05',
    user_id: DEMO_USER_ID,
    name: 'Vikram Singh',
    phone: '+91 98454 56789',
    created_at: '2026-11-05T16:45:00Z',
  },
  {
    id: 'cust-lakshmi-06',
    user_id: DEMO_USER_ID,
    name: 'Lakshmi Amma',
    phone: '+91 98455 67890',
    created_at: '2026-11-06T08:30:00Z',
  },
  {
    id: 'cust-ramesh-07',
    user_id: DEMO_USER_ID,
    name: 'Ramesh Gowda',
    phone: '+91 98456 78901',
    created_at: '2026-11-07T12:00:00Z',
  },
  {
    id: 'cust-sunita-08',
    user_id: DEMO_USER_ID,
    name: 'Sunita Verma',
    phone: '+91 98457 89012',
    created_at: '2026-11-08T15:10:00Z',
  },
  {
    id: 'cust-mohammed-09',
    user_id: DEMO_USER_ID,
    name: 'Mohammed Farooq',
    phone: '+91 98458 90123',
    created_at: '2026-11-09T17:25:00Z',
  },
  {
    id: 'cust-deepa-10',
    user_id: DEMO_USER_ID,
    name: 'Deepa Hegde',
    phone: '+91 98459 01234',
    created_at: '2026-11-10T11:00:00Z',
  },
];

// Helper to construct realistic ISO timestamps
const today = new Date();
const formatIso = (daysAgo: number, hoursAgo: number = 0) => {
  const d = new Date(today);
  d.setDate(d.getDate() - daysAgo);
  d.setHours(d.getHours() - hoursAgo);
  return d.toISOString();
};

export const INITIAL_DEMO_TRANSACTIONS: Transaction[] = [
  // Raju: Previous credit sale ₹200, Repayment ₹100 -> Starting balance ₹100
  // When user executes acceptance test (New credit sale ₹120), balance becomes ₹220
  {
    id: 'tx-raju-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-raju-01',
    customer_name: 'Raju',
    transaction_type: 'credit_sale',
    amount: 200,
    description: 'Wheat flour & mustard oil',
    quantity: 5,
    unit: 'kg',
    created_at: formatIso(5, 2),
  },
  {
    id: 'tx-raju-02',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-raju-01',
    customer_name: 'Raju',
    transaction_type: 'repayment',
    amount: 100,
    description: 'Cash repayment',
    created_at: formatIso(3, 4),
  },

  // Priya Sharma: Active credit customer
  {
    id: 'tx-priya-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-priya-02',
    customer_name: 'Priya Sharma',
    transaction_type: 'credit_sale',
    amount: 450,
    description: 'Basmati rice & Toor dal',
    quantity: 3,
    unit: 'kg',
    created_at: formatIso(4, 1),
  },
  {
    id: 'tx-priya-02',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-priya-02',
    customer_name: 'Priya Sharma',
    transaction_type: 'repayment',
    amount: 200,
    description: 'UPI repayment',
    created_at: formatIso(2, 3),
  },

  // Suresh Kumar
  {
    id: 'tx-suresh-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-suresh-03',
    customer_name: 'Suresh Kumar',
    transaction_type: 'credit_sale',
    amount: 680,
    description: 'Sunflower cooking oil & spices',
    quantity: 2,
    unit: 'litre',
    created_at: formatIso(6, 5),
  },
  {
    id: 'tx-suresh-02',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-suresh-03',
    customer_name: 'Suresh Kumar',
    transaction_type: 'credit_sale',
    amount: 150,
    description: 'Tea powder & sugar',
    quantity: 1,
    unit: 'kg',
    created_at: formatIso(0, 3), // today
  },

  // Anita Devi
  {
    id: 'tx-anita-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-anita-04',
    customer_name: 'Anita Devi',
    transaction_type: 'credit_sale',
    amount: 320,
    description: 'Washing soap & pulses',
    quantity: 4,
    unit: 'packet',
    created_at: formatIso(3, 1),
  },

  // Vikram Singh
  {
    id: 'tx-vikram-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-vikram-05',
    customer_name: 'Vikram Singh',
    transaction_type: 'credit_sale',
    amount: 850,
    description: 'Grocery staples & ghee',
    quantity: 1,
    unit: 'tin',
    created_at: formatIso(7, 4),
  },
  {
    id: 'tx-vikram-02',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-vikram-05',
    customer_name: 'Vikram Singh',
    transaction_type: 'repayment',
    amount: 500,
    description: 'GooglePay repayment',
    created_at: formatIso(1, 2),
  },

  // Lakshmi Amma
  {
    id: 'tx-lakshmi-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-lakshmi-06',
    customer_name: 'Lakshmi Amma',
    transaction_type: 'credit_sale',
    amount: 240,
    description: 'Idli rava & urad dal',
    quantity: 2,
    unit: 'kg',
    created_at: formatIso(2, 6),
  },

  // Ramesh Gowda
  {
    id: 'tx-ramesh-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-ramesh-07',
    customer_name: 'Ramesh Gowda',
    transaction_type: 'credit_sale',
    amount: 520,
    description: 'Ragi flour & jaggery',
    quantity: 5,
    unit: 'kg',
    created_at: formatIso(4, 3),
  },
  {
    id: 'tx-ramesh-02',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-ramesh-07',
    customer_name: 'Ramesh Gowda',
    transaction_type: 'repayment',
    amount: 300,
    description: 'Cash repayment',
    created_at: formatIso(0, 1), // today
  },

  // Sunita Verma
  {
    id: 'tx-sunita-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-sunita-08',
    customer_name: 'Sunita Verma',
    transaction_type: 'credit_sale',
    amount: 180,
    description: 'Milk packets & bread',
    quantity: 4,
    unit: 'packet',
    created_at: formatIso(1, 7),
  },

  // Mohammed Farooq
  {
    id: 'tx-mohammed-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-mohammed-09',
    customer_name: 'Mohammed Farooq',
    transaction_type: 'credit_sale',
    amount: 940,
    description: 'Basmati rice bag',
    quantity: 1,
    unit: 'bag',
    created_at: formatIso(5, 4),
  },
  {
    id: 'tx-mohammed-02',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-mohammed-09',
    customer_name: 'Mohammed Farooq',
    transaction_type: 'repayment',
    amount: 400,
    description: 'Cash repayment',
    created_at: formatIso(2, 2),
  },

  // Deepa Hegde
  {
    id: 'tx-deepa-01',
    user_id: DEMO_USER_ID,
    customer_id: 'cust-deepa-10',
    customer_name: 'Deepa Hegde',
    transaction_type: 'credit_sale',
    amount: 360,
    description: 'Coconut oil & coffee powder',
    quantity: 1,
    unit: 'bottle',
    created_at: formatIso(0, 4), // today
  },
];
