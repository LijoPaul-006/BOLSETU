import React, { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  MessageCircle,
  Phone,
  Plus,
  Receipt,
  X,
} from 'lucide-react';
import { Customer, Transaction } from '../../types';
import { dataService } from '../../services/dataService';

interface CustomerDetailModalProps {
  customer: Customer | null;
  onClose: () => void;
  onRecordForCustomer: (customer: Customer, type: 'credit_sale' | 'repayment') => void;
}

export const CustomerDetailModal: React.FC<CustomerDetailModalProps> = ({
  customer,
  onClose,
  onRecordForCustomer,
}) => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [accurateBalance, setAccurateBalance] = useState<number>(0);

  useEffect(() => {
    if (!customer) return;

    const loadData = async () => {
      setLoading(true);
      try {
        const [txs, bal] = await Promise.all([
          dataService.getTransactions({ customerId: customer.id }),
          dataService.getCustomerBalance(customer.id),
        ]);
        setTransactions(txs);
        setAccurateBalance(bal);
      } catch (err) {
        console.warn('Failed to load customer transactions:', err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [customer]);

  if (!customer) return null;

  const handleWhatsAppReminder = () => {
    const text = encodeURIComponent(
      `Namaste ${customer.name}, this is a gentle balance reminder from Sharma General Kirana Store. Your current outstanding balance is ₹${accurateBalance}. Please pay via UPI or cash at your convenience. Thank you!`
    );
    window.open(`https://wa.me/?text=${text}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col shadow-float border border-mint overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-offwhite/50">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-forest text-mint flex items-center justify-center font-bold text-lg shadow-sm">
              {customer.name.charAt(0)}
            </div>
            <div>
              <h2 className="font-bold text-lg text-charcoal">{customer.name}</h2>
              <p className="text-xs text-charcoal-muted flex items-center gap-2 mt-0.5">
                {customer.phone || 'No phone number'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-gray-200 text-charcoal-subtle hover:text-charcoal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Balance Card & Quick Actions */}
        <div className="p-5 space-y-4">
          <div className="bg-forest-50 border border-mint rounded-2xl p-4 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold text-forest-dark uppercase tracking-wider">
                Current Outstanding Balance
              </span>
              <p className="text-2xl font-bold text-forest mt-0.5">
                ₹{accurateBalance.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] text-charcoal-subtle mt-0.5">
                Authoritative backend ledger balance
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleWhatsAppReminder}
                title="Send WhatsApp Balance Reminder"
                className="p-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
              </button>
              {customer.phone && (
                <a
                  href={`tel:${customer.phone}`}
                  title="Call Customer"
                  className="p-2.5 rounded-xl bg-forest text-white hover:bg-forest-light transition shadow-sm"
                >
                  <Phone className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>

          {/* Quick Record Buttons */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                onRecordForCustomer(customer, 'credit_sale');
                onClose();
              }}
              className="py-2.5 px-3 bg-amber-50 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold hover:bg-amber-100 transition flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Record Credit (Udhaar)</span>
            </button>
            <button
              onClick={() => {
                onRecordForCustomer(customer, 'repayment');
                onClose();
              }}
              className="py-2.5 px-3 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-xl text-xs font-bold hover:bg-emerald-100 transition flex items-center justify-center gap-1.5"
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Record Repayment</span>
            </button>
          </div>
        </div>

        {/* Customer Transaction Statement */}
        <div className="flex-1 overflow-y-auto px-5 pb-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-charcoal-muted uppercase tracking-wider flex items-center gap-1">
              <Receipt className="w-3.5 h-3.5" />
              Customer Statement ({transactions.length})
            </span>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-charcoal-muted">Loading statement...</div>
          ) : transactions.length === 0 ? (
            <div className="py-8 text-center text-xs text-charcoal-muted">
              No transactions recorded for {customer.name} yet.
            </div>
          ) : (
            <div className="divide-y divide-gray-100 bg-offwhite rounded-2xl border border-gray-200/80 overflow-hidden">
              {transactions.map((tx) => {
                const isCredit = tx.transaction_type === 'credit_sale';
                const formattedDate = new Date(tx.created_at).toLocaleDateString('en-IN', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                });

                return (
                  <div key={tx.id} className="p-3 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          isCredit ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-charcoal">{tx.description}</span>
                          <span
                            className={`text-[9px] font-semibold px-1 rounded ${
                              isCredit ? 'bg-amber-200/60 text-amber-900' : 'bg-emerald-200/60 text-emerald-900'
                            }`}
                          >
                            {isCredit ? 'Udhaar' : 'Jama'}
                          </span>
                        </div>
                        <p className="text-[10px] text-charcoal-subtle">{formattedDate}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span
                        className={`font-bold text-sm ${
                          isCredit ? 'text-charcoal' : 'text-emerald-700'
                        }`}
                      >
                        {isCredit ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                      </span>
                      {tx.quantity && (
                        <p className="text-[10px] text-charcoal-subtle">
                          {tx.quantity} {tx.unit || ''}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
