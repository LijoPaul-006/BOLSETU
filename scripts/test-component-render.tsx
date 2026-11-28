import React from 'react';
import { renderToString } from 'react-dom/server';
import App from '../src/App';
import { Header } from '../src/components/common/Header';
import { BottomNav } from '../src/components/common/BottomNav';
import { DashboardView } from '../src/components/dashboard/DashboardView';
import { CustomersView } from '../src/components/customers/CustomersView';
import { TransactionsView } from '../src/components/transactions/TransactionsView';
import { VoiceAssistantSection } from '../src/components/voice/VoiceAssistantSection';
import { INITIAL_DEMO_CUSTOMERS, INITIAL_DEMO_TRANSACTIONS } from '../src/data/demoData';

console.log('Testing React component renders...');

// 1. Header
const headerHtml = renderToString(
  <Header
    shopName="Sharma General Kirana Store"
    selectedLanguage="en-IN"
    onLanguageChange={() => {}}
    isRealSupabase={false}
    onResetDemoData={() => {}}
  />
);
console.log('✅ Header rendered successfully. Length:', headerHtml.length);

// 2. BottomNav
const navHtml = renderToString(
  <BottomNav currentTab="dashboard" onTabChange={() => {}} onOpenVoice={() => {}} />
);
console.log('✅ BottomNav rendered successfully. Length:', navHtml.length);

// 3. DashboardView
const dashHtml = renderToString(
  <DashboardView
    summary={{ today_sales: 500, total_outstanding: 2500, today_transactions_count: 4 }}
    recentTransactions={INITIAL_DEMO_TRANSACTIONS}
    customers={INITIAL_DEMO_CUSTOMERS}
    selectedLanguage="en-IN"
    onLanguageChange={() => {}}
    onRefreshData={() => {}}
    onNavigateTab={() => {}}
    onSelectCustomer={() => {}}
  />
);
console.log('✅ DashboardView rendered successfully. Length:', dashHtml.length);

// 4. CustomersView
const custHtml = renderToString(
  <CustomersView
    customers={INITIAL_DEMO_CUSTOMERS}
    searchQuery=""
    onSearchChange={() => {}}
    onSelectCustomer={() => {}}
    onOpenAddCustomer={() => {}}
  />
);
console.log('✅ CustomersView rendered successfully. Length:', custHtml.length);

// 5. TransactionsView
const txHtml = renderToString(
  <TransactionsView
    transactions={INITIAL_DEMO_TRANSACTIONS}
    customers={INITIAL_DEMO_CUSTOMERS}
    onSelectCustomer={() => {}}
  />
);
console.log('✅ TransactionsView rendered successfully. Length:', txHtml.length);

// 6. VoiceAssistantSection
const voiceHtml = renderToString(
  <VoiceAssistantSection
    customers={INITIAL_DEMO_CUSTOMERS}
    selectedLanguage="en-IN"
    onLanguageChange={() => {}}
    onTransactionComplete={() => {}}
  />
);
console.log('✅ VoiceAssistantSection rendered successfully. Length:', voiceHtml.length);

// 7. Full App
const appHtml = renderToString(<App />);
console.log('✅ Full App rendered successfully. Length:', appHtml.length);

console.log('\n🎉 ALL COMPONENT RENDERS PASSED WITH 0 RUNTIME EXCEPTIONS');
