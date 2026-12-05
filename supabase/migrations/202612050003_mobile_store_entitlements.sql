-- Mobile store entitlement foundation.
-- Additive only. Safe to review in staging; do not apply to production until separately approved.
begin;

create table if not exists public.mobile_store_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('ios','android')),
  transaction_id text not null,
  original_transaction_id text not null,
  product_id text not null,
  store_environment text not null default 'sandbox' check (store_environment in ('sandbox','production')),
  transaction_state text not null check (transaction_state in ('trial','active','grace_period','billing_retry','expired','revoked','refunded')),
  purchased_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz,
  payload_sha256 text not null,
  verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique(platform, transaction_id)
);

create index if not exists mobile_store_transactions_user_idx
  on public.mobile_store_transactions(user_id, verified_at desc);
create index if not exists mobile_store_transactions_original_idx
  on public.mobile_store_transactions(platform, original_transaction_id);

create table if not exists public.mobile_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  status text not null default 'inactive'
    check (status in ('trial','active','grace_period','billing_retry','expired','revoked')),
  source_platform text check (source_platform in ('ios','android')),
  product_id text,
  started_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  will_renew boolean,
  last_verified_at timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.mobile_store_transactions enable row level security;
alter table public.mobile_entitlements enable row level security;

drop policy if exists mobile_store_transactions_select_own on public.mobile_store_transactions;
create policy mobile_store_transactions_select_own
  on public.mobile_store_transactions for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists mobile_entitlements_select_own on public.mobile_entitlements;
create policy mobile_entitlements_select_own
  on public.mobile_entitlements for select to authenticated
  using (auth.uid() = user_id);

revoke all on public.mobile_store_transactions from anon, authenticated;
grant select on public.mobile_store_transactions to authenticated;
revoke all on public.mobile_entitlements from anon, authenticated;
grant select on public.mobile_entitlements to authenticated;

-- Writes are reserved for a trusted verification service using service-role credentials.
-- Never expose the service-role key in the Web, iOS or Android clients.
commit;
