-- PILOT BOOK access entitlement and one-time lifetime code system.
-- Apply only to a disposable/staging Supabase project after reviewing migration 001.
-- Default trial length is 30 days and is configurable in pilot_access_settings.
begin;

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.pilot_access_settings (
  singleton boolean primary key default true check (singleton),
  trial_days integer not null default 30 check (trial_days between 1 and 365),
  updated_at timestamptz not null default now()
);
insert into public.pilot_access_settings(singleton,trial_days)
values (true,30) on conflict (singleton) do nothing;
alter table public.pilot_access_settings enable row level security;
revoke all on public.pilot_access_settings from anon, authenticated;

create table if not exists public.pilot_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null check (plan in ('trial','lifetime')),
  state text not null default 'active' check (state in ('active','revoked')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  source text not null default 'trial' check (source in ('trial','lifetime_code','admin_grant')),
  redeemed_code_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pilot_entitlements_trial_expiry check (
    (plan = 'trial' and expires_at is not null) or
    (plan = 'lifetime' and expires_at is null)
  )
);
alter table public.pilot_entitlements enable row level security;
revoke all on public.pilot_entitlements from anon, authenticated;
grant select on public.pilot_entitlements to authenticated;
drop policy if exists pilot_entitlements_select_own on public.pilot_entitlements;
create policy pilot_entitlements_select_own on public.pilot_entitlements
  for select to authenticated using (auth.uid() = user_id);

create table if not exists public.pilot_access_codes (
  code_hash text primary key,
  code_prefix text not null,
  campaign text not null default 'Pilot Book launch',
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  redeemed_by uuid references auth.users(id) on delete set null,
  redeemed_at timestamptz
);
create unique index if not exists pilot_access_codes_one_code_per_user
  on public.pilot_access_codes(redeemed_by) where redeemed_by is not null;
alter table public.pilot_access_codes enable row level security;
revoke all on public.pilot_access_codes from anon, authenticated;

create table if not exists public.pilot_book_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.pilot_book_admins enable row level security;
revoke all on public.pilot_book_admins from anon, authenticated;

-- Bootstrap an administrator manually in the Supabase SQL editor after the
-- administrator has registered in STAGING:
-- insert into public.pilot_book_admins(user_id)
-- select id from auth.users where lower(email)=lower('YOUR-ADMIN-EMAIL')
-- on conflict (user_id) do nothing;

create or replace function public.pilot_book_is_admin()
returns boolean
language sql stable security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.pilot_book_admins a where a.user_id = auth.uid()
  );
$$;

create or replace function public.pilot_book_ensure_access()
returns table(plan text, status text, expires_at timestamptz)
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_trial_days integer;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  select s.trial_days into v_trial_days
    from public.pilot_access_settings s where s.singleton = true;
  if v_trial_days is null then v_trial_days := 30; end if;

  insert into public.pilot_entitlements(user_id,plan,state,starts_at,expires_at,source)
  values (v_user,'trial','active',now(),now()+make_interval(days => v_trial_days),'trial')
  on conflict (user_id) do nothing;

  return query
    select e.plan,
      case
        when e.state = 'revoked' then 'revoked'
        when e.plan = 'trial' and e.expires_at <= now() then 'expired'
        else 'active'
      end,
      e.expires_at
    from public.pilot_entitlements e
    where e.user_id = v_user;
end;
$$;

create or replace function public.pilot_book_redeem_lifetime_code(p_code text)
returns table(plan text, status text, expires_at timestamptz)
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_normalized text;
  v_hash text;
  v_code public.pilot_access_codes%rowtype;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  v_normalized := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
  if length(v_normalized) < 20 or length(v_normalized) > 32 then
    raise exception 'Invalid access code';
  end if;
  v_hash := encode(digest(v_normalized,'sha256'),'hex');

  select * into v_code
    from public.pilot_access_codes
    where code_hash = v_hash
    for update;
  if not found or not v_code.is_active then raise exception 'Invalid or inactive access code'; end if;
  if v_code.redeemed_at is not null or v_code.redeemed_by is not null then
    raise exception 'This access code has already been used';
  end if;
  if exists (
    select 1 from public.pilot_entitlements e
    where e.user_id = v_user and e.plan = 'lifetime' and e.state = 'active'
  ) then raise exception 'This account already has lifetime access'; end if;

  update public.pilot_access_codes
    set redeemed_by = v_user, redeemed_at = now()
    where code_hash = v_hash;

  insert into public.pilot_entitlements(user_id,plan,state,starts_at,expires_at,source,redeemed_code_hash)
  values (v_user,'lifetime','active',now(),null,'lifetime_code',v_hash)
  on conflict (user_id) do update set
    plan = 'lifetime',
    state = 'active',
    starts_at = now(),
    expires_at = null,
    source = 'lifetime_code',
    redeemed_code_hash = excluded.redeemed_code_hash,
    updated_at = now();

  return query select 'lifetime'::text, 'active'::text, null::timestamptz;
end;
$$;

create or replace function public.pilot_book_generate_lifetime_codes(
  p_count integer default 50,
  p_campaign text default 'Pilot Book launch'
)
returns table(code text)
language plpgsql security definer
set search_path = public, extensions, pg_temp
as $$
declare
  i integer;
  v_raw text;
  v_code text;
  v_hash text;
begin
  if auth.uid() is null or not public.pilot_book_is_admin() then
    raise exception 'Administrator access required';
  end if;
  if p_count < 1 or p_count > 200 then raise exception 'Code count must be between 1 and 200'; end if;
  for i in 1..p_count loop
    v_raw := upper(substr(replace(gen_random_uuid()::text,'-',''),1,24));
    v_code := 'PB-' || substr(v_raw,1,6) || '-' || substr(v_raw,7,6) || '-' ||
              substr(v_raw,13,6) || '-' || substr(v_raw,19,6);
    v_hash := encode(digest(upper(regexp_replace(v_code,'[^A-Za-z0-9]','','g')),'sha256'),'hex');
    insert into public.pilot_access_codes(code_hash,code_prefix,campaign,created_by)
    values (v_hash,'PB-' || substr(v_raw,1,6),coalesce(nullif(trim(p_campaign),''),'Pilot Book launch'),auth.uid());
    code := v_code;
    return next;
  end loop;
end;
$$;

create or replace function public.pilot_book_admin_list_codes()
returns table(code_prefix text,campaign text,is_active boolean,created_at timestamptz,redeemed_by uuid,redeemed_at timestamptz)
language plpgsql security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or not public.pilot_book_is_admin() then
    raise exception 'Administrator access required';
  end if;
  return query
    select c.code_prefix,c.campaign,c.is_active,c.created_at,c.redeemed_by,c.redeemed_at
    from public.pilot_access_codes c order by c.created_at desc;
end;
$$;

revoke all on function public.pilot_book_is_admin() from public, anon;
revoke all on function public.pilot_book_ensure_access() from public, anon;
revoke all on function public.pilot_book_redeem_lifetime_code(text) from public, anon;
revoke all on function public.pilot_book_generate_lifetime_codes(integer,text) from public, anon;
revoke all on function public.pilot_book_admin_list_codes() from public, anon;
grant execute on function public.pilot_book_ensure_access() to authenticated;
grant execute on function public.pilot_book_redeem_lifetime_code(text) to authenticated;
grant execute on function public.pilot_book_generate_lifetime_codes(integer,text) to authenticated;
grant execute on function public.pilot_book_admin_list_codes() to authenticated;

commit;
