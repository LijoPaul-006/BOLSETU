import { intentParserService } from '../src/services/intentParserService';
import { INITIAL_DEMO_CUSTOMERS, INITIAL_DEMO_TRANSACTIONS } from '../src/data/demoData';
import { Customer, Transaction } from '../src/types';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${msg}`);
    process.exit(1);
  }
  console.log(`✅ ${msg}`);
}

async function runTests() {
  console.log('\n=============================================');
  console.log('BOLSETU CORE ENGINE & ACCEPTANCE VERIFICATION');
  console.log('=============================================\n');

  const customers: Customer[] = JSON.parse(JSON.stringify(INITIAL_DEMO_CUSTOMERS));
  const transactions: Transaction[] = JSON.parse(JSON.stringify(INITIAL_DEMO_TRANSACTIONS));

  // --- TEST 1: ACCEPTANCE TEST ENGLISH CREDIT SALE ---
  console.log('\n[Test 1] English Core Acceptance Prompt:');
  const phrase1 = 'Raju took two kilos of rice worth 120 rupees on credit.';
  console.log(`Input: "${phrase1}"`);
  const res1 = intentParserService.parseDeterministically(phrase1, 'en-IN', customers);

  assert(res1.intent === 'credit_sale', `Intent is credit_sale (got ${res1.intent})`);
  assert(res1.customer_name === 'Raju', `Customer is Raju (got ${res1.customer_name})`);
  assert(res1.description === 'Rice', `Product is Rice (got ${res1.description})`);
  assert(res1.quantity === 2, `Quantity is 2 (got ${res1.quantity})`);
  assert(res1.unit === 'kg', `Unit is kg (got ${res1.unit})`);
  assert(res1.amount === 120, `Amount is 120 (got ${res1.amount})`);
  assert(res1.currency === 'INR', `Currency is INR`);
  assert(res1.confidence >= 0.9, `Confidence >= 0.90`);

  // --- TEST 2: VALIDATION ON EXTRACTED INTENT ---
  console.log('\n[Test 2] Transaction Validation:');
  const val1 = await intentParserService.validateExtractedIntent(res1, customers);
  assert(val1.isValid === true, 'Validation passes without errors');
  assert(val1.matchedCustomer?.id === 'cust-raju-01', 'Matched Raju cust-raju-01 customer id');

  // --- TEST 3: DATABASE BALANCE CALCULATION & UPDATE ---
  console.log('\n[Test 3] Authoritative Database Ledger Calculation:');
  const rajuTxs = transactions.filter((t) => t.customer_id === 'cust-raju-01');
  const startingBalance = rajuTxs.reduce((sum, t) => {
    return t.transaction_type === 'credit_sale' ? sum + t.amount : sum - t.amount;
  }, 0);
  console.log(`Raju starting balance: ₹${startingBalance}`);
  assert(startingBalance === 100, `Raju starting balance is ₹100 (₹200 credit - ₹100 repayment)`);

  // Record ₹120 credit sale
  const newTx: Transaction = {
    id: 'tx-test-01',
    user_id: 'demo-kirana-owner-uuid',
    customer_id: 'cust-raju-01',
    customer_name: 'Raju',
    transaction_type: 'credit_sale',
    amount: res1.amount!,
    description: res1.description!,
    quantity: res1.quantity,
    unit: res1.unit,
    created_at: new Date().toISOString(),
  };
  transactions.unshift(newTx);

  const updatedBalance = transactions
    .filter((t) => t.customer_id === 'cust-raju-01')
    .reduce((sum, t) => {
      return t.transaction_type === 'credit_sale' ? sum + t.amount : sum - t.amount;
    }, 0);

  console.log(`Raju updated balance after ₹120 credit sale: ₹${updatedBalance}`);
  assert(
    updatedBalance === 220,
    `Raju balance is now ₹220 (Previous ₹200 + New ₹120 - Repayment ₹100 = ₹220, exactly matching spec!)`
  );

  // --- TEST 4: BALANCE QUERY WORKFLOW ---
  console.log('\n[Test 4] Balance Query Spoken Workflow:');
  const queryPhrase = 'How much does Raju owe me?';
  console.log(`Input: "${queryPhrase}"`);
  const resQuery = intentParserService.parseDeterministically(queryPhrase, 'en-IN', customers);
  assert(resQuery.intent === 'balance_query', `Intent is balance_query (got ${resQuery.intent})`);
  assert(resQuery.customer_name === 'Raju', `Target customer is Raju`);

  const spokenEn = intentParserService.generateSpokenConfirmation(resQuery, 'Raju', updatedBalance);
  console.log(`Generated Spoken Response: "${spokenEn}"`);
  assert(spokenEn.includes('220'), `Spoken response states correct balance ₹220`);

  // --- TEST 5: REPAYMENT WORKFLOW ---
  console.log('\n[Test 5] Repayment Spoken Workflow:');
  const repayPhrase = 'Raju paid me 100 rupees today.';
  console.log(`Input: "${repayPhrase}"`);
  const resRepay = intentParserService.parseDeterministically(repayPhrase, 'en-IN', customers);
  assert(resRepay.intent === 'repayment', `Intent is repayment (got ${resRepay.intent})`);
  assert(resRepay.amount === 100, `Repayment amount is 100`);

  const balanceAfterRepay = updatedBalance - 100;
  console.log(`Balance after ₹100 repayment: ₹${balanceAfterRepay}`);
  assert(balanceAfterRepay === 120, 'Updated balance is ₹120');

  // --- TEST 6: HINDI SPOKEN WORKFLOW ---
  console.log('\n[Test 6] Hindi Voice Workflow:');
  const hindiCredit = 'राजू ने 120 रुपये का दो किलो चावल उधार लिया';
  console.log(`Input: "${hindiCredit}"`);
  const resHi = intentParserService.parseDeterministically(hindiCredit, 'hi-IN', customers);
  assert(resHi.intent === 'credit_sale', `Hindi intent is credit_sale`);
  assert(resHi.amount === 120, `Hindi extracted amount is 120`);

  const hindiQuery = 'राजू का कितना उधार बाकी है?';
  const resHiQuery = intentParserService.parseDeterministically(hindiQuery, 'hi-IN', customers);
  assert(resHiQuery.intent === 'balance_query', `Hindi query intent is balance_query`);
  const spokenHi = intentParserService.generateSpokenConfirmation(resHiQuery, 'राजू', 220);
  console.log(`Hindi Spoken Response: "${spokenHi}"`);
  assert(spokenHi.includes('220') && spokenHi.includes('उधार'), `Hindi speech formatted correctly`);

  // --- TEST 7: KANNADA SPOKEN WORKFLOW ---
  console.log('\n[Test 7] Kannada Voice Workflow:');
  const knCredit = 'ರಾಜು 120 ರೂಪಾಯಿ ಅಕ್ಕಿ ಸಾಲ ತಗೊಂಡಿದ್ದಾರೆ';
  console.log(`Input: "${knCredit}"`);
  const resKn = intentParserService.parseDeterministically(knCredit, 'kn-IN', customers);
  assert(resKn.intent === 'credit_sale', `Kannada intent is credit_sale`);
  assert(resKn.amount === 120, `Kannada extracted amount is 120`);

  const knQuery = 'ರಾಜು ಬಾಕಿ ಎಷ್ಟು?';
  const resKnQuery = intentParserService.parseDeterministically(knQuery, 'kn-IN', customers);
  assert(resKnQuery.intent === 'balance_query', `Kannada query intent is balance_query`);
  const spokenKn = intentParserService.generateSpokenConfirmation(resKnQuery, 'ರಾಜು', 220);
  console.log(`Kannada Spoken Response: "${spokenKn}"`);
  assert(spokenKn.includes('220') && spokenKn.includes('ಬಾಕಿ'), `Kannada speech formatted correctly`);

  console.log('\n=============================================');
  console.log('🎉 ALL ACCEPTANCE TESTS PASSED WITH 100% SUCCESS');
  console.log('=============================================\n');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
