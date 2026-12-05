-- PILOT BOOK commercial licensing foundation.
-- Additive only. This file is authored for the isolated staging branch and is NOT applied to any Supabase project.
begin;

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.pilot_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_code text not null check (plan_code in ('free','pro','founder')),
  source text not null check (source in ('trial','offer_code','web','apple','google','admin')),
  status text not null default 'active' check (status in ('active','revoked')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  external_reference text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index if not exists pilot_entitlements_user_period_idx
  on public.pilot_entitlements(user_id, starts_at desc, ends_at);
create unique index if not exists pilot_entitlements_one_trial_per_user
  on public.pilot_entitlements(user_id) where source = 'trial';

alter table public.pilot_entitlements enable row level security;
revoke all on public.pilot_entitlements from anon, authenticated;
grant select on public.pilot_entitlements to authenticated;
drop policy if exists pilot_entitlements_read_own on public.pilot_entitlements;
create policy pilot_entitlements_read_own on public.pilot_entitlements
  for select to authenticated using (auth.uid() = user_id);

create table if not exists public.pilot_offer_campaigns (
  id uuid primary key default gen_random_uuid(),
  campaign_code text not null unique,
  name text not null,
  plan_code text not null default 'founder' check (plan_code in ('pro','founder')),
  duration_days integer,
  max_codes integer not null check (max_codes > 0),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  check (duration_days is null or duration_days > 0),
  check (expires_at is null or expires_at > starts_at)
);
create table if not exists public.pilot_offer_codes (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.pilot_offer_campaigns(id) on delete cascade,
  code_hash text not null unique,
  restricted_email text,
  status text not null default 'available' check (status in ('available','redeemed','revoked')),
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now(),
  check (status <> 'redeemed' or (redeemed_by is not null and redeemed_at is not null))
);
create index if not exists pilot_offer_codes_campaign_status_idx
  on public.pilot_offer_codes(campaign_id,status);

alter table public.pilot_offer_campaigns enable row level security;
alter table public.pilot_offer_codes enable row level security;
revoke all on public.pilot_offer_campaigns, public.pilot_offer_codes from anon, authenticated;
-- No client-facing policies: campaign/code creation and raw-code delivery will be server-side only.

create or replace function public.pilot_book_start_trial()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.pilot_entitlements(user_id,plan_code,source,status,starts_at,ends_at,metadata)
  values (new.id,'pro','trial','active',now(),now()+interval '30 days',
          jsonb_build_object('trial_version',1))
  on conflict (user_id) where source = 'trial' do nothing;
  return new;
end;
$$;
drop trigger if exists pilot_book_start_trial_after_signup on auth.users;
create trigger pilot_book_start_trial_after_signup
  after insert on auth.users
  for each row execute function public.pilot_book_start_trial();

create or replace function public.pilot_book_ensure_trial()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $
declare
  v_user_id uuid := auth.uid();
  v_trial public.pilot_entitlements%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  insert into public.pilot_entitlements(user_id,plan_code,source,status,starts_at,ends_at,metadata)
  values (v_user_id,'pro','trial','active',now(),now()+interval '30 days',
          jsonb_build_object('trial_version',1))
  on conflict (user_id) where source = 'trial' do nothing;
  select * into v_trial from public.pilot_entitlements
    where user_id = v_user_id and source = 'trial';
  return jsonb_build_object('plan_code',v_trial.plan_code,'starts_at',v_trial.starts_at,'ends_at',v_trial.ends_at);
end;
$;
revoke all on function public.pilot_book_ensure_trial() from public, anon;
grant execute on function public.pilot_book_ensure_trial() to authenticated;

create or replace function public.pilot_book_redeem_offer_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email',''));
  v_hash text;
  v_code public.pilot_offer_codes%rowtype;
  v_campaign public.pilot_offer_campaigns%rowtype;
  v_entitlement_id uuid;
  v_ends_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if p_code is null or length(btrim(p_code)) < 8 or length(btrim(p_code)) > 80 then
    raise exception 'Invalid offer code' using errcode = '22023';
  end if;

  v_hash := encode(extensions.digest(convert_to(upper(btrim(p_code)),'UTF8'),'sha256'),'hex');
  select * into v_code from public.pilot_offer_codes
    where code_hash = v_hash for update;
  if not found or v_code.status <> 'available' then
    raise exception 'Offer code is invalid or has already been used' using errcode = '22023';
  end if;

  select * into v_campaign from public.pilot_offer_campaigns
    where id = v_code.campaign_id;
  if not found or v_campaign.starts_at > now()
     or (v_campaign.expires_at is not null and v_campaign.expires_at <= now()) then
    raise exception 'Offer campaign is not active' using errcode = '22023';
  end if;
  if v_code.restricted_email is not null and lower(v_code.restricted_email) <> v_email then
    raise exception 'This offer code is restricted to another account' using errcode = '42501';
  end if;

  if v_campaign.duration_days is null then
    v_ends_at := null;
  else
    v_ends_at := now() + make_interval(days => v_campaign.duration_days);
  end if;

  insert into public.pilot_entitlements(user_id,plan_code,source,status,starts_at,ends_at,metadata)
  values (v_user_id,v_campaign.plan_code,'offer_code','active',now(),v_ends_at,
          jsonb_build_object('campaign_id',v_campaign.id,'offer_code_id',v_code.id))
  returning id into v_entitlement_id;

  update public.pilot_offer_codes
    set status='redeemed', redeemed_by=v_user_id, redeemed_at=now()
    where id=v_code.id and status='available';
  if not found then
    raise exception 'Offer code has already been used' using errcode = '22023';
  end if;

  return jsonb_build_object(
    'success',true,
    'plan_code',v_campaign.plan_code,
    'entitlement_id',v_entitlement_id,
    'ends_at',v_ends_at
  );
end;
$$;
revoke all on function public.pilot_book_redeem_offer_code(text) from public, anon;
grant execute on function public.pilot_book_redeem_offer_code(text) to authenticated;

create or replace function public.pilot_book_get_my_access()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object(
      'plan_code',e.plan_code,
      'source',e.source,
      'status','active',
      'starts_at',e.starts_at,
      'ends_at',e.ends_at
    )
    from public.pilot_entitlements e
    where e.user_id = auth.uid()
      and e.status = 'active'
      and e.starts_at <= now()
      and (e.ends_at is null or e.ends_at > now())
    order by case e.plan_code when 'founder' then 3 when 'pro' then 2 else 1 end desc,
             e.starts_at desc
    limit 1
  ), jsonb_build_object('plan_code','free','source','default','status','active'));
$$;
revoke all on function public.pilot_book_get_my_access() from public, anon;
grant execute on function public.pilot_book_get_my_access() to authenticated;

commit;
