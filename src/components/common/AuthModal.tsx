import React, { useState } from 'react';
import { Lock, Mail, Store, User, X, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../services/supabaseClient';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onAuthSuccess }) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [shopName, setShopName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured yet. Please check your .env settings.');
      return;
    }

    if (!email.trim() || !password.trim()) {
      setError('Please provide both email and password.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password: password.trim(),
          options: {
            data: {
              full_name: fullName.trim() || 'Kirana Shopkeeper',
              shop_name: shopName.trim() || 'My Kirana Store',
            },
          },
        });

        if (signUpError) throw signUpError;

        if (data.user) {
          // Create profile record
          await supabase.from('profiles').upsert({
            id: data.user.id,
            full_name: fullName.trim() || 'Kirana Shopkeeper',
            shop_name: shopName.trim() || 'My Kirana Store',
            preferred_language: 'en-IN',
          });
        }

        setSuccessMsg('Account created successfully! Logging you in...');
        setTimeout(() => {
          onAuthSuccess();
          onClose();
        }, 800);
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: password.trim(),
        });

        if (signInError) throw signInError;

        if (data.user) {
          setSuccessMsg('Signed in successfully!');
          setTimeout(() => {
            onAuthSuccess();
            onClose();
          }, 600);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: anonError } = await supabase.auth.signInAnonymously({
        options: {
          data: {
            full_name: 'Guest Kirana Merchant',
            shop_name: 'Sharma General Kirana Store',
          },
        },
      });
      if (anonError) throw anonError;
      if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: 'Guest Kirana Merchant',
          shop_name: 'Sharma General Kirana Store',
          preferred_language: 'en-IN',
        });
      }
      onAuthSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Guest sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-float border border-mint">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div>
            <h2 className="font-bold text-base text-charcoal">
              {mode === 'signin' ? 'Sign In to BOLSETU' : 'Create Merchant Account'}
            </h2>
            <p className="text-xs text-charcoal-muted">
              {mode === 'signin'
                ? 'Manage your cloud kirana credit ledger'
                : 'Connect your business to Supabase Cloud'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-100 text-charcoal-subtle hover:text-charcoal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-3 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-1.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="mt-3 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-3 space-y-3">
          {mode === 'signup' && (
            <>
              <div>
                <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
                  Your Name
                </label>
                <div className="relative mt-1">
                  <User className="w-4 h-4 text-charcoal-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ramesh Sharma"
                    className="w-full text-xs bg-offwhite border border-gray-300 rounded-xl pl-9 pr-3 py-2 text-charcoal focus:outline-none focus:ring-2 focus:ring-forest font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
                  Shop Name
                </label>
                <div className="relative mt-1">
                  <Store className="w-4 h-4 text-charcoal-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g. Sharma General Kirana Store"
                    className="w-full text-xs bg-offwhite border border-gray-300 rounded-xl pl-9 pr-3 py-2 text-charcoal focus:outline-none focus:ring-2 focus:ring-forest font-medium"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
              Email Address
            </label>
            <div className="relative mt-1">
              <Mail className="w-4 h-4 text-charcoal-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="merchant@example.com"
                className="w-full text-xs bg-offwhite border border-gray-300 rounded-xl pl-9 pr-3 py-2 text-charcoal focus:outline-none focus:ring-2 focus:ring-forest font-medium"
              />
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
              Password
            </label>
            <div className="relative mt-1">
              <Lock className="w-4 h-4 text-charcoal-subtle absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full text-xs bg-offwhite border border-gray-300 rounded-xl pl-9 pr-3 py-2 text-charcoal focus:outline-none focus:ring-2 focus:ring-forest"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-forest text-white rounded-xl text-xs font-bold hover:bg-forest-light active:scale-98 transition disabled:opacity-50 mt-2 shadow-sm"
          >
            {loading ? 'Processing...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        <div className="mt-3 pt-3 border-t border-gray-100 flex flex-col gap-2 text-center">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'signin' ? 'signup' : 'signin');
              setError(null);
            }}
            className="text-xs text-forest hover:underline font-semibold"
          >
            {mode === 'signin'
              ? "Don't have an account? Sign Up"
              : 'Already have an account? Sign In'}
          </button>

          <button
            type="button"
            onClick={handleGuestLogin}
            disabled={loading}
            className="text-[11px] text-charcoal-muted hover:text-charcoal bg-offwhite py-1.5 px-3 rounded-lg border border-gray-200 font-medium"
          >
            Continue as Guest Kirana (Instant Session)
          </button>
        </div>
      </div>
    </div>
  );
};
