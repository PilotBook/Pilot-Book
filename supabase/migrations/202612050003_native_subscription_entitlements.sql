-- PILOT BOOK native subscription entitlement schema.
-- Additive-only migration for the isolated staging project.
-- Purchase verification and all writes must be performed by a trusted server
-- using the Supabase service role. Never expose service-role credentials to clients.

create table if not exists public.pilot_native_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  environment text not null check (environment in ('sandbox', 'production')),
  store_product_id text not null,
  store_original_transaction_id text not null,
  store_latest_transaction_id text,
  status text not null check (
    status in (
      'trialing',
      'active',
      'grace_period',
      'billing_retry',
      'canceled',
      'expired',
      'revoked',
      'on_hold',
      'pending'
    )
  ),
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  current_period_started_at timestamptz,
  current_period_ends_at timestamptz,
  auto_renews boolean,
  canceled_at timestamptz,
  revoked_at timestamptz,
  last_verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pilot_native_subscriptions_store_ref_unique
    unique (platform, environment, store_original_transaction_id)
);

create index if not exists pilot_native_subscriptions_user_status_idx
  on public.pilot_native_subscriptions (user_id, status);

create index if not exists pilot_native_subscriptions_period_end_idx
  on public.pilot_native_subscriptions (current_period_ends_at);

create table if not exists public.pilot_store_notification_events (
  id uuid primary key default gen_random_uuid(),
  platform text not null check (platform in ('ios', 'android')),
  environment text not null check (environment in ('sandbox', 'production')),
  store_event_id text not null,
  event_type text not null,
  event_subtype text,
  event_payload_sha256 text not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_status text not null default 'received'
    check (processing_status in ('received', 'processed', 'ignored', 'failed')),
  processing_error_code text,
  constraint pilot_store_notification_event_unique
    unique (platform, environment, store_event_id)
);

create index if not exists pilot_store_notification_events_pending_idx
  on public.pilot_store_notification_events (received_at)
  where processing_status in ('received', 'failed');

alter table public.pilot_native_subscriptions enable row level security;
alter table public.pilot_store_notification_events enable row level security;

-- A signed-in pilot may read only their own verified subscription state.
drop policy if exists "pilot_read_own_native_subscription"
  on public.pilot_native_subscriptions;
create policy "pilot_read_own_native_subscription"
  on public.pilot_native_subscriptions
  for select
  to authenticated
  using (auth.uid() = user_id);

-- No client-side writes or access to raw store notification records.
revoke all on public.pilot_native_subscriptions from anon, authenticated;
grant select on public.pilot_native_subscriptions to authenticated;
revoke all on public.pilot_store_notification_events from anon, authenticated;

-- The trusted backend (service_role) performs verification and writes.
grant all on public.pilot_native_subscriptions to service_role;
grant all on public.pilot_store_notification_events to service_role;

comment on table public.pilot_native_subscriptions is
  'Server-verified Apple/Google subscription state for native PILOT BOOK apps. Web/PWA access remains free.';
comment on table public.pilot_store_notification_events is
  'Idempotency and audit metadata for verified Apple/Google server notifications; payloads are not stored.';
