import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://jxgfuktxmxcmqmxnmsfm.supabase.co';
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp4Z2Z1a3R4bXhjbXFteG5tc2ZtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NjQ4MjAsImV4cCI6MjExMTU0MDgyMH0.rJQ5SZUHIVc4c6BXLMaBXlSrIeCwaf1i4XYq6KE91-o';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ ${msg}`);
}

async function runLiveSupabaseTests() {
  console.log('===========================================================');
  console.log('PHASE 6: LIVE SUPABASE CLOUD DATABASE & RLS VERIFICATION');
  console.log(`Project URL: ${SUPABASE_URL}`);
  console.log('===========================================================\n');

  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });

  // 1. Connection check
  console.log('[Step 1] Verifying Cloud Database Connection...');
  const { data: testQuery, error: connErr } = await supabase.from('customer_balances').select('count');
  assert(!connErr, `Successfully connected to Supabase PostgreSQL (Error: ${connErr?.message || 'none'})`);

  // 2. Authentication: Anonymous Sign-in for Shopkeeper 1
  console.log('\n[Step 2] Authenticating Shopkeeper 1 via Anonymous Sign-in...');
  const { data: authData, error: authErr } = await supabase.auth.signInAnonymously({
    options: {
      data: {
        full_name: 'Ramesh Sharma',
        shop_name: 'Sharma General Kirana Store',
      },
    },
  });

  assert(!authErr && Boolean(authData.user), `Shopkeeper 1 authenticated (UUID: ${authData.user?.id})`);
  const user1 = authData.user!;

  // Create Profile in public.profiles table
  const { data: profileData, error: profErr } = await supabase
    .from('profiles')
    .insert({
      id: user1.id,
      full_name: 'Ramesh Sharma',
      shop_name: 'Sharma General Kirana Store',
      preferred_language: 'en-IN',
    })
    .select()
    .single();

  assert(!profErr || profErr.code === '23505', 'Profile registered in public.profiles table');

  // 3. Customer Creation: Create customer "Raju"
  console.log('\n[Step 3] Testing Customer Creation...');
  const { data: customerRaju, error: custErr } = await supabase
    .from('customers')
    .insert({
      user_id: user1.id,
      name: 'Raju',
      phone: '+91 98450 12345',
    })
    .select()
    .single();

  assert(!custErr && Boolean(customerRaju), `Customer "Raju" created in PostgreSQL (ID: ${customerRaju?.id})`);

  // 4. Initial Credit Transaction: Initial balance ₹200
  console.log('\n[Step 4] Setting up Expected Test: Initial balance ₹200...');
  const { data: initTx, error: initTxErr } = await supabase
    .from('transactions')
    .insert({
      user_id: user1.id,
      customer_id: customerRaju.id,
      transaction_type: 'credit_sale',
      amount: 200,
      description: 'Initial Kirana groceries',
      quantity: 5,
      unit: 'kg',
    })
    .select()
    .single();

  assert(!initTxErr && Boolean(initTx), 'Recorded initial credit purchase of ₹200');

  // Verify initial balance
  const { data: initialBalance } = await supabase.rpc('get_customer_balance', {
    p_customer_id: customerRaju.id,
    p_user_id: user1.id,
  });
  console.log(`Current Balance for Raju: ₹${initialBalance}`);
  assert(Number(initialBalance) === 200, `Initial balance is strictly ₹200 (got ₹${initialBalance})`);

  // 5. Expected Test Part 2: Credit sale ₹120 -> Expected balance: ₹320
  console.log('\n[Step 5] Recording Credit Sale of ₹120...');
  const { data: creditTx, error: creditTxErr } = await supabase
    .from('transactions')
    .insert({
      user_id: user1.id,
      customer_id: customerRaju.id,
      transaction_type: 'credit_sale',
      amount: 120,
      description: 'Rice',
      quantity: 2,
      unit: 'kg',
    })
    .select()
    .single();

  assert(!creditTxErr && Boolean(creditTx), 'Recorded ₹120 credit sale for Raju');

  const { data: balanceAfterCredit } = await supabase.rpc('get_customer_balance', {
    p_customer_id: customerRaju.id,
    p_user_id: user1.id,
  });
  console.log(`Balance after ₹120 credit: ₹${balanceAfterCredit}`);
  assert(Number(balanceAfterCredit) === 320, `Balance is now ₹320 (₹200 + ₹120)`);

  // 6. Expected Test Part 3: Repayment ₹100 -> Final balance: ₹220
  console.log('\n[Step 6] Recording Repayment of ₹100...');
  const { data: repayTx, error: repayTxErr } = await supabase
    .from('transactions')
    .insert({
      user_id: user1.id,
      customer_id: customerRaju.id,
      transaction_type: 'repayment',
      amount: 100,
      description: 'Cash repayment',
    })
    .select()
    .single();

  assert(!repayTxErr && Boolean(repayTx), 'Recorded ₹100 repayment from Raju');

  const { data: finalBalance } = await supabase.rpc('get_customer_balance', {
    p_customer_id: customerRaju.id,
    p_user_id: user1.id,
  });
  console.log(`Final Authoritative Balance for Raju: ₹${finalBalance}`);
  assert(
    Number(finalBalance) === 220,
    `Final balance is strictly ₹220 (Initial ₹200 + ₹120 credit - ₹100 repayment = ₹220)`
  );

  // 7. Duplicate Transaction Prevention Trigger (Requirement: trg_prevent_duplicate_transaction)
  console.log('\n[Step 7] Testing Database Duplicate Submission Prevention Trigger...');
  const { data: dupTx, error: dupErr } = await supabase
    .from('transactions')
    .insert({
      user_id: user1.id,
      customer_id: customerRaju.id,
      transaction_type: 'repayment',
      amount: 100,
      description: 'Cash repayment',
    })
    .select();

  assert(
    Boolean(dupErr),
    `Database trigger blocked identical transaction: "${dupErr?.message}"`
  );

  // 8. Excess Repayment Rejection Trigger (Requirement: trg_validate_transaction)
  console.log('\n[Step 8] Testing Excess Repayment Rejection Trigger (Attempt ₹500 repayment when balance is ₹220)...');
  const { data: excessTx, error: excessErr } = await supabase
    .from('transactions')
    .insert({
      user_id: user1.id,
      customer_id: customerRaju.id,
      transaction_type: 'repayment',
      amount: 500,
      description: 'Excess repayment attempt',
    })
    .select();

  assert(
    Boolean(excessErr),
    `Database trigger blocked excess repayment: "${excessErr?.message}"`
  );

  // 9. Dashboard Summary RPC
  console.log('\n[Step 9] Testing Dashboard Summary RPC...');
  const { data: summaryData, error: summaryErr } = await supabase.rpc('get_dashboard_summary', {
    p_user_id: user1.id,
  });
  assert(!summaryErr, 'Dashboard summary query executed successfully');
  console.log('Dashboard summary from PostgreSQL:', summaryData);
  assert(Number(summaryData.total_outstanding) === 220, 'Total outstanding across customers is ₹220');

  // 10. Multi-User Isolation (Row Level Security Check)
  console.log('\n[Step 10] Testing Multi-User Data Isolation with RLS...');
  const supabaseUser2 = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  const { data: user2Auth, error: u2Err } = await supabaseUser2.auth.signInAnonymously();
  assert(!u2Err && Boolean(user2Auth.user), `Shopkeeper 2 authenticated (UUID: ${user2Auth.user?.id})`);

  // Attempt to read Shopkeeper 1's customers as Shopkeeper 2
  const { data: user2VisibleCustomers } = await supabaseUser2.from('customers').select('*');
  console.log(`Customers visible to Shopkeeper 2: ${user2VisibleCustomers?.length || 0}`);
  assert(
    (user2VisibleCustomers?.length || 0) === 0,
    'RLS strictly prevents Shopkeeper 2 from seeing Shopkeeper 1 customers (0 visible)'
  );

  // Attempt to read Shopkeeper 1's transactions as Shopkeeper 2
  const { data: user2VisibleTxs } = await supabaseUser2.from('transactions').select('*');
  console.log(`Transactions visible to Shopkeeper 2: ${user2VisibleTxs?.length || 0}`);
  assert(
    (user2VisibleTxs?.length || 0) === 0,
    'RLS strictly prevents Shopkeeper 2 from seeing Shopkeeper 1 transactions (0 visible)'
  );

  console.log('\n===========================================================');
  console.log('🎉 ALL LIVE SUPABASE POSTGRESQL & RLS TESTS PASSED 100%!');
  console.log('===========================================================\n');
}

runLiveSupabaseTests().catch((e) => {
  console.error(e);
  process.exit(1);
});
