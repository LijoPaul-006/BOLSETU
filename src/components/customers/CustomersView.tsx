import React, { useState } from 'react';
import { ChevronRight, Phone, Search, UserPlus } from 'lucide-react';
import { Customer } from '../../types';

interface CustomersViewProps {
  customers: Customer[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectCustomer: (customer: Customer) => void;
  onOpenAddCustomer: () => void;
}

export const CustomersView: React.FC<CustomersViewProps> = ({
  customers,
  searchQuery,
  onSearchChange,
  onSelectCustomer,
  onOpenAddCustomer,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'due' | 'settled'>('all');

  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery));

    if (!matchesSearch) return false;

    const balance = c.outstanding_balance || 0;
    if (filterType === 'due') return balance > 0;
    if (filterType === 'settled') return balance <= 0;
    return true;
  });

  const totalDue = customers.reduce((sum, c) => sum + Math.max(0, c.outstanding_balance || 0), 0);

  return (
    <div className="space-y-4 pb-24">
      {/* Search & Add Bar */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-charcoal-subtle absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search customer by name or phone..."
            className="w-full bg-white border border-gray-200 rounded-2xl pl-9 pr-4 py-2.5 text-xs text-charcoal placeholder:text-charcoal-subtle focus:outline-none focus:ring-2 focus:ring-forest shadow-subtle"
          />
        </div>

        <button
          onClick={onOpenAddCustomer}
          className="bg-forest text-mint hover:bg-forest-light px-3 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-1 shadow-subtle"
        >
          <UserPlus className="w-4 h-4" />
          <span className="hidden sm:inline">Add Customer</span>
        </button>
      </div>

      {/* Summary strip */}
      <div className="bg-white rounded-2xl p-4 border border-mint/60 shadow-subtle flex items-center justify-between">
        <div>
          <span className="text-xs text-charcoal-muted font-medium">Total Credit Ledger</span>
          <p className="text-xl font-bold text-forest">₹{totalDue.toLocaleString('en-IN')}</p>
        </div>
        <div className="flex items-center gap-1 bg-offwhite p-1 rounded-xl border border-gray-200">
          <button
            onClick={() => setFilterType('all')}
            className={`px-2.5 py-1 text-xs rounded-lg font-medium transition ${
              filterType === 'all' ? 'bg-forest text-white' : 'text-charcoal-muted hover:text-charcoal'
            }`}
          >
            All ({customers.length})
          </button>
          <button
            onClick={() => setFilterType('due')}
            className={`px-2.5 py-1 text-xs rounded-lg font-medium transition ${
              filterType === 'due' ? 'bg-forest text-white' : 'text-charcoal-muted hover:text-charcoal'
            }`}
          >
            Pending
          </button>
          <button
            onClick={() => setFilterType('settled')}
            className={`px-2.5 py-1 text-xs rounded-lg font-medium transition ${
              filterType === 'settled' ? 'bg-forest text-white' : 'text-charcoal-muted hover:text-charcoal'
            }`}
          >
            Settled
          </button>
        </div>
      </div>

      {/* Customer List */}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-card divide-y divide-gray-100 overflow-hidden">
        {filteredCustomers.length === 0 ? (
          <div className="py-12 text-center text-charcoal-muted text-xs">
            No customers found matching "{searchQuery}".
          </div>
        ) : (
          filteredCustomers.map((customer) => {
            const balance = customer.outstanding_balance || 0;
            const hasDue = balance > 0;

            return (
              <button
                key={customer.id}
                onClick={() => onSelectCustomer(customer)}
                className="w-full text-left p-4 hover:bg-offwhite/80 transition flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-forest/10 text-forest flex items-center justify-center font-bold text-sm flex-shrink-0 group-hover:bg-forest group-hover:text-mint transition">
                    {customer.name.charAt(0)}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-charcoal group-hover:text-forest transition">
                      {customer.name}
                    </h3>
                    <p className="text-xs text-charcoal-muted flex items-center gap-1.5 mt-0.5">
                      {customer.phone ? (
                        <>
                          <Phone className="w-3 h-3 text-charcoal-subtle" />
                          <span>{customer.phone}</span>
                        </>
                      ) : (
                        <span>No phone</span>
                      )}
                      <span>•</span>
                      <span>{customer.total_transactions || 0} transactions</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <span
                      className={`font-bold text-sm block ${
                        hasDue ? 'text-amber-900' : 'text-emerald-700'
                      }`}
                    >
                      ₹{balance.toLocaleString('en-IN')}
                    </span>
                    <span className="text-[10px] text-charcoal-subtle">
                      {hasDue ? 'Due (Udhaar)' : 'Settled'}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-charcoal-subtle group-hover:text-forest transition" />
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
