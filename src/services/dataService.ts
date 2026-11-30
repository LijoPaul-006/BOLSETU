import { Customer, DashboardSummary, Profile, Transaction, TransactionType } from '../types';
import { DEMO_PROFILE, DEMO_USER_ID, INITIAL_DEMO_CUSTOMERS, INITIAL_DEMO_TRANSACTIONS } from '../data/demoData';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const STORAGE_KEYS = {
  PROFILE: 'bolsetu_profile_v1',
  CUSTOMERS: 'bolsetu_customers_v1',
  TRANSACTIONS: 'bolsetu_transactions_v1',
  LAST_SUBMISSION_HASH: 'bolsetu_last_sub_hash',
};

class DataService {
  private inMemoryProfile: Profile = DEMO_PROFILE;
  private inMemoryCustomers: Customer[] = [];
  private inMemoryTransactions: Transaction[] = [];
  private lastSubmissionHash: string | null = null;
  private cachedUserId: string | null = null;
  private authPromise: Promise<string> | null = null;
  private seedPromise: Promise<void> | null = null;

  constructor() {
    this.initLocalStore();
  }

  private initLocalStore() {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
        const storedProfile = window.localStorage.getItem(STORAGE_KEYS.PROFILE);
        const storedCustomers = window.localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
        const storedTransactions = window.localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);

