import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronRight,
  Clock,
  CreditCard,
  Mic,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { Customer, DashboardSummary, SupportedLanguage, Transaction } from '../../types';
import { VoiceAssistantSection } from '../voice/VoiceAssistantSection';

interface DashboardViewProps {
  summary: DashboardSummary;
  recentTransactions: Transaction[];
  customers: Customer[];
  selectedLanguage: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  onRefreshData: () => void;
  onNavigateTab: (tab: 'dashboard' | 'voice' | 'customers' | 'transactions') => void;
  onSelectCustomer: (customer: Customer) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  recentTransactions,
  customers,
  selectedLanguage,
  onLanguageChange,
  onRefreshData,
  onNavigateTab,
  onSelectCustomer,
}) => {
  const [showOnboarding, setShowOnboarding] = useState(() => {
    return typeof window !== 'undefined'
      ? localStorage.getItem('bolsetu_onboarded_dismissed') !== 'true'
      : true;
  });

  return (
    <div className="space-y-6 pb-20">
      {/* First-time Kirana Onboarding Banner */}
      {showOnboarding && (
        <div className="bg-gradient-to-r from-mint/70 via-mint-light to-white rounded-2xl p-4 border border-forest/20 shadow-subtle relative">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-forest text-mint flex items-center justify-center flex-shrink-0 mt-0.5 shadow-sm">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-sm text-forest-dark">Welcome to BOLSETU</h3>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-forest text-white uppercase tracking-wider">
                    Build for Bharat
                  </span>
                </div>
                <p className="text-xs text-charcoal-muted mt-1 leading-relaxed">
                  Voice-first Indian kirana credit ledger. Just tap the microphone and speak naturally in{' '}
                  <strong className="text-charcoal">Hindi, English or Kannada</strong> to record sales, log repayments, or check customer balances with zero typing.
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                setShowOnboarding(false);
                try {
                  localStorage.setItem('bolsetu_onboarded_dismissed', 'true');
                } catch {
                  // ignore
                }
              }}
              className="text-charcoal-muted hover:text-charcoal p-1 text-xs font-semibold rounded-lg hover:bg-forest/5 flex-shrink-0 transition-colors"
              title="Dismiss onboarding banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
      {/* Metrics Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {/* Today's Sales */}
        <div className="bg-white rounded-2xl p-4 border border-mint/60 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between text-charcoal-muted">
            <span className="text-xs font-semibold">Today's Sales</span>
            <div className="w-7 h-7 rounded-lg bg-mint flex items-center justify-center text-forest">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl sm:text-2xl font-bold text-forest">
              ₹{summary.today_sales.toLocaleString('en-IN')}
            </span>
            <p className="text-[11px] text-charcoal-subtle mt-0.5">Recorded credit sales today</p>
          </div>
        </div>

        {/* Total Outstanding Customer Credit */}
        <div className="bg-white rounded-2xl p-4 border border-amber-200/60 shadow-subtle flex flex-col justify-between">
          <div className="flex items-center justify-between text-charcoal-muted">
            <span className="text-xs font-semibold">Total Udhaar (Credit)</span>
            <div className="w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center text-amber-800">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-xl sm:text-2xl font-bold text-amber-900">
              ₹{summary.total_outstanding.toLocaleString('en-IN')}
            </span>
            <p className="text-[11px] text-charcoal-subtle mt-0.5">Across all shop customers</p>
          </div>
        </div>

        {/* Today's Transactions Count */}
        <div className="col-span-2 sm:col-span-1 bg-white rounded-2xl p-4 border border-gray-100 shadow-subtle flex sm:flex-col justify-between items-center sm:items-start">
          <div className="flex items-center justify-between w-full text-charcoal-muted">
            <span className="text-xs font-semibold">Today's Entries</span>
            <div className="w-7 h-7 rounded-lg bg-gray-100 flex items-center justify-center text-charcoal">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-0 sm:mt-2 text-right sm:text-left">
            <span className="text-xl sm:text-2xl font-bold text-charcoal">
              {summary.today_transactions_count}
            </span>
            <p className="text-[11px] text-charcoal-subtle mt-0.5">Voice & ledger updates</p>
          </div>
        </div>
      </div>

      {/* Primary Voice Assistant Interface Card */}
      <section>
        <VoiceAssistantSection
          customers={customers}
          selectedLanguage={selectedLanguage}
          onLanguageChange={onLanguageChange}
          onTransactionComplete={onRefreshData}
        />
      </section>

      {/* Fast Voice Testing Shortcuts (Build for Bharat Acceptance test helper) */}
      <div className="bg-white rounded-2xl p-4 border border-gray-200/70 shadow-subtle">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-forest uppercase tracking-wider flex items-center gap-1.5">
            <Mic className="w-3.5 h-3.5" />
            Natural Speech Kirana Prompts
          </span>
          <span className="text-[11px] text-charcoal-subtle">Acceptance test examples</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="p-2.5 rounded-xl bg-offwhite border border-gray-200 text-xs">
            <span className="font-semibold text-charcoal block">English Acceptance Test:</span>
            <span className="text-forest font-medium italic block mt-0.5">
              "Raju took two kilos of rice worth 120 rupees on credit."
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-offwhite border border-gray-200 text-xs">
            <span className="font-semibold text-charcoal block">Balance Query:</span>
            <span className="text-forest font-medium italic block mt-0.5">
              "How much does Raju owe me?" / "Raju ka kitna baaki hai?"
            </span>
          </div>
          <div className="p-2.5 rounded-xl bg-offwhite border border-gray-200 text-xs">
            <span className="font-semibold text-charcoal block">Repayment:</span>
            <span className="text-forest font-medium italic block mt-0.5">
              "Raju paid me 100 rupees today."
            </span>
          </div>
        </div>
      </div>

      {/* Recent Transactions Section */}
      <section className="bg-white rounded-3xl p-5 border border-gray-100 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-bold text-base text-charcoal">Recent Voice & Ledger Activity</h2>
            <p className="text-xs text-charcoal-muted">Latest verified kirana transactions</p>
          </div>
          <button
            onClick={() => onNavigateTab('transactions')}
            className="text-xs font-semibold text-forest hover:underline flex items-center gap-1"
          >
            <span>View All</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentTransactions.length === 0 ? (
          <div className="py-8 text-center text-charcoal-muted text-xs">
            No transactions yet. Tap the microphone above to speak your first credit sale!
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {recentTransactions.slice(0, 6).map((tx) => {
              const isCredit = tx.transaction_type === 'credit_sale';
              const formattedDate = new Date(tx.created_at).toLocaleDateString('en-IN', {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${
                        isCredit
                          ? 'bg-amber-50 text-amber-800 border border-amber-200/50'
                          : 'bg-emerald-50 text-emerald-800 border border-emerald-200/50'
                      }`}
                    >
                      {isCredit ? (
                        <ArrowUpRight className="w-4 h-4" />
                      ) : (
                        <ArrowDownLeft className="w-4 h-4" />
                      )}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-charcoal">
                          {tx.customer_name || 'Customer'}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            isCredit ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                          }`}
                        >
                          {isCredit ? 'Credit' : 'Repaid'}
                        </span>
                      </div>
                      <p className="text-xs text-charcoal-muted truncate max-w-[200px] sm:max-w-xs">
                        {tx.description}
                        {tx.quantity ? ` (${tx.quantity} ${tx.unit || ''})` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right flex-shrink-0">
                    <span
                      className={`font-bold text-sm ${
                        isCredit ? 'text-charcoal' : 'text-emerald-700'
                      }`}
                    >
                      {isCredit ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                    </span>
                    <p className="text-[10px] text-charcoal-subtle">{formattedDate}</p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Customers Quick Peek */}
      <section className="bg-white rounded-3xl p-5 border border-gray-100 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-bold text-base text-charcoal">Top Credit Customers</h2>
            <p className="text-xs text-charcoal-muted">Customers with pending balance</p>
          </div>
          <button
            onClick={() => onNavigateTab('customers')}
            className="text-xs font-semibold text-forest hover:underline flex items-center gap-1"
          >
            <span>All Customers</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {customers
            .slice()
            .sort((a, b) => (b.outstanding_balance || 0) - (a.outstanding_balance || 0))
            .slice(0, 4)
            .map((c) => (
              <button
                key={c.id}
                onClick={() => onSelectCustomer(c)}
                className="text-left p-3 rounded-2xl bg-offwhite border border-gray-200/80 hover:border-forest/40 transition hover:bg-mint-light/40 group"
              >
                <div className="w-7 h-7 rounded-lg bg-mint flex items-center justify-center text-forest text-xs font-bold mb-2">
                  {c.name.charAt(0)}
                </div>
                <p className="font-bold text-xs text-charcoal truncate group-hover:text-forest">
                  {c.name}
                </p>
                <p className="text-xs font-bold text-amber-900 mt-0.5">
                  ₹{(c.outstanding_balance || 0).toLocaleString('en-IN')}
                </p>
                <span className="text-[10px] text-charcoal-subtle block">outstanding</span>
              </button>
            ))}
        </div>
      </section>
    </div>
  );
};
