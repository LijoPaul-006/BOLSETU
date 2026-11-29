-- ========================================================
-- BOLSETU DATABASE SCHEMA & SECURITY POLICIES
-- Target: Supabase PostgreSQL (Production)
-- ========================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    shop_name TEXT NOT NULL,
    preferred_language TEXT NOT NULL DEFAULT 'en-IN' CHECK (preferred_language IN ('en-IN', 'hi-IN', 'kn-IN')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- 2. CUSTOMERS TABLE
CREATE TABLE IF NOT EXISTS public.customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_customers_user_id ON public.customers(user_id);
CREATE INDEX IF NOT EXISTS idx_customers_name ON public.customers(user_id, lower(name));

-- 3. TRANSACTIONS TABLE
CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE RESTRICT,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('credit_sale', 'repayment')),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    description TEXT NOT NULL,
    quantity NUMERIC(10, 2),
    unit TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_customer_id ON public.transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON public.transactions(created_at DESC);

-- 4. ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Profiles RLS
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Customers RLS
DROP POLICY IF EXISTS "Users can view own customers" ON public.customers;
CREATE POLICY "Users can view own customers"
    ON public.customers FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own customers" ON public.customers;
CREATE POLICY "Users can create own customers"
    ON public.customers FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own customers" ON public.customers;
CREATE POLICY "Users can update own customers"
    ON public.customers FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own customers" ON public.customers;
CREATE POLICY "Users can delete own customers"
    ON public.customers FOR DELETE
    USING (auth.uid() = user_id);

-- Transactions RLS
DROP POLICY IF EXISTS "Users can view own transactions" ON public.transactions;
CREATE POLICY "Users can view own transactions"
    ON public.transactions FOR SELECT
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own transactions" ON public.transactions;
CREATE POLICY "Users can create own transactions"
    ON public.transactions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own transactions" ON public.transactions;
CREATE POLICY "Users can update own transactions"
    ON public.transactions FOR UPDATE
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own transactions" ON public.transactions;
CREATE POLICY "Users can delete own transactions"
    ON public.transactions FOR DELETE
    USING (auth.uid() = user_id);

-- 5. SECURE DATABASE VIEWS & FUNCTIONS

-- Customer balance view (with security_invoker = true so RLS is enforced on underlying tables)
CREATE OR REPLACE VIEW public.customer_balances
WITH (security_invoker = true) AS
SELECT
    c.id AS customer_id,
    c.user_id,
    c.name,
    c.phone,
    c.created_at,
    COALESCE(SUM(
        CASE
            WHEN t.transaction_type = 'credit_sale' THEN t.amount
            WHEN t.transaction_type = 'repayment' THEN -t.amount
            ELSE 0
        END
    ), 0)::NUMERIC(12, 2) AS outstanding_balance,
    COUNT(t.id) AS total_transactions,
    MAX(t.created_at) AS last_transaction_at
FROM public.customers c
LEFT JOIN public.transactions t ON c.id = t.customer_id
GROUP BY c.id, c.user_id, c.name, c.phone, c.created_at;

-- Function: Get authoritative backend customer balance
CREATE OR REPLACE FUNCTION public.get_customer_balance(p_customer_id UUID, p_user_id UUID)
RETURNS NUMERIC AS $$
DECLARE
    v_balance NUMERIC;
BEGIN
    SELECT COALESCE(SUM(
        CASE
            WHEN transaction_type = 'credit_sale' THEN amount
            WHEN transaction_type = 'repayment' THEN -amount
            ELSE 0
        END
    ), 0)
    INTO v_balance
    FROM public.transactions
    WHERE customer_id = p_customer_id AND user_id = p_user_id;

    RETURN COALESCE(v_balance, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Get dashboard metrics
CREATE OR REPLACE FUNCTION public.get_dashboard_summary(p_user_id UUID)
RETURNS JSON AS $$
DECLARE
    v_today_sales NUMERIC;
    v_total_outstanding NUMERIC;
    v_today_transactions_count INT;
    v_result JSON;
BEGIN
    SELECT COALESCE(SUM(amount), 0)
    INTO v_today_sales
    FROM public.transactions
    WHERE user_id = p_user_id
      AND transaction_type = 'credit_sale'
      AND created_at >= date_trunc('day', timezone('utc'::text, now()));

    SELECT COALESCE(SUM(
        CASE
            WHEN transaction_type = 'credit_sale' THEN amount
            WHEN transaction_type = 'repayment' THEN -amount
            ELSE 0
        END
    ), 0)
    INTO v_total_outstanding
    FROM public.transactions
    WHERE user_id = p_user_id;

    SELECT COUNT(*)
    INTO v_today_transactions_count
    FROM public.transactions
    WHERE user_id = p_user_id
      AND created_at >= date_trunc('day', timezone('utc'::text, now()));

    v_result := json_build_object(
        'today_sales', v_today_sales,
        'total_outstanding', GREATEST(v_total_outstanding, 0),
        'today_transactions_count', v_today_transactions_count
    );

    RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 6. BUSINESS LOGIC DATABASE TRIGGERS

-- Trigger to validate repayment against outstanding balance (Requirement 8)
CREATE OR REPLACE FUNCTION public.validate_transaction_record()
RETURNS trigger AS $$
DECLARE
    v_balance NUMERIC;
BEGIN
    IF NEW.transaction_type = 'repayment' THEN
        SELECT COALESCE(SUM(
            CASE
                WHEN transaction_type = 'credit_sale' THEN amount
                WHEN transaction_type = 'repayment' THEN -amount
                ELSE 0
            END
        ), 0)
        INTO v_balance
        FROM public.transactions
        WHERE customer_id = NEW.customer_id AND user_id = NEW.user_id;

        IF NEW.amount > COALESCE(v_balance, 0) THEN
            RAISE EXCEPTION 'Repayment amount % exceeds customer outstanding balance %', NEW.amount, v_balance;
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_validate_transaction ON public.transactions;
CREATE TRIGGER trg_validate_transaction
    BEFORE INSERT ON public.transactions
    FOR EACH ROW EXECUTE FUNCTION public.validate_transaction_record();

-- Trigger to prevent duplicate transactions within 5 seconds (Requirement 7)
CREATE OR REPLACE FUNCTION public.prevent_duplicate_transaction()
RETURNS trigger AS $$
DECLARE
    v_count INT;
BEGIN
    SELECT COUNT(*)
    INTO v_count
    FROM public.transactions
    WHERE user_id = NEW.user_id
      AND customer_id = NEW.customer_id
      AND transaction_type = NEW.transaction_type
      AND amount = NEW.amount
      AND description = NEW.description
      AND created_at >= (timezone('utc'::text, now()) - interval '5 seconds');

    IF v_count > 0 THEN
        RAISE EXCEPTION 'Duplicate transaction prevented within 5 seconds';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_duplicate_transaction ON public.transactions;
CREATE TRIGGER trg_prevent_duplicate_transaction
    BEFORE INSERT ON public.transactions
    FOR EACH ROW EXECUTE FUNCTION public.prevent_duplicate_transaction();

-- Trigger to auto-create profile on auth.users insert
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, shop_name, preferred_language)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Ramesh Sharma'),
    COALESCE(NEW.raw_user_meta_data->>'shop_name', 'Sharma General Kirana Store'),
    'en-IN'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 7. ROLE PERMISSIONS
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated;
GRANT SELECT ON public.customer_balances TO anon, authenticated;