        if (storedProfile && storedCustomers && storedTransactions) {
          this.inMemoryProfile = JSON.parse(storedProfile);
          this.inMemoryCustomers = JSON.parse(storedCustomers);
          this.inMemoryTransactions = JSON.parse(storedTransactions);
          return;
        }
      }
      this.inMemoryProfile = DEMO_PROFILE;
      this.inMemoryCustomers = [...INITIAL_DEMO_CUSTOMERS];
      this.inMemoryTransactions = [...INITIAL_DEMO_TRANSACTIONS];
    } catch {
      this.inMemoryProfile = DEMO_PROFILE;
      this.inMemoryCustomers = [...INITIAL_DEMO_CUSTOMERS];
      this.inMemoryTransactions = [...INITIAL_DEMO_TRANSACTIONS];
    }
  }

  private saveLocalStore() {
    try {
      if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
        window.localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(this.inMemoryProfile));
        window.localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(this.inMemoryCustomers));
        window.localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(this.inMemoryTransactions));
      }
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }

  public isUsingRealSupabase(): boolean {
    return isSupabaseConfigured && supabase !== null;
  }

  public clearAuthCache(): void {
    this.cachedUserId = null;
  }

  public async ensureAuthenticatedUser(): Promise<string> {
    if (this.cachedUserId) return this.cachedUserId;
    if (this.authPromise) return this.authPromise;

    this.authPromise = (async () => {
      try {
        if (this.isUsingRealSupabase() && supabase) {
          let { data: { user } } = await supabase.auth.getUser();
          if (!user) {
            const { data: sessionData } = await supabase.auth.getSession();
            if (sessionData?.session?.user) {
              user = sessionData.session.user;
            } else {
              const { data: anonData } = await supabase.auth.signInAnonymously({
                options: {
                  data: {
                    full_name: 'Ramesh Sharma',
                    shop_name: 'Sharma General Kirana Store',
                  },
                },
              });
              if (anonData?.user) {
                user = anonData.user;
              }
            }
          }

          if (user) {
            this.cachedUserId = user.id;
            await supabase
              .from('profiles')
              .upsert({
                id: user.id,
                full_name: 'Ramesh Sharma',
                shop_name: 'Sharma General Kirana Store',
                preferred_language: 'en-IN',
              }, { onConflict: 'id' });

            return user.id;
          }
        }
        return DEMO_USER_ID;
      } finally {
        this.authPromise = null;
      }
    })();

    return this.authPromise;
  }

  private async seedSupabaseDemoData(userId: string): Promise<void> {
    if (!this.isUsingRealSupabase() || !supabase) return;
    if (this.seedPromise) return this.seedPromise;

    this.seedPromise = (async () => {
      try {
        // Guard against duplicate seed: check if user already has any customer records
        const { data: existing } = await supabase
          .from('customers')
          .select('id')
          .eq('user_id', userId)
          .limit(1);

        if (existing && existing.length > 0) {
          return;
        }

        // Fetch existing names to prevent any duplicate customer creation
        const { data: existingAll } = await supabase
          .from('customers')
          .select('name')
          .eq('user_id', userId);
        const existingNames = new Set((existingAll || []).map((c: any) => c.name.toLowerCase()));

        // Create initial customers
        for (const cust of INITIAL_DEMO_CUSTOMERS) {
          if (!existingNames.has(cust.name.toLowerCase())) {
            await supabase
              .from('customers')
              .insert({
                user_id: userId,
                name: cust.name,
                phone: cust.phone || null,
              });
            existingNames.add(cust.name.toLowerCase());
          }
        }
      } catch (e) {
        console.warn('Supabase demo data seed notice:', e);
      } finally {
        this.seedPromise = null;
      }
    })();

    return this.seedPromise;
  }

  public async resetDemoData(): Promise<void> {
    if (this.isUsingRealSupabase() && supabase) {
      const userId = await this.ensureAuthenticatedUser();
      if (userId && userId !== DEMO_USER_ID) {
        await supabase.from('transactions').delete().eq('user_id', userId);
        await supabase.from('customers').delete().eq('user_id', userId);
        await this.seedSupabaseDemoData(userId);
        return;
      }
    }

    this.inMemoryProfile = { ...DEMO_PROFILE };
    this.inMemoryCustomers = JSON.parse(JSON.stringify(INITIAL_DEMO_CUSTOMERS));
    this.inMemoryTransactions = JSON.parse(JSON.stringify(INITIAL_DEMO_TRANSACTIONS));
    this.saveLocalStore();
  }

  public async getProfile(): Promise<Profile> {
    if (this.isUsingRealSupabase() && supabase) {
      const userId = await this.ensureAuthenticatedUser();
      if (userId && userId !== DEMO_USER_ID) {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();
        if (!error && data) return data as Profile;
      }
    }
    return this.inMemoryProfile;
  }

  public async getCustomers(query?: string): Promise<Customer[]> {
    if (this.isUsingRealSupabase() && supabase) {
      const userId = await this.ensureAuthenticatedUser();
      if (userId && userId !== DEMO_USER_ID) {
        let req = supabase.from('customer_balances').select('*');
        if (query && query.trim()) {
          req = req.ilike('name', `%${query.trim()}%`);
        }
        const { data, error } = await req.order('name');
        if (!error && data) {
          if (data.length === 0 && !query) {
            await this.seedSupabaseDemoData(userId);
            const { data: seeded } = await supabase.from('customer_balances').select('*').order('name');
            if (seeded) {
              return seeded.map((d: any) => ({
                id: d.customer_id,
                user_id: d.user_id,
                name: d.name,
                phone: d.phone,
                created_at: d.created_at,
                outstanding_balance: Number(d.outstanding_balance || 0),
                total_transactions: Number(d.total_transactions || 0),
                last_transaction_at: d.last_transaction_at,
              }));
            }
          }
          return data.map((d: any) => ({
            id: d.customer_id,
            user_id: d.user_id,
            name: d.name,
            phone: d.phone,
            created_at: d.created_at,
            outstanding_balance: Number(d.outstanding_balance || 0),
            total_transactions: Number(d.total_transactions || 0),
            last_transaction_at: d.last_transaction_at,
          }));
        }
      }
    }

    let list = [...this.inMemoryCustomers];
    if (query && query.trim()) {
      const q = query.trim().toLowerCase();
      list = list.filter((c) => c.name.toLowerCase().includes(q) || (c.phone && c.phone.includes(q)));
    }

    return list.map((c) => {
      const customerTxs = this.inMemoryTransactions.filter((t) => t.customer_id === c.id);
      const balance = customerTxs.reduce((sum, t) => {
        return t.transaction_type === 'credit_sale' ? sum + t.amount : sum - t.amount;
      }, 0);
      const lastTx = customerTxs.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0];

      return {
        ...c,
        outstanding_balance: balance,
        total_transactions: customerTxs.length,
        last_transaction_at: lastTx?.created_at,
      };
    });
  }

  public async getCustomerById(id: string): Promise<Customer | null> {
    const customers = await this.getCustomers();
    return customers.find((c) => c.id === id) || null;
  }

  public async findCustomersByName(name: string): Promise<Customer[]> {
    const trimmed = name.trim().toLowerCase();
    const customers = await this.getCustomers();
    return customers.filter((c) => {
      const cName = c.name.toLowerCase();
      return cName === trimmed || cName.startsWith(trimmed) || cName.includes(trimmed);
    });
  }

  public async createCustomer(name: string, phone?: string): Promise<Customer> {
    const trimmedName = name.trim();
    if (!trimmedName) throw new Error('Customer name is required');

    if (this.isUsingRealSupabase() && supabase) {
      const userId = await this.ensureAuthenticatedUser();
      if (userId && userId !== DEMO_USER_ID) {
        const { data, error } = await supabase
          .from('customers')
          .insert({ user_id: userId, name: trimmedName, phone: phone?.trim() || null })
          .select()
          .single();
        if (error) throw new Error(error.message);
        return {
          id: data.id,
          user_id: data.user_id,
          name: data.name,
          phone: data.phone,
          created_at: data.created_at,
          outstanding_balance: 0,
          total_transactions: 0,
        };
      }
    }

    const newCustomer: Customer = {
      id: `cust-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      user_id: DEMO_USER_ID,
      name: trimmedName,
      phone: phone?.trim() || undefined,
      created_at: new Date().toISOString(),
      outstanding_balance: 0,
      total_transactions: 0,
    };

    this.inMemoryCustomers.push(newCustomer);
    this.saveLocalStore();
    return newCustomer;
  }

  public async getCustomerBalance(customerId: string): Promise<number> {
    if (this.isUsingRealSupabase() && supabase) {
      const userId = await this.ensureAuthenticatedUser();
      if (userId && userId !== DEMO_USER_ID) {
        const { data, error } = await supabase.rpc('get_customer_balance', {
          p_customer_id: customerId,
          p_user_id: userId,
        });
        if (!error && data !== null) return Number(data);
      }
    }

    const txs = this.inMemoryTransactions.filter((t) => t.customer_id === customerId);
    return txs.reduce((sum, t) => {
      return t.transaction_type === 'credit_sale' ? sum + t.amount : sum - t.amount;
    }, 0);
  }

  public async getTransactions(filter?: { customerId?: string; type?: TransactionType }): Promise<Transaction[]> {
    if (this.isUsingRealSupabase() && supabase) {
      const userId = await this.ensureAuthenticatedUser();
      if (userId && userId !== DEMO_USER_ID) {
        let req = supabase
          .from('transactions')
          .select(`
            id, user_id, customer_id, transaction_type, amount, description, quantity, unit, created_at,
            customers ( name )
          `)
          .order('created_at', { ascending: false });

        if (filter?.customerId) req = req.eq('customer_id', filter.customerId);
        if (filter?.type) req = req.eq('transaction_type', filter.type);

        const { data, error } = await req;
        if (!error && data) {
          return data.map((d: any) => ({
            id: d.id,
            user_id: d.user_id,
            customer_id: d.customer_id,
            customer_name: d.customers?.name || 'Customer',
            transaction_type: d.transaction_type,
            amount: Number(d.amount),
            description: d.description,
            quantity: d.quantity ? Number(d.quantity) : undefined,
            unit: d.unit || undefined,
            created_at: d.created_at,
          }));
        }
      }
    }

    let list = [...this.inMemoryTransactions];
    if (filter?.customerId) list = list.filter((t) => t.customer_id === filter.customerId);
    if (filter?.type) list = list.filter((t) => t.transaction_type === filter.type);

    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  public async recordTransaction(params: {
    customerId: string;
    type: TransactionType;
    amount: number;
    description: string;
    quantity?: number;
    unit?: string;
  }): Promise<{ transaction: Transaction; newBalance: number }> {
    const { customerId, type, amount, description, quantity, unit } = params;

    if (!customerId) throw new Error('Customer ID is required');
    if (!amount || amount <= 0 || isNaN(amount)) throw new Error('Transaction amount must be positive');
    if (!description || !description.trim()) throw new Error('Description is required');

    // Deduplication check: prevent identical submission within 4 seconds
    const submissionHash = `${customerId}_${type}_${amount}_${description}_${Math.floor(Date.now() / 4000)}`;
    const lastHash = typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(STORAGE_KEYS.LAST_SUBMISSION_HASH)
      : this.lastSubmissionHash;
    if (lastHash === submissionHash) {
      throw new Error('Duplicate submission prevented. This transaction was just recorded.');
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(STORAGE_KEYS.LAST_SUBMISSION_HASH, submissionHash);
    } else {
      this.lastSubmissionHash = submissionHash;
    }

    const customer = await this.getCustomerById(customerId);
    if (!customer) throw new Error(`Customer with ID ${customerId} not found.`);

    // Scenario E: Prevent repayment exceeding outstanding balance
    const currentBalance = await this.getCustomerBalance(customerId);
    if (type === 'repayment' && amount > currentBalance) {
      throw new Error(
        `Repayment of ₹${amount} exceeds customer's outstanding balance of ₹${currentBalance}. Repayments cannot exceed balance.`
      );
    }

    if (this.isUsingRealSupabase() && supabase) {
      const userId = await this.ensureAuthenticatedUser();
      if (userId && userId !== DEMO_USER_ID) {
        const { data, error } = await supabase
          .from('transactions')
          .insert({
            user_id: userId,
            customer_id: customerId,
            transaction_type: type,
            amount,
            description: description.trim(),
            quantity: quantity || null,
            unit: unit?.trim() || null,
          })
          .select()
          .single();

        if (error) throw new Error(error.message);

        const newBalance = await this.getCustomerBalance(customerId);
        return {
          transaction: {
            id: data.id,
            user_id: data.user_id,
            customer_id: data.customer_id,
            customer_name: customer.name,
            transaction_type: data.transaction_type,
            amount: Number(data.amount),
            description: data.description,
            quantity: data.quantity ? Number(data.quantity) : undefined,
            unit: data.unit || undefined,
            created_at: data.created_at,
          },
          newBalance,
        };
      }
    }

    // Local store execution
    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      user_id: DEMO_USER_ID,
      customer_id: customerId,
      customer_name: customer.name,
      transaction_type: type,
      amount,
      description: description.trim(),
      quantity: quantity || undefined,
      unit: unit?.trim() || undefined,
      created_at: new Date().toISOString(),
    };

    this.inMemoryTransactions.unshift(newTx);
    this.saveLocalStore();

    const newBalance = await this.getCustomerBalance(customerId);
    return { transaction: newTx, newBalance };
  }

  public async getDashboardSummary(): Promise<DashboardSummary> {
    if (this.isUsingRealSupabase() && supabase) {
      const userId = await this.ensureAuthenticatedUser();
      if (userId && userId !== DEMO_USER_ID) {
        const { data, error } = await supabase.rpc('get_dashboard_summary', {
          p_user_id: userId,
        });
        if (!error && data) {
          return {
            today_sales: Number(data.today_sales || 0),
            total_outstanding: Number(data.total_outstanding || 0),
            today_transactions_count: Number(data.today_transactions_count || 0),
          };
        }
      }
    }

    const todayDateString = new Date().toISOString().slice(0, 10);
    const todayTxs = this.inMemoryTransactions.filter((t) => t.created_at.slice(0, 10) === todayDateString);

    const today_sales = todayTxs
      .filter((t) => t.transaction_type === 'credit_sale')
      .reduce((sum, t) => sum + t.amount, 0);

    const total_outstanding = this.inMemoryTransactions.reduce((sum, t) => {
      return t.transaction_type === 'credit_sale' ? sum + t.amount : sum - t.amount;
    }, 0);

    return {
      today_sales,
      total_outstanding: Math.max(0, total_outstanding),
      today_transactions_count: todayTxs.length,
    };
  }
}

export const dataService = new DataService();
