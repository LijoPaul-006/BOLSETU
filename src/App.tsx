import { useEffect, useState } from 'react';
import { Header } from './components/common/Header';
import { BottomNav, NavTab } from './components/common/BottomNav';
import { DashboardView } from './components/dashboard/DashboardView';
import { CustomersView } from './components/customers/CustomersView';
import { TransactionsView } from './components/transactions/TransactionsView';
import { VoiceAssistantSection } from './components/voice/VoiceAssistantSection';
import { CustomerDetailModal } from './components/customers/CustomerDetailModal';
import { NewCustomerModal } from './components/common/NewCustomerModal';
import { AuthModal } from './components/common/AuthModal';
import { dataService } from './services/dataService';
import { supabase, isSupabaseConfigured } from './services/supabaseClient';
import { Customer, DashboardSummary, Profile, SupportedLanguage, Transaction } from './types';
import { DEMO_PROFILE } from './data/demoData';

export function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('dashboard');
  const [profile, setProfile] = useState<Profile>(DEMO_PROFILE);
  const [summary, setSummary] = useState<DashboardSummary>({
    today_sales: 0,
    total_outstanding: 0,
    today_transactions_count: 0,
  });
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedLanguage, setSelectedLanguage] = useState<SupportedLanguage>('en-IN');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [selectedCustomerForDetail, setSelectedCustomerForDetail] = useState<Customer | null>(null);
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false);
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [currentUserEmail, setCurrentUserEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isRealSupabase = dataService.isUsingRealSupabase();

  const loadData = async () => {
    try {
      if (isSupabaseConfigured && supabase) {
        const { data: { user } } = await supabase.auth.getUser();
        setCurrentUserEmail(user?.email || (user?.is_anonymous ? 'Guest Kirana' : null));
      }

      const [prof, sum, custs, txs] = await Promise.all([
        dataService.getProfile(),
        dataService.getDashboardSummary(),
        dataService.getCustomers(),
        dataService.getTransactions(),
      ]);

      setProfile(prof);
      setSummary(sum);
      setCustomers(custs);
      setTransactions(txs);
      if (prof.preferred_language) {
        setSelectedLanguage(prof.preferred_language);
      }
    } catch (err) {
      console.warn('Error loading initial ledger data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    if (isSupabaseConfigured && supabase) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
        if (event === 'SIGNED_OUT' || !session) {
          dataService.clearAuthCache();
        }
        setCurrentUserEmail(session?.user?.email || (session?.user?.is_anonymous ? 'Guest Kirana' : null));
        loadData();
      });
      return () => {
        subscription.unsubscribe();
      };
    }
  }, []);

  const handleSignOut = async () => {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
      dataService.clearAuthCache();
      setCurrentUserEmail(null);
      await loadData();
    }
  };

  const handleResetDemoData = async () => {
    await dataService.resetDemoData();
    await loadData();
  };

  const handleCustomerAdded = async (newCust: Customer) => {
    await loadData();
    setSelectedCustomerForDetail(newCust);
  };

  const handleRecordForCustomer = (_customer: Customer, _type: 'credit_sale' | 'repayment') => {
    setIsVoiceModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-offwhite text-charcoal flex flex-col antialiased selection:bg-mint selection:text-forest">
      {/* Top Header */}
      <Header
        shopName={profile.shop_name}
        selectedLanguage={selectedLanguage}
        onLanguageChange={setSelectedLanguage}
        isRealSupabase={isRealSupabase}
        currentUserEmail={currentUserEmail}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onSignOut={handleSignOut}
        onResetDemoData={handleResetDemoData}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 py-4 sm:py-6">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-3">
            <div className="w-12 h-12 rounded-full border-4 border-forest border-t-transparent animate-spin" />
            <p className="text-xs font-semibold text-charcoal-muted">Loading Kirana Ledger...</p>
          </div>
        ) : (
          <>
            {/* Dashboard Tab */}
            {currentTab === 'dashboard' && (
              <DashboardView
                summary={summary}
                recentTransactions={transactions}
                customers={customers}
                selectedLanguage={selectedLanguage}
                onLanguageChange={setSelectedLanguage}
                onRefreshData={loadData}
                onNavigateTab={(tab) => setCurrentTab(tab)}
                onSelectCustomer={(c) => setSelectedCustomerForDetail(c)}
              />
            )}

            {/* Dedicated Voice Assistant Tab */}
            {currentTab === 'voice' && (
              <div className="space-y-4 pb-20">
                <div className="text-center py-2">
                  <h2 className="text-xl font-bold text-forest">BOLSETU Voice Ledger</h2>
                  <p className="text-xs text-charcoal-muted">
                    "Your business. Your language. Just speak."
                  </p>
                </div>
                <VoiceAssistantSection
                  customers={customers}
                  selectedLanguage={selectedLanguage}
                  onLanguageChange={setSelectedLanguage}
                  onTransactionComplete={loadData}
                  isStandalone={true}
                />
              </div>
            )}

            {/* Customers Tab */}
            {currentTab === 'customers' && (
              <CustomersView
                customers={customers}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onSelectCustomer={(c) => setSelectedCustomerForDetail(c)}
                onOpenAddCustomer={() => setIsAddCustomerOpen(true)}
              />
            )}

            {/* Transactions Tab */}
            {currentTab === 'transactions' && (
              <TransactionsView
                transactions={transactions}
                customers={customers}
                onSelectCustomer={(c) => setSelectedCustomerForDetail(c)}
              />
            )}
          </>
        )}
      </main>

      {/* Floating Voice Modal (when central mic in bottom bar is tapped) */}
      {isVoiceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg">
            <VoiceAssistantSection
              customers={customers}
              selectedLanguage={selectedLanguage}
              onLanguageChange={setSelectedLanguage}
              onTransactionComplete={() => {
                loadData();
              }}
              onClose={() => setIsVoiceModalOpen(false)}
              isStandalone={true}
            />
          </div>
        </div>
      )}

      {/* Customer Detail Drawer / Modal */}
      <CustomerDetailModal
        customer={selectedCustomerForDetail}
        onClose={() => setSelectedCustomerForDetail(null)}
        onRecordForCustomer={handleRecordForCustomer}
      />

      {/* Add Customer Modal */}
      <NewCustomerModal
        isOpen={isAddCustomerOpen}
        onClose={() => setIsAddCustomerOpen(false)}
        onCustomerAdded={handleCustomerAdded}
      />

      {/* Auth Modal for Supabase Sign In / Sign Up */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={loadData}
      />

      {/* Mobile-first Bottom Navigation Bar */}
      <BottomNav
        currentTab={currentTab}
        onTabChange={(tab) => setCurrentTab(tab)}
        onOpenVoice={() => setIsVoiceModalOpen(true)}
      />
    </div>
  );
}

export default App;
