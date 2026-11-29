import { Customer, ExtractedIntent, SupportedLanguage, ValidationIssue, ValidationResult, VoiceIntentType } from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';

// Number words conversion map
const WORD_TO_NUMBER: Record<string, number> = {
  half: 0.5,
  'आधा': 0.5,
  'ಅರ್ಧ': 0.5,
  one: 1,
  'ek': 1,
  'एक': 1,
  'ಒಂದು': 1,
  two: 2,
  'do': 2,
  'दो': 2,
  'ಎರಡು': 2,
  three: 3,
  'teen': 3,
  'तीन': 3,
  'ಮೂರು': 3,
  four: 4,
  'chaar': 4,
  'चार': 4,
  'ನಾಲ್ಕು': 4,
  five: 5,
  'paanch': 5,
  'पांच': 5,
  'ಐದು': 5,
  six: 6,
  'chhah': 6,
  'छह': 6,
  'ಆರು': 6,
  seven: 7,
  'saat': 7,
  'सात': 7,
  'ಏಳು': 7,
  eight: 8,
  'aath': 8,
  'आठ': 8,
  'ಎಂಟು': 8,
  nine: 9,
  'nau': 9,
  'नौ': 9,
  'ಒಂಬತ್ತು': 9,
  ten: 10,
  'das': 10,
  'दस': 10,
  'ಹತ್ತು': 10,
};

// Known Kirana grocery items for accurate extraction
const GROCERY_ITEMS: Record<string, string> = {
  // English
  rice: 'Rice',
  sugar: 'Sugar',
  oil: 'Cooking Oil',
  wheat: 'Wheat Flour',
  flour: 'Atta',
  atta: 'Atta',
  dal: 'Toor Dal',
  soap: 'Washing Soap',
  milk: 'Milk',
  tea: 'Tea Powder',
  coffee: 'Coffee Powder',
  ghee: 'Desi Ghee',
  bread: 'Bread',
  eggs: 'Eggs',
  salt: 'Salt',
  spices: 'Masala Spices',
  biscuit: 'Biscuits',
  biscuits: 'Biscuits',
  maggi: 'Noodles',
  // Hindi
  'चावल': 'Rice',
  chawal: 'Rice',
  'चीनी': 'Sugar',
  cheeni: 'Sugar',
  'तेल': 'Cooking Oil',
  tel: 'Cooking Oil',
  'दाल': 'Dal',
  'दूध': 'Milk',
  doodh: 'Milk',
  'साबुन': 'Soap',
  sabun: 'Soap',
  'चाय': 'Tea Powder',
  // Kannada
  'ಅಕ್ಕಿ': 'Rice',
  akki: 'Rice',
  'ಸಕ್ಕರೆ': 'Sugar',
  sakkare: 'Sugar',
  'ಎಣ್ಣೆ': 'Cooking Oil',
  enne: 'Cooking Oil',
  'ಬೇಳೆ': 'Dal',
  bele: 'Dal',
  'ಹಾಲು': 'Milk',
  haalu: 'Milk',
  'ಸೋಪು': 'Soap',
  sopu: 'Soap',
};

// Common Indian Kirana customer name transliterations (Hindi Devanagari & Kannada to Latin)
const INDIC_NAME_TRANSLITERATIONS: Record<string, string> = {
  'राजू': 'raju',
  'राजु': 'raju',
  'ರಾಜು': 'raju',
  'रमेश': 'ramesh',
  'ರಮೇಶ್': 'ramesh',
  'सुरेश': 'suresh',
  'ಸುರೇಶ್': 'suresh',
  'अनीता': 'anita',
  'ಅನಿತಾ': 'anita',
  'महेश': 'mahesh',
  'ಮಹೇಶ್': 'mahesh',
  'विकास': 'vikas',
  'ವಿಕಾಸ್': 'vikas',
  'प्रिया': 'priya',
  'ಪ್ರಿಯಾ': 'priya',
  'दीपक': 'deepak',
  'ದೀಪಕ್': 'deepak',
  'सुनीता': 'sunita',
  'ಸುನಿತಾ': 'sunita',
  'अमित': 'amit',
  'ಅಮಿತ್': 'amit',
  'संजय': 'sanjay',
  'ಸಂಜಯ್': 'sanjay',
  'पूजा': 'pooja',
  'ಪೂಜಾ': 'pooja',
};

// Normalize Devanagari and Kannada numerals to standard ASCII digits
export function normalizeIndicDigits(str: string): string {
  const indicDigits: Record<string, string> = {
    '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
    '೦': '0', '೧': '1', '೨': '2', '೩': '3', '೪': '4', '೫': '5', '೬': '6', '೭': '7', '೮': '8', '೯': '9'
  };
  return str.replace(/[०-९೦-೯]/g, (char) => indicDigits[char] || char);
}

