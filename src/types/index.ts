export type SupportedLanguage = 'en-IN' | 'hi-IN' | 'kn-IN';

export interface LanguageOption {
  code: SupportedLanguage;
  name: string;
  nativeName: string;
  flag: string;
  examplePrompt: string;
}

export type TransactionType = 'credit_sale' | 'repayment';

export type VoiceIntentType = 'credit_sale' | 'repayment' | 'balance_query' | 'transaction_history';

export interface Profile {
  id: string;
  full_name: string;
  shop_name: string;
  preferred_language: SupportedLanguage;
  created_at: string;
}

export interface Customer {
  id: string;
  user_id: string;
  name: string;
  phone?: string;
  created_at: string;
  outstanding_balance?: number;
  total_transactions?: number;
  last_transaction_at?: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  customer_id: string;
  customer_name?: string;
  transaction_type: TransactionType;
  amount: number;
  description: string;
  quantity?: number;
  unit?: string;
  created_at: string;
}

export interface ExtractedIntent {
  intent: VoiceIntentType;
  customer_name: string;
  matched_customer_id?: string;
  description?: string;
  quantity?: number;
  unit?: string;
  amount?: number;
  currency: 'INR';
  language: SupportedLanguage;
  confidence: number;
  follow_up_question?: string;
  provider: 'server-ai' | 'deterministic-demo';
}

export interface ValidationIssue {
  field: 'customer_name' | 'amount' | 'description' | 'repayment_excess';
  message: string;
  type: 'error' | 'warning';
}

export interface ValidationResult {
  isValid: boolean;
  issues: ValidationIssue[];
  matchedCustomer?: Customer;
  ambiguousMatches?: Customer[];
  needsNewCustomerConfirmation?: boolean;
}

export interface DashboardSummary {
  today_sales: number;
  total_outstanding: number;
  today_transactions_count: number;
}

export interface SpokenFeedback {
  text: string;
  language: SupportedLanguage;
}
