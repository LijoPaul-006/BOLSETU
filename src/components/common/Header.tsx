import React from 'react';
import { Database, RotateCcw, Volume2, Globe, User, LogOut } from 'lucide-react';
import { SupportedLanguage } from '../../types';

interface HeaderProps {
  shopName: string;
  selectedLanguage: SupportedLanguage;
  onLanguageChange: (lang: SupportedLanguage) => void;
  isRealSupabase: boolean;
  onResetDemoData: () => void;
  currentUserEmail?: string | null;
  onOpenAuth?: () => void;
  onSignOut?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  shopName,
  selectedLanguage,
  onLanguageChange,
  isRealSupabase,
  onResetDemoData,
  currentUserEmail,
  onOpenAuth,
  onSignOut,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-subtle px-4 py-3">
      <div className="max-w-4xl mx-auto flex items-center justify-between">
        {/* Brand & Shop */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-forest flex items-center justify-center text-mint shadow-sm">
            <Volume2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-bold text-lg text-forest tracking-tight leading-none">BOLSETU</h1>
              <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded bg-mint text-forest-dark uppercase tracking-wider">
                बोलसेतु
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <p className="text-xs text-charcoal-muted truncate max-w-[170px] sm:max-w-none font-medium">
                {shopName}
              </p>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-mint text-forest-dark border border-forest/20 uppercase tracking-wider">
                Demo Shopkeeper
              </span>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Language Selector */}
          <div className="relative flex items-center bg-offwhite border border-gray-200 rounded-lg px-2 py-1 shadow-sm">
            <Globe className="w-3.5 h-3.5 text-forest mr-1.5 flex-shrink-0" />
            <select
              value={selectedLanguage}
              onChange={(e) => onLanguageChange(e.target.value as SupportedLanguage)}
              className="bg-transparent text-xs font-semibold text-charcoal focus:outline-none cursor-pointer"
              aria-label="Select voice language"
            >
              <option value="en-IN">English (India)</option>
              <option value="hi-IN">हिन्दी (Hindi)</option>
              <option value="kn-IN">ಕನ್ನಡ (Kannada)</option>
            </select>
          </div>

          {/* Reset Demo Data Button */}
          <button
            onClick={() => {
              if (confirm('Reset ledger to clean baseline state (Raju with ₹0 balance)?')) {
                onResetDemoData();
              }
            }}
            title="Reset Demo Kirana Ledger"
            className="p-1.5 rounded-lg border border-gray-200 bg-offwhite text-charcoal-muted hover:text-forest hover:bg-mint-light transition-colors text-xs flex items-center gap-1 font-medium"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          {/* Backend Status Badge */}
          <div
            title={isRealSupabase ? 'Connected to live Supabase PostgreSQL' : 'Operating in local persistent offline demo mode (No external API keys required)'}
            className={`flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${
              isRealSupabase
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-900 border-amber-300'
            }`}
          >
            <Database className="w-3 h-3" />
            <span>{isRealSupabase ? 'Supabase' : 'Offline / Demo'}</span>
          </div>

          {/* User Auth Action */}
          {currentUserEmail ? (
            <div className="flex items-center gap-1.5 bg-forest-50 border border-mint rounded-lg px-2 py-1 text-xs">
              <span className="max-w-[110px] truncate font-medium text-forest-dark" title={currentUserEmail}>
                {currentUserEmail}
              </span>
              {onSignOut && (
                <button
                  onClick={onSignOut}
                  title="Sign Out"
                  className="p-0.5 text-charcoal-subtle hover:text-red-600 rounded"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            onOpenAuth && (
              <button
                onClick={onOpenAuth}
                className="flex items-center gap-1 bg-forest text-white hover:bg-forest-light px-2.5 py-1 rounded-lg text-xs font-semibold shadow-sm transition"
              >
                <User className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )
          )}
        </div>
      </div>
    </header>
  );
};