class IntentParserService {
  /**
   * Main entry point for natural language extraction.
   * Employs Supabase Edge Function if configured; otherwise deterministically parses.
   */
  public async extractIntent(
    transcript: string,
    language: SupportedLanguage,
    customers: Customer[]
  ): Promise<ExtractedIntent> {
    const cleanText = transcript.trim();
    if (!cleanText) {
      throw new Error('Transcript is empty');
    }

    // Attempt Server-Side Edge Function if explicitly configured in environment
    if (import.meta.env.VITE_USE_EDGE_INTENT_EXTRACTOR === 'true' && isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase.functions.invoke('intent-extractor', {
          body: {
            transcript: cleanText,
            language,
            customers: customers.map((c) => ({ id: c.id, name: c.name })),
          },
        });

        if (!error && data && data.intent && data.provider === 'gemini-live-ai') {
          return {
            intent: data.intent,
            customer_name: data.customer_name || '',
            matched_customer_id: data.matched_customer_id,
            description: data.description || 'Kirana items',
            quantity: data.quantity ? Number(data.quantity) : undefined,
            unit: data.unit || undefined,
            amount: data.amount ? Number(data.amount) : undefined,
            currency: 'INR',
            language,
            confidence: Number(data.confidence) || 0.95,
            follow_up_question: data.follow_up_question,
            provider: 'server-ai',
          };
        }
      } catch (err) {
        console.warn('Edge function not available, falling back to deterministic parser:', err);
      }
    }

