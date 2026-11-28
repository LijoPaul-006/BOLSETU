import React from 'react';
import { LayoutDashboard, Mic, ReceiptText, Users } from 'lucide-react';

export type NavTab = 'dashboard' | 'voice' | 'customers' | 'transactions';

interface BottomNavProps {
  currentTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onOpenVoice: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onTabChange, onOpenVoice }) => {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-gray-100 shadow-float px-2 py-1.5 safe-area-pb">
      <div className="max-w-md mx-auto flex items-center justify-around relative">
        {/* Dashboard */}
        <button
          onClick={() => onTabChange('dashboard')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
            currentTab === 'dashboard' ? 'text-forest font-semibold' : 'text-charcoal-subtle hover:text-charcoal'
          }`}
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5" />
          <span className="text-[11px]">Home</span>
        </button>

        {/* Customers */}
        <button
          onClick={() => onTabChange('customers')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
            currentTab === 'customers' ? 'text-forest font-semibold' : 'text-charcoal-subtle hover:text-charcoal'
          }`}
        >
          <Users className="w-5 h-5 mb-0.5" />
          <span className="text-[11px]">Customers</span>
        </button>

        {/* Central Prominent Mic Button */}
        <div className="relative -top-5 flex flex-col items-center">
          <button
            onClick={onOpenVoice}
            className="w-14 h-14 rounded-full bg-forest text-mint shadow-float flex items-center justify-center border-4 border-white hover:bg-forest-light active:scale-95 transition-all shadow-mic group"
            aria-label="Tap to speak"
          >
            <Mic className="w-7 h-7 text-white transition-transform group-hover:scale-110" />
          </button>
          <span className="text-[10px] font-bold text-forest tracking-tight mt-0.5">Bol (Speak)</span>
        </div>

        {/* Transactions */}
        <button
          onClick={() => onTabChange('transactions')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
            currentTab === 'transactions' ? 'text-forest font-semibold' : 'text-charcoal-subtle hover:text-charcoal'
          }`}
        >
          <ReceiptText className="w-5 h-5 mb-0.5" />
          <span className="text-[11px]">History</span>
        </button>

        {/* Voice Tab Direct Link */}
        <button
          onClick={() => onTabChange('voice')}
          className={`flex flex-col items-center justify-center py-1 px-3 rounded-xl transition-all ${
            currentTab === 'voice' ? 'text-forest font-semibold' : 'text-charcoal-subtle hover:text-charcoal'
          }`}
        >
          <Mic className="w-5 h-5 mb-0.5" />
          <span className="text-[11px]">Assistant</span>
        </button>
      </div>
    </nav>
  );
};
