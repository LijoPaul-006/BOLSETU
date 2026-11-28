import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Filter,
  Search,
} from 'lucide-react';
import { Customer, Transaction } from '../../types';

interface TransactionsViewProps {
  transactions: Transaction[];
  customers: Customer[];
  onSelectCustomer: (customer: Customer) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  customers,
  onSelectCustomer,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'credit_sale' | 'repayment'>('all');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = transactions.filter((t) => {
    if (filterType !== 'all' && t.transaction_type !== filterType) return false;
    if (selectedCustomerId !== 'all' && t.customer_id !== selectedCustomerId) return false;

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchCustomer = (t.customer_name || '').toLowerCase().includes(q);
      const matchDesc = t.description.toLowerCase().includes(q);
      return matchCustomer || matchDesc;
    }
    return true;
  });

  const totalCredit = filtered
    .filter((t) => t.transaction_type === 'credit_sale')
    .reduce((s, t) => s + t.amount, 0);

  const totalRepay = filtered
    .filter((t) => t.transaction_type === 'repayment')
    .reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-4 pb-24">
      {/* Search & Filters */}
      <div className="bg-white rounded-2xl p-4 border border-gray-200/80 shadow-subtle space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-charcoal-subtle absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by customer name, item or description..."
            className="w-full bg-offwhite border border-gray-200 rounded-xl pl-9 pr-4 py-2 text-xs text-charcoal focus:ring-2 focus:ring-forest focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Transaction Type Filter */}
          <div className="flex items-center gap-1 bg-offwhite p-1 rounded-xl border border-gray-200 text-xs">
            <button
              onClick={() => setFilterType('all')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                filterType === 'all' ? 'bg-forest text-white' : 'text-charcoal-muted hover:text-charcoal'
              }`}
            >
              All ({transactions.length})
            </button>
            <button
              onClick={() => setFilterType('credit_sale')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                filterType === 'credit_sale'
                  ? 'bg-amber-600 text-white'
                  : 'text-charcoal-muted hover:text-charcoal'
              }`}
            >
              Credit (Udhaar)
            </button>
            <button
              onClick={() => setFilterType('repayment')}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                filterType === 'repayment'
                  ? 'bg-emerald-700 text-white'
                  : 'text-charcoal-muted hover:text-charcoal'
              }`}
            >
              Repayments (Jama)
            </button>
          </div>

          {/* Customer Dropdown Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-charcoal-subtle" />
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              className="bg-offwhite border border-gray-200 rounded-lg px-2 py-1 text-xs text-charcoal font-medium focus:outline-none"
            >
              <option value="all">All Customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Summary Totals */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-amber-50/70 border border-amber-200/60 rounded-2xl p-3 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-amber-900 block">Total Credit Sales</span>
            <span className="text-lg font-bold text-amber-950">
              ₹{totalCredit.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-900 flex items-center justify-center">
            <ArrowUpRight className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-200/60 rounded-2xl p-3 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-emerald-900 block">Total Repayments</span>
            <span className="text-lg font-bold text-emerald-950">
              ₹{totalRepay.toLocaleString('en-IN')}
            </span>
          </div>
          <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-900 flex items-center justify-center">
            <ArrowDownLeft className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Transactions List */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-card divide-y divide-gray-100 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-charcoal-muted text-xs">
            No transactions match your current filters.
          </div>
        ) : (
          filtered.map((tx) => {
            const isCredit = tx.transaction_type === 'credit_sale';
            const dateObj = new Date(tx.created_at);
            const dateFormatted = dateObj.toLocaleDateString('en-IN', {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            });
            const timeFormatted = dateObj.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <div
                key={tx.id}
                className="p-4 hover:bg-offwhite/60 transition flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0 ${
                      isCredit
                        ? 'bg-amber-50 text-amber-900 border border-amber-200/50'
                        : 'bg-emerald-50 text-emerald-900 border border-emerald-200/50'
                    }`}
                  >
                    {isCredit ? (
                      <ArrowUpRight className="w-5 h-5" />
                    ) : (
                      <ArrowDownLeft className="w-5 h-5" />
                    )}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          const c = customers.find((cust) => cust.id === tx.customer_id);
                          if (c) onSelectCustomer(c);
                        }}
                        className="font-bold text-sm text-charcoal hover:text-forest text-left hover:underline"
                      >
                        {tx.customer_name || 'Customer'}
                      </button>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                          isCredit ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'
                        }`}
                      >
                        {isCredit ? 'Credit Sale' : 'Repayment'}
                      </span>
                    </div>

                    <p className="text-xs text-charcoal-muted mt-0.5 font-medium">
                      {tx.description}
                      {tx.quantity ? ` • ${tx.quantity} ${tx.unit || ''}` : ''}
                    </p>

                    <div className="flex items-center gap-2 text-[10px] text-charcoal-subtle mt-0.5">
                      <span>{dateFormatted}</span>
                      <span>•</span>
                      <span>{timeFormatted}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right flex-shrink-0">
                  <span
                    className={`font-bold text-base block ${
                      isCredit ? 'text-charcoal' : 'text-emerald-700'
                    }`}
                  >
                    {isCredit ? '+' : '-'}₹{tx.amount.toLocaleString('en-IN')}
                  </span>
                  <span className="text-[10px] text-charcoal-subtle font-mono">INR</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
