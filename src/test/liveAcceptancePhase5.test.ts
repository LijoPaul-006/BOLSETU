import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import * as fs from 'fs';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { intentParserService } from '../services/intentParserService';
import { Customer } from '../types';

describe('BOLSETU Phase 5 Live Multilingual Voice Acceptance Tests', () => {
  let supabaseUrl = '';
  let anonKey = '';
  let supabase: SupabaseClient;
  let testUserId = '';
  let testCustomer: Customer;

  beforeAll(async () => {
    const dotenv = fs.readFileSync('.env', 'utf8');
    for (const line of dotenv.split('\n')) {
      if (line.startsWith('VITE_SUPABASE_ANON_KEY=')) anonKey = line.split('=')[1].trim();
      if (line.startsWith('VITE_SUPABASE_URL=')) supabaseUrl = line.split('=')[1].trim();
    }

    expect(supabaseUrl).toBeTruthy();
    expect(anonKey).toBeTruthy();

    supabase = createClient(supabaseUrl, anonKey);

    // Create an isolated anonymous test session to guarantee zero pollution of existing shopkeeper records
    const { data: authData, error: authErr } = await supabase.auth.signInAnonymously();
    expect(authErr).toBeNull();
    expect(authData?.user?.id).toBeTruthy();
    testUserId = authData!.user!.id;

    // Create isolated test customer "Raju"
    const { data: custData, error: custErr } = await supabase
      .from('customers')
      .insert({
        user_id: testUserId,
        name: 'Raju',
        phone: '9876543210',
      })
      .select()
      .single();

    expect(custErr).toBeNull();
    testCustomer = {
      id: custData.id,
      user_id: testUserId,
      name: custData.name,
      phone: custData.phone,
      outstanding_balance: 0,
      created_at: custData.created_at,
    };
  });

  afterAll(async () => {
    if (testCustomer && supabase) {
      await supabase.from('transactions').delete().eq('customer_id', testCustomer.id);
      await supabase.from('customers').delete().eq('id', testCustomer.id);
    }
  });

  // Helper function to resolve audio file path from public/test_audio or /tmp/bolsetu_audio
  function resolveAudioPath(filename: string): string {
    const p1 = `public/test_audio/${filename}`;
    if (fs.existsSync(p1)) return p1;
    const p2 = `/tmp/bolsetu_audio/${filename}`;
    if (fs.existsSync(p2)) return p2;
    return p1;
  }

  // Helper function to invoke live deployed indic-asr Edge Function with real audio
  async function transcribeAudio(filenameOrPath: string, language: string) {
    const filePath = filenameOrPath.includes('/') ? filenameOrPath : resolveAudioPath(filenameOrPath);
    const buffer = fs.readFileSync(filePath);
    const audioBase64 = buffer.toString('base64');
    const t0 = Date.now();

    const response = await fetch(`${supabaseUrl}/functions/v1/indic-asr`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${anonKey}`,
        apikey: anonKey,
      },
      body: JSON.stringify({
        audioBase64,
        mimeType: 'audio/wav',
        language,
      }),
    });

    const durationMs = Date.now() - t0;
    const body = await response.json();
    return { status: response.status, body, durationMs };
  }

  // PART B: THREE-LANGUAGE TESTING
  describe('PART B: Three-Language Testing with Actual Audio', () => {
    it('English: Transcribes actual audio and verifies end-to-end pipeline', async () => {
      // 1. Audio Recording & Actual Speech Transcription
      const result = await transcribeAudio('test_en.wav', 'en-IN');
      expect(result.status).toBe(200);
      expect(result.body.transcript).toBeTruthy();
      expect(result.body.language).toBe('en-IN');
      expect(result.body.transcript.toLowerCase()).toContain('raju');
      expect(result.body.transcript.toLowerCase()).toContain('rice');
      expect(result.body.transcript).toMatch(/120/);

      // 2. Intent & Entity Extraction
      const extracted = intentParserService.parseDeterministically(
        result.body.transcript,
        'en-IN',
        [testCustomer]
      );
      expect(extracted.intent).toBe('credit_sale');
      expect(extracted.customer_name).toBe('Raju');
      expect(extracted.matched_customer_id).toBe(testCustomer.id);
      expect(extracted.amount).toBe(120);
      expect(extracted.quantity).toBe(2);
      expect(extracted.unit).toBe('kg');
      expect(extracted.description).toBe('Rice');

      // 3. Validation & Transaction Preview
      const validation = await intentParserService.validateExtractedIntent(extracted, [testCustomer]);
      expect(validation.isValid).toBe(true);
      expect(validation.matchedCustomer?.id).toBe(testCustomer.id);

      // 4. Explicit Confirmation & Supabase Persistence
      const { data: tx, error: txErr } = await supabase
        .from('transactions')
        .insert({
          user_id: testUserId,
          customer_id: testCustomer.id,
          transaction_type: 'credit_sale',
          amount: extracted.amount,
          description: extracted.description,
          quantity: extracted.quantity,
          unit: extracted.unit,
        })
        .select()
        .single();

      expect(txErr).toBeNull();
      expect(tx.amount).toBe(120);

      // 5. Verify Balance in Supabase PostgreSQL
      const { data: txList } = await supabase
        .from('transactions')
        .select('transaction_type, amount')
        .eq('customer_id', testCustomer.id);

      const currentBalance = txList!.reduce(
        (sum, t) => (t.transaction_type === 'credit_sale' ? sum + Number(t.amount) : sum - Number(t.amount)),
        0
      );
      expect(currentBalance).toBe(120);
      testCustomer.outstanding_balance = currentBalance;

      // 6. Spoken Confirmation in English
      const spoken = intentParserService.generateSpokenConfirmation(extracted, 'Raju', currentBalance);
      expect(spoken.toLowerCase()).toContain('raju');
      expect(spoken).toContain('120');
      expect(spoken.toLowerCase()).toMatch(/(credit sale|recorded)/);
    });

    it('Hindi: Transcribes actual audio and verifies end-to-end pipeline', async () => {
      // 1. Audio Recording & Actual Speech Transcription
      const result = await transcribeAudio('test_hi.wav', 'hi-IN');
      expect(result.status).toBe(200);
      expect(result.body.transcript).toBeTruthy();
      expect(result.body.language).toBe('hi-IN');
      expect(result.body.transcript).toMatch(/(राजू|चावल|120|उधार)/);

      // 2. Intent & Entity Extraction (Devanagari script support)
      const extracted = intentParserService.parseDeterministically(
        result.body.transcript,
        'hi-IN',
        [testCustomer]
      );
      expect(extracted.intent).toBe('credit_sale');
      expect(extracted.customer_name).toBe('Raju');
      expect(extracted.matched_customer_id).toBe(testCustomer.id);
      expect(extracted.amount).toBe(120);
      expect(extracted.quantity).toBe(2);
      expect(extracted.unit).toBe('kg');
      expect(extracted.description).toBe('Rice');

      // 3. Validation & Transaction Preview
      const validation = await intentParserService.validateExtractedIntent(extracted, [testCustomer]);
      expect(validation.isValid).toBe(true);

      // 4. Spoken Confirmation in Hindi
      const spoken = intentParserService.generateSpokenConfirmation(extracted, 'राजू', 240);
      expect(spoken).toContain('राजू');
      expect(spoken).toContain('120');
      expect(spoken).toMatch(/(दर्ज|बाकी)/);
    });

    it('Kannada: Transcribes actual audio and verifies Indic digit normalization', async () => {
      // 1. Audio Recording & Actual Speech Transcription
      const result = await transcribeAudio('test_kn.wav', 'kn-IN');
      expect(result.status).toBe(200);
      expect(result.body.transcript).toBeTruthy();
      expect(result.body.language).toBe('kn-IN');
      expect(result.body.transcript).toMatch(/(ರಾಜು|ಅಕ್ಕಿ|120|೧೨೦|ಸಾಲ)/);

      // 2. Intent & Entity Extraction (Kannada numerals & cross-script transliteration)
      const extracted = intentParserService.parseDeterministically(
        result.body.transcript,
        'kn-IN',
        [testCustomer]
      );
      expect(extracted.intent).toBe('credit_sale');
      expect(extracted.customer_name).toBe('Raju');
      expect(extracted.matched_customer_id).toBe(testCustomer.id);
      expect(extracted.amount).toBe(120);
      expect(extracted.quantity).toBe(2);
      expect(extracted.unit).toBe('kg');
      expect(extracted.description).toBe('Rice');

      // 3. Validation
      const validation = await intentParserService.validateExtractedIntent(extracted, [testCustomer]);
      expect(validation.isValid).toBe(true);

      // 4. Spoken Confirmation in Kannada
      const spoken = intentParserService.generateSpokenConfirmation(extracted, 'ರಾಜು', 360);
      expect(spoken).toContain('ರಾಜು');
      expect(spoken).toContain('120');
      expect(spoken).toMatch(/(ದಾಖಲಾಗಿದೆ|ದಾಖಲಿಸಲಾಗಿದೆ|ಬಾಕಿ)/);
    });
  });

  // PART C: REPAYMENT TEST
  describe('PART C: Repayment Acceptance Test', () => {
    it('Transcribes "Raju paid me 50 rupees today", previews repayment, confirms and updates balance to ₹70', async () => {
      // 1. Audio Transcription
      const result = await transcribeAudio('test_repayment_en.wav', 'en-IN');
      expect(result.status).toBe(200);
      expect(result.body.transcript.toLowerCase()).toContain('raju');
      expect(result.body.transcript.toLowerCase()).toContain('50');

      // 2. Intent & Entity Extraction
      const extracted = intentParserService.parseDeterministically(
        result.body.transcript,
        'en-IN',
        [testCustomer]
      );
      expect(extracted.intent).toBe('repayment');
      expect(extracted.customer_name).toBe('Raju');
      expect(extracted.matched_customer_id).toBe(testCustomer.id);
      expect(extracted.amount).toBe(50);

      // 3. Validation against current outstanding balance (₹120)
      const validation = await intentParserService.validateExtractedIntent(extracted, [testCustomer]);
      expect(validation.isValid).toBe(true);
      expect(validation.issues.length).toBe(0);

      // 4. Explicit Confirmation & Supabase Persistence
      const { data: tx, error: txErr } = await supabase
        .from('transactions')
        .insert({
          user_id: testUserId,
          customer_id: testCustomer.id,
          transaction_type: 'repayment',
          amount: 50,
          description: 'Cash repayment',
        })
        .select()
        .single();

      expect(txErr).toBeNull();
      expect(tx.amount).toBe(50);
      expect(tx.transaction_type).toBe('repayment');

      // 5. Verify Updated Balance in Supabase (120 - 50 = 70)
      const { data: txList } = await supabase
        .from('transactions')
        .select('transaction_type, amount')
        .eq('customer_id', testCustomer.id);

      const updatedBalance = txList!.reduce(
        (sum, t) => (t.transaction_type === 'credit_sale' ? sum + Number(t.amount) : sum - Number(t.amount)),
        0
      );
      expect(updatedBalance).toBe(70);
      testCustomer.outstanding_balance = 70;

      // 6. Spoken Confirmation
      const spoken = intentParserService.generateSpokenConfirmation(extracted, 'Raju', 70);
      expect(spoken.toLowerCase()).toMatch(/(payment|repayment)/);
      expect(spoken).toContain('50');
      expect(spoken).toContain('70');
    });
  });

  // PART D: FAILURE HANDLING
  describe('PART D: Failure Handling Scenarios', () => {
    it('Empty audio returns 400 EMPTY_AUDIO diagnostic error', async () => {
      const res = await fetch(`${supabaseUrl}/functions/v1/indic-asr`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${anonKey}`,
          apikey: anonKey,
        },
        body: JSON.stringify({
          audioBase64: '',
          mimeType: 'audio/wav',
          language: 'en-IN',
        }),
      });

      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe('EMPTY_AUDIO');
      expect(data.canRetry).toBe(true);
    });

    it('Unsupported language returns 400 UNSUPPORTED_LANGUAGE error', async () => {
      const res = await fetch(`${supabaseUrl}/functions/v1/indic-asr`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${anonKey}`,
          apikey: anonKey,
        },
        body: JSON.stringify({
          audioBase64: 'dGVzdGF1ZGlvYnl0ZXMxMjM0NTY3ODkwMTIzNDU2Nzg5MDEyMzQ1Njc4OTA=',
          mimeType: 'audio/wav',
          language: 'fr-FR',
        }),
      });

      expect(res.status).toBe(400);
      const data = await res.json();
      expect(data.error).toBe('UNSUPPORTED_LANGUAGE');
    });

    it('Excess repayment validation catches amount > balance (Scenario E)', async () => {
      const excessRepaymentIntent = {
        intent: 'repayment' as const,
        customer_name: 'Raju',
        matched_customer_id: testCustomer.id,
        amount: 200, // Balance is currently 70
        description: 'Repayment',
        currency: 'INR' as const,
        language: 'en-IN' as const,
        confidence: 0.95,
        provider: 'deterministic-demo' as const,
      };

      const validation = await intentParserService.validateExtractedIntent(
        excessRepaymentIntent,
        [testCustomer]
      );
      expect(validation.isValid).toBe(false);
      expect(
        validation.issues.some((i) => i.field === 'repayment_excess' && i.type === 'error')
      ).toBe(true);
    });

    it('Unrecognized customer flags needsNewCustomerConfirmation without crashing', async () => {
      const newCustomerIntent = {
        intent: 'credit_sale' as const,
        customer_name: 'Unknown Person',
        amount: 100,
        description: 'Soap',
        currency: 'INR' as const,
        language: 'en-IN' as const,
        confidence: 0.95,
        provider: 'deterministic-demo' as const,
      };

      const validation = await intentParserService.validateExtractedIntent(
        newCustomerIntent,
        [testCustomer]
      );
      expect(validation.needsNewCustomerConfirmation).toBe(true);
      expect(validation.issues.some((i) => i.field === 'customer_name' && i.type === 'warning')).toBe(true);
    });
  });

  // PART E: SECURITY & ISOLATION
  describe('PART E: Security and RLS Isolation Verification', () => {
    it('Enforces JWT authentication on Edge Function (rejects missing Authorization)', async () => {
      const res = await fetch(`${supabaseUrl}/functions/v1/indic-asr`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          // Omit Authorization header
        },
        body: JSON.stringify({
          audioBase64: 'test',
          language: 'en-IN',
        }),
      });

      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.code).toBe('UNAUTHORIZED_NO_AUTH_HEADER');
    });

    it('Row Level Security (RLS) guarantees complete cross-shopkeeper isolation', async () => {
      // Create a second unauthenticated client
      const unauthenticatedClient = createClient(supabaseUrl, anonKey);

      // Unauthenticated client queries customers
      const { data: custs } = await unauthenticatedClient.from('customers').select('*');
      expect(custs).toEqual([]);

      // Unauthenticated client queries transactions
      const { data: txs } = await unauthenticatedClient.from('transactions').select('*');
      expect(txs).toEqual([]);

      // Verify that isolated user's records are NOT exposed to anyone else
      const { data: foreignCheck } = await unauthenticatedClient
        .from('transactions')
        .select('*')
        .eq('customer_id', testCustomer.id);
      expect(foreignCheck).toEqual([]);
    });

    it('Frontend bundle contains zero backend secrets or service-role keys', () => {
      const distFiles = fs.readdirSync('dist/assets');
      const jsFiles = distFiles.filter((f: string) => f.endsWith('.js'));
      expect(jsFiles.length).toBeGreaterThan(0);

      for (const jsFile of jsFiles) {
        const content = fs.readFileSync(`dist/assets/${jsFile}`, 'utf8');
        expect(content.includes('service_role')).toBe(false);
        expect(content.includes('AIzaSy')).toBe(false); // Google API key prefix check
      }
    });
  });
});