    // Guaranteed Deterministic Demo Parser
    return this.parseDeterministically(cleanText, language, customers);
  }

  /**
   * Deterministic rule-based parser across English, Hindi, and Kannada
   */
  public parseDeterministically(
    text: string,
    language: SupportedLanguage,
    customers: Customer[]
  ): ExtractedIntent {
    const normalizedText = normalizeIndicDigits(text);
    const lower = normalizedText.toLowerCase();

    // 1. Determine Intent
    let intent: VoiceIntentType = 'credit_sale'; // default

    const isBalanceQuery =
      lower.includes('owe') ||
      lower.includes('balance') ||
      lower.includes('how much') ||
      lower.includes('kitna') ||
      lower.includes('kitna udhaar') ||
      lower.includes('baaki') ||
      lower.includes('बाकी') ||
      lower.includes('कितना') ||
      lower.includes('ಎಷ್ಟು') ||
      lower.includes('eshtu') ||
      lower.includes('kodbeku');

    const isRepayment =
      !isBalanceQuery &&
      (lower.includes('paid') ||
        lower.includes('pay') ||
        lower.includes('repaid') ||
        lower.includes('given') ||
        lower.includes('gave') ||
        lower.includes('jama') ||
        lower.includes('diye') ||
        lower.includes('diya') ||
        lower.includes('वापस') ||
        lower.includes('जमा') ||
        lower.includes('ಕೊಟ್ಟರು') ||
        lower.includes('kottaru') ||
        lower.includes('payment'));

    const isHistory =
      lower.includes('history') ||
      lower.includes('statement') ||
      lower.includes('transactions') ||
      lower.includes('hisaab') ||
      lower.includes('itihaas');

    if (isBalanceQuery) {
      intent = 'balance_query';
    } else if (isHistory) {
      intent = 'transaction_history';
    } else if (isRepayment) {
      intent = 'repayment';
    } else {
      intent = 'credit_sale';
    }

    // 2. Identify Customer Name
    let customerName = '';
    let matchedCustomerId: string | undefined;

    const sortedCustomers = [...customers].sort((a, b) => b.name.length - a.name.length);

    // 2a. Check Indic transliteration dictionary first (for Devanagari & Kannada script names)
    for (const [indicName, latinName] of Object.entries(INDIC_NAME_TRANSLITERATIONS)) {
      if (text.includes(indicName)) {
        const found = sortedCustomers.find(
          (c) => c.name.toLowerCase() === latinName || c.name.toLowerCase().startsWith(latinName)
        );
        if (found) {
          customerName = found.name;
          matchedCustomerId = found.id;
          break;
        } else {
          customerName = latinName.charAt(0).toUpperCase() + latinName.slice(1);
          break;
        }
      }
    }

    // 2b. If not matched via transliteration, scan known customer names
    if (!customerName) {
      for (const c of sortedCustomers) {
        const cLower = c.name.toLowerCase();
        // Match full name or first name
        const firstName = cLower.split(' ')[0];
        if (lower.includes(cLower) || (firstName.length >= 3 && lower.includes(firstName))) {
          customerName = c.name;
          matchedCustomerId = c.id;
          break;
        }
      }
    }

    // Fallback: If not in known list, pick first capitalized word or first non-stopword token
    if (!customerName) {
      const words = normalizedText.split(/\s+/);
      for (const w of words) {
        const cleanW = w.replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
        if (cleanW && /^[A-Z][a-z]+$/.test(cleanW) && !['How', 'Today', 'Rupaye', 'Rupees', 'Rs', 'Credit'].includes(cleanW)) {
          customerName = cleanW;
          break;
        }
      }
      if (!customerName && words.length > 0) {
        customerName = words[0].replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, '');
      }
    }

    // 3. Extract Amount
    let amount: number | undefined;

    // Regex for numeric amounts e.g. "120 rupees", "₹120", "worth 120", "rs 120", "120"
    const amountRegexes = [
      /(?:worth|rs\.?|inr|₹|amount of|rupees|rupaye|rupayi|ರೂಪಾಯಿ|रुपये)\s*[:=]?\s*(\d+(?:\.\d+)?)/i,
      /(\d+(?:\.\d+)?)\s*(?:rupees|rupaye|rupayi|rs\.?|inr|₹|ರೂಪಾಯಿ|रुपये)/i,
      /worth\s*(\d+(?:\.\d+)?)/i,
      /\b(\d{2,6})\b/, // any 2 to 6 digit standalone number
    ];

    for (const rx of amountRegexes) {
      const match = normalizedText.match(rx);
      if (match && match[1]) {
        amount = parseFloat(match[1]);
        break;
      }
    }

    // 4. Extract Quantity and Unit (for credit sales)
    let quantity: number | undefined;
    let unit: string | undefined;

    // Pattern: "two kilos", "2 kg", "5 packets", "1 litre", "2 kilos of rice"
    const qtyRegex = /(?:(\d+(?:\.\d+)?)|(half|one|two|three|four|five|six|seven|eight|nine|ten|आधा|एक|दो|तीन|चार|पांच|ಎರಡು|ಒಂದು|ಮೂರು))\s*(kilos?|kg|kgs|packets?|pkts?|litres?|ltr|tin|bags?|grams?|gm|बोरी|किलो|ಕಿಲೋ|ಲೀಟರ್|ಕೆಜಿ)/i;
    const qtyMatch = normalizedText.match(qtyRegex);

    if (qtyMatch) {
      if (qtyMatch[1]) {
        quantity = parseFloat(qtyMatch[1]);
      } else if (qtyMatch[2]) {
        quantity = WORD_TO_NUMBER[qtyMatch[2].toLowerCase()] || 1;
      }

      const rawUnit = (qtyMatch[3] || '').toLowerCase();
      if (rawUnit.startsWith('k') || rawUnit.includes('किलो') || rawUnit.includes('ಕಿಲೋ') || rawUnit.includes('ಕೆಜಿ')) {
        unit = 'kg';
      } else if (rawUnit.startsWith('l') || rawUnit.includes('ಲೀಟರ್')) {
        unit = 'litre';
      } else if (rawUnit.startsWith('p') || rawUnit.startsWith('b')) {
        unit = 'packet';
      } else if (rawUnit.startsWith('g')) {
        unit = 'gm';
      } else {
        unit = rawUnit;
      }
    }

    // 5. Extract Product / Description
    let description: string | undefined;
    for (const [key, label] of Object.entries(GROCERY_ITEMS)) {
      if (lower.includes(key.toLowerCase())) {
        description = label;
        break;
      }
    }

    // If intent is repayment, standard description
    if (intent === 'repayment') {
      description = 'Cash/UPI Repayment';
    } else if (!description && intent === 'credit_sale') {
      // Try to extract from text: "credit for X" or "rice worth"
      const descMatch = text.match(/(?:of|for|worth)\s+([a-zA-Z\s]+)(?:worth|on|for|\d)/i);
      if (descMatch && descMatch[1] && descMatch[1].trim().length > 2) {
        description = descMatch[1].trim();
      } else {
        description = 'Kirana grocery';
      }
    }

    return {
      intent,
      customer_name: customerName,
      matched_customer_id: matchedCustomerId,
      description,
      quantity,
      unit,
      amount,
      currency: 'INR',
      language,
      confidence: 0.95,
      provider: 'deterministic-demo',
    };
  }

  /**
   * Validation Engine: Checks customer existence, positive amounts, ambiguity & balance rules
   */
  public async validateExtractedIntent(
    extracted: ExtractedIntent,
    customers: Customer[]
  ): Promise<ValidationResult> {
    const issues: ValidationIssue[] = [];
    let matchedCustomer: Customer | undefined;
    let ambiguousMatches: Customer[] = [];
    let needsNewCustomerConfirmation = false;

    // Check Customer Name
    const rawName = (extracted.customer_name || '').trim();
    if (!rawName) {
      issues.push({
        field: 'customer_name',
        message: 'Customer name could not be identified from voice.',
        type: 'error',
      });
    } else {
      // Find matching customers with cross-script transliteration support
      const lowerName = rawName.toLowerCase();
      const transliterated =
        INDIC_NAME_TRANSLITERATIONS[rawName] || INDIC_NAME_TRANSLITERATIONS[lowerName];

      const directMatches = customers.filter((c) => {
        const cLower = c.name.toLowerCase();
        return (
          cLower === lowerName ||
          cLower.startsWith(lowerName) ||
          (transliterated && (cLower === transliterated || cLower.startsWith(transliterated)))
        );
      });

      if (directMatches.length === 1) {
        matchedCustomer = directMatches[0];
      } else if (directMatches.length > 1) {
        // Exact match check
        const exact = directMatches.find((c) => c.name.toLowerCase() === lowerName);
        if (exact) {
          matchedCustomer = exact;
        } else {
          ambiguousMatches = directMatches;
          issues.push({
            field: 'customer_name',
            message: `Multiple customers match "${rawName}". Please select one.`,
            type: 'warning',
          });
        }
      } else {
        // Customer does not exist yet
        needsNewCustomerConfirmation = true;
        issues.push({
          field: 'customer_name',
          message: `"${rawName}" is a new customer. Confirm to add them to your ledger.`,
          type: 'warning',
        });
      }
    }

    // Check Amount (required for credit_sale and repayment)
    if (extracted.intent === 'credit_sale' || extracted.intent === 'repayment') {
      if (!extracted.amount || isNaN(extracted.amount) || extracted.amount <= 0) {
        issues.push({
          field: 'amount',
          message: 'A positive financial amount in rupees is required.',
          type: 'error',
        });
      }
    }

    // Check Repayment vs Balance (Scenario E: Prevent repayment exceeding outstanding balance)
    if (extracted.intent === 'repayment' && matchedCustomer && extracted.amount) {
      const currentBalance = matchedCustomer.outstanding_balance || 0;
      if (extracted.amount > currentBalance) {
        issues.push({
          field: 'repayment_excess',
          message: `Repayment amount ₹${extracted.amount} exceeds customer's outstanding balance of ₹${currentBalance}. Repayments cannot exceed balance.`,
          type: 'error',
        });
      }
    }

    const hasErrors = issues.some((i) => i.type === 'error');

    return {
      isValid: !hasErrors,
      issues,
      matchedCustomer,
      ambiguousMatches: ambiguousMatches.length > 0 ? ambiguousMatches : undefined,
      needsNewCustomerConfirmation,
    };
  }

  /**
   * Helper: Generate localized confirmation speech text
   */
  public generateSpokenConfirmation(
    intent: ExtractedIntent,
    customerName: string,
    newBalance?: number
  ): string {
    const lang = intent.language;
    const amount = intent.amount || 0;
    const product = intent.description || 'Kirana items';

    if (intent.intent === 'credit_sale') {
      if (lang === 'hi-IN') {
        return `${customerName} का ${amount} रुपये का ${product} का उधार सफलतापूर्वक दर्ज हो गया।`;
      }
      if (lang === 'kn-IN') {
        return `${customerName} ಅವರ ${amount} ರೂಪಾಯಿ ${product} ಉದ್ಧರಿ ದಾಖಲಾಗಿದೆ.`;
      }
      return `Recorded credit sale of ${amount} rupees for ${customerName} successfully.`;
    }

    if (intent.intent === 'repayment') {
      if (lang === 'hi-IN') {
        return `${customerName} से ${amount} रुपये की जमा राशि दर्ज हो गई। बाकी उधार ${newBalance !== undefined ? newBalance : ''} रुपये है।`;
      }
      if (lang === 'kn-IN') {
        return `${customerName} ಅವರ ${amount} ರೂಪಾಯಿ ಪಾವತಿ ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ಬಾಕಿ ಮೊತ್ತ ${newBalance !== undefined ? newBalance : ''} ರೂಪಾಯಿ.`;
      }
      return `Recorded payment of ${amount} rupees from ${customerName}. Updated balance is ${newBalance !== undefined ? newBalance : ''} rupees.`;
    }

    if (intent.intent === 'balance_query') {
      const bal = newBalance || 0;
      if (lang === 'hi-IN') {
        return `${customerName} का कुल बाकी उधार ${bal} रुपये है।`;
      }
      if (lang === 'kn-IN') {
        return `${customerName} ಅವರ ಒಟ್ಟು ಬಾಕಿ ${bal} ರೂಪಾಯಿ ಇದೆ.`;
      }
      return `${customerName} owes you ${bal} rupees.`;
    }

    return `Transaction completed for ${customerName}.`;
  }
}

export const intentParserService = new IntentParserService();
