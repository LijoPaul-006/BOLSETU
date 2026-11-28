import React, { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { dataService } from '../../services/dataService';
import { Customer } from '../../types';

interface NewCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCustomerAdded: (customer: Customer) => void;
}

export const NewCustomerModal: React.FC<NewCustomerModalProps> = ({
  isOpen,
  onClose,
  onCustomerAdded,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter customer name');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const created = await dataService.createCustomer(name.trim(), phone.trim() || undefined);
      onCustomerAdded(created);
      setName('');
      setPhone('');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to add customer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-float border border-mint">
        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-forest text-mint flex items-center justify-center">
              <UserPlus className="w-4 h-4" />
            </div>
            <h2 className="font-bold text-base text-charcoal">Add New Customer</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-charcoal-subtle hover:text-charcoal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && <p className="text-xs text-red-600 bg-red-50 p-2 rounded-lg">{error}</p>}

          <div>
            <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
              Customer Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Raju, Sunita Verma"
              className="w-full text-sm bg-offwhite border border-gray-300 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-forest focus:outline-none text-charcoal mt-1 font-medium"
            />
          </div>

          <div>
            <label className="text-[11px] font-semibold text-charcoal-muted uppercase">
              Phone Number (Optional)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full text-sm bg-offwhite border border-gray-300 rounded-xl px-3 py-2.5 focus:ring-2 focus:ring-forest focus:outline-none text-charcoal mt-1"
            />
          </div>

          <div className="pt-2 flex items-center gap-2">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 bg-forest text-white py-2.5 rounded-xl font-bold text-xs hover:bg-forest-light active:scale-98 transition"
            >
              {loading ? 'Adding...' : 'Save Customer'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-gray-300 rounded-xl text-xs font-semibold text-charcoal-muted hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
