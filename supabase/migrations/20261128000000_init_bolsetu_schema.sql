-- ========================================================
-- BOLSETU DATABASE SCHEMA & SECURITY POLICIES
-- Target: Supabase PostgreSQL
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
CREATE POLICY "Users can view their own profile"
    ON public.profiles FOR SELECT
    USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Customers RLS
CREATE POLICY "Users can view own customers"
    ON public.customers FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create own customers"
    ON public.customers FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own customers"
    ON public.customers FOR UPDATE
    USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own customers"
    ON public.customers FOR DELETE
    USING (auth.uid() = user_id);

-- Transactions RLS
CREATE POLICY "Users can view own transactions"
    ON public.transactions FOR SELECT
    USING (auth.uid() = user_id);

CREATE POLICY "Users can create own transactions"
    ON public.transactions FOR INSERT
    WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own transactions"
    ON public.transactions FOR UPDATE
    USING (auth.uid() = user_id);

-- 5. SECURE DATABASE VIEWS & FUNCTIONS

-- Customer balance view
CREATE OR REPLACE VIEW public.customer_balances AS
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
    -- Today's sales (credit sales created today UTC)
    SELECT COALESCE(SUM(amount), 0)
    INTO v_today_sales
    FROM public.transactions
    WHERE user_id = p_user_id
      AND transaction_type = 'credit_sale'
      AND created_at >= date_trunc('day', timezone('utc'::text, now()));

    -- Total outstanding across all customers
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

    -- Number of transactions today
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
