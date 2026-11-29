import { describe, it, expect } from 'vitest';
import { intentParserService, normalizeIndicDigits } from './intentParserService';
import { Customer } from '../types';

describe('intentParserService Multilingual & Indic Digit Normalization Tests', () => {
  const sampleCustomers: Customer[] = [
    {
      id: 'c1',
      user_id: 'u1',
      name: 'Raju',
      phone: '9876543210',
      outstanding_balance: 100,
      created_at: new Date().toISOString(),
    },
    {
      id: 'c2',
      user_id: 'u1',
      name: 'Ramesh',
      phone: '9876543211',
      outstanding_balance: 50,
      created_at: new Date().toISOString(),
    },
  ];

  it('normalizes Devanagari and Kannada numerals to standard ASCII digits', () => {
    expect(normalizeIndicDigits('೧೨೦')).toBe('120');
    expect(normalizeIndicDigits('१२०')).toBe('120');
    expect(normalizeIndicDigits('ರಾಜು ೧೨೦ ರೂಪಾಯಿ')).toBe('ರಾಜು 120 ರೂಪಾಯಿ');
    expect(normalizeIndicDigits('राजू १२० रुपये')).toBe('राजू 120 रुपये');
  });

  it('extracts English credit sale with quantity, product and amount', () => {
    const text = 'Raju took two kilos of rice worth 120 rupees on credit.';
    const result = intentParserService.parseDeterministically(text, 'en-IN', sampleCustomers);

    expect(result.intent).toBe('credit_sale');
    expect(result.customer_name).toBe('Raju');
    expect(result.matched_customer_id).toBe('c1');
    expect(result.amount).toBe(120);
    expect(result.quantity).toBe(2);
    expect(result.unit).toBe('kg');
    expect(result.description).toBe('Rice');
  });

  it('extracts Hindi credit sale with Devanagari text, mapped customer, quantity and amount', () => {
    const text = 'राजू ने उधार में दो किलो चावल लिया, जिसकी कीमत 120 रुपये है।';
    const result = intentParserService.parseDeterministically(text, 'hi-IN', sampleCustomers);

    expect(result.intent).toBe('credit_sale');
    expect(result.customer_name).toBe('Raju');
    expect(result.matched_customer_id).toBe('c1');
    expect(result.amount).toBe(120);
    expect(result.quantity).toBe(2);
    expect(result.unit).toBe('kg');
    expect(result.description).toBe('Rice');
  });

  it('extracts Kannada credit sale with Kannada numerals and transliterated name', () => {
    const text = 'ರಾಜು ಎರಡು ಕಿಲೋ ಅಕ್ಕಿಯನ್ನು ೧೨೦ ರೂಪಾಯಿಗೆ ಸಾಲವಾಗಿ ತೆಗೆದುಕೊಂಡನು.';
    const result = intentParserService.parseDeterministically(text, 'kn-IN', sampleCustomers);

    expect(result.intent).toBe('credit_sale');
    expect(result.customer_name).toBe('Raju');
    expect(result.matched_customer_id).toBe('c1');
    expect(result.amount).toBe(120);
    expect(result.quantity).toBe(2);
    expect(result.unit).toBe('kg');
    expect(result.description).toBe('Rice');
  });

  it('extracts Hindi repayment with वापस and Devanagari numerals', () => {
    const text = 'राजू ने आज मुझे ₹50 वापस दिए।';
    const result = intentParserService.parseDeterministically(text, 'hi-IN', sampleCustomers);

    expect(result.intent).toBe('repayment');
    expect(result.customer_name).toBe('Raju');
    expect(result.matched_customer_id).toBe('c1');
    expect(result.amount).toBe(50);
  });

  it('extracts Kannada natural language balance query with ಎಷ್ಟು', () => {
    const text = 'ರಾಜು ಎಷ್ಟು ಹಣ ಕೊಡಬೇಕು';
    const result = intentParserService.parseDeterministically(text, 'kn-IN', sampleCustomers);

    expect(result.intent).toBe('balance_query');
    expect(result.customer_name).toBe('Raju');
    expect(result.matched_customer_id).toBe('c1');
  });

  it('validates repayments exceeding balance (Scenario E)', async () => {
    const extracted = {
      intent: 'repayment' as const,
      customer_name: 'Raju',
      matched_customer_id: 'c1',
      amount: 150, // Raju only owes 100
      description: 'Cash/UPI Repayment',
      currency: 'INR' as const,
      language: 'en-IN' as const,
      confidence: 0.95,
      provider: 'deterministic-demo' as const,
    };

    const validation = await intentParserService.validateExtractedIntent(extracted, sampleCustomers);
    expect(validation.isValid).toBe(false);
    expect(validation.issues.some((i) => i.field === 'repayment_excess' && i.type === 'error')).toBe(true);
  });
});
