-- Staging-safe additive migration. Existing pilot and flight records must be preserved.
begin;

alter table public.flights
  add column if not exists client_uuid uuid,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists record_kind text not null default 'flight',
  add column if not exists departure_local_time time,
  add column if not exists departure_local_date date,
  add column if not exists departure_utc timestamptz,
  add column if not exists departure_utc_offset_minutes smallint,
  add column if not exists departure_timezone text,
  add column if not exists arrival_local_time time,
  add column if not exists arrival_local_date date,
  add column if not exists arrival_utc timestamptz,
  add column if not exists arrival_utc_offset_minutes smallint,
  add column if not exists arrival_timezone text,
  add column if not exists aircraft_manufacturer text not null default '',
  add column if not exists aircraft_variant text not null default '',
  add column if not exists aircraft_class text not null default '',
  add column if not exists engine_count smallint,
  add column if not exists flight_function text not null default '',
  add column if not exists takeoffs_day integer not null default 0,
  add column if not exists instrument_approaches integer not null default 0,
  add column if not exists nvg_hours numeric(8,3) not null default 0,
  add column if not exists takeoffs_night integer not null default 0,
  add column if not exists landings_night integer not null default 0,
  add column if not exists safety_pilot text not null default '',
  add column if not exists pic_name text not null default '',
  add column if not exists instructor_name text not null default '',
  add column if not exists instructor_certificate_number text not null default '',
  add column if not exists instructor_authority text not null default '',
  add column if not exists signoff_status text not null default 'not-required',
  add column if not exists signoff_at timestamptz,
  add column if not exists fstd_device_type text not null default '',
  add column if not exists fstd_approval_number text not null default '',
  add column if not exists fstd_instruction_type text not null default '',
  add column if not exists fstd_duration_hours numeric(8,3) not null default 0,
  add column if not exists fstd_metadata jsonb not null default '{}'::jsonb,
  add column if not exists regulatory_data jsonb not null default '{}'::jsonb;

create unique index if not exists flights_user_client_uuid_unique
  on public.flights(user_id, client_uuid);
create index if not exists flights_user_updated_at_idx on public.flights(user_id, updated_at desc);
alter table public.flights enable row level security;
do $$ begin
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='flights' and policyname='flights_owner_guard') then
    create policy flights_owner_guard on public.flights as restrictive for all to public using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
end $$;

create or replace function public.pilot_book_touch_aircraft_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists pilot_book_aircraft_updated_at on public.aircraft;
create trigger pilot_book_aircraft_updated_at before update on public.aircraft
for each row execute function public.pilot_book_touch_aircraft_updated_at();

-- Preserve any legacy profile table and rows. Add the current app columns in place.
create table if not exists public.pilot_profiles (
  user_id uuid references auth.users(id) on delete cascade,
  legal_name text not null default '',
  address text not null default '',
  licence_number text not null default '',
  issuing_authority text not null default '',
  country text not null default '',
  additional_identifiers jsonb not null default '{}'::jsonb,
  primary_authority text not null default 'FAA',
  ruleset_reference text not null default '14 CFR Part 61 / §61.51',
  ruleset_version text not null default '2026.1',
  regulatory_preferences jsonb not null default '{}'::jsonb,
  starting_totals jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.pilot_profiles
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists legal_name text not null default '',
  add column if not exists address text not null default '',
  add column if not exists licence_number text not null default '',
  add column if not exists issuing_authority text not null default '',
  add column if not exists country text not null default '',
  add column if not exists additional_identifiers jsonb not null default '{}'::jsonb,
  add column if not exists primary_authority text not null default 'FAA',
  add column if not exists ruleset_reference text not null default '14 CFR Part 61 / §61.51',
  add column if not exists ruleset_version text not null default '2026.1',
  add column if not exists regulatory_preferences jsonb not null default '{}'::jsonb,
  add column if not exists starting_totals jsonb not null default '{}'::jsonb,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();
create unique index if not exists pilot_profiles_user_id_unique on public.pilot_profiles(user_id);
alter table public.pilot_profiles enable row level security;
grant select, insert, update, delete on public.pilot_profiles to authenticated;
do $$ begin
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='pilot_profiles' and policyname='pilot_profiles_select_own') then
    create policy pilot_profiles_select_own on public.pilot_profiles for select using (auth.uid() = user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='pilot_profiles' and policyname='pilot_profiles_insert_own') then
    create policy pilot_profiles_insert_own on public.pilot_profiles for insert with check (auth.uid() = user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='pilot_profiles' and policyname='pilot_profiles_update_own') then
    create policy pilot_profiles_update_own on public.pilot_profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='pilot_profiles' and policyname='pilot_profiles_delete_own') then
    create policy pilot_profiles_delete_own on public.pilot_profiles for delete using (auth.uid() = user_id);
  end if;
end $$;

create table if not exists public.flight_audit (
  id uuid primary key default gen_random_uuid(),
  flight_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('INSERT','UPDATE','DELETE')),
  old_record jsonb,
  new_record jsonb,
  changed_by uuid,
  changed_at timestamptz not null default now()
);
alter table public.flight_audit enable row level security;
grant select on public.flight_audit to authenticated;
do $$ begin
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='flight_audit' and policyname='flight_audit_select_own') then
    create policy flight_audit_select_own on public.flight_audit for select using (auth.uid() = user_id);
  end if;
end $$;
create index if not exists flight_audit_user_time_idx on public.flight_audit(user_id, changed_at desc);

create or replace function public.pilot_book_touch_flight_and_audit()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare owner_id uuid; flight_key uuid;
begin
  if tg_op = 'DELETE' then owner_id := old.user_id; flight_key := old.id;
  else owner_id := new.user_id; flight_key := new.id; end if;
  insert into public.flight_audit(flight_id,user_id,event_type,old_record,new_record,changed_by)
  values(flight_key,owner_id,tg_op,case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) else null end,case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) else null end,auth.uid());
  if tg_op = 'DELETE' then return old; else return new; end if;
end $$;
create or replace function public.pilot_book_touch_flight_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists pilot_book_flight_audit on public.flights;
create trigger pilot_book_flight_audit after insert or update or delete on public.flights
for each row execute function public.pilot_book_touch_flight_and_audit();
drop trigger if exists pilot_book_flight_updated_at on public.flights;
create trigger pilot_book_flight_updated_at before update on public.flights
for each row execute function public.pilot_book_touch_flight_updated_at();

create table if not exists public.flight_signoffs (
  id uuid primary key default gen_random_uuid(),
  client_uuid uuid,
  flight_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  instructor_name text not null,
  certificate_number text not null default '',
  issuing_authority text not null default '',
  status text not null default 'signed' check (status in ('pending','signed','rejected')),
  statement text not null default '',
  signed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.flight_signoffs enable row level security;
grant select, insert, update, delete on public.flight_signoffs to authenticated;
do $$ begin
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='flight_signoffs' and policyname='flight_signoffs_select_own') then
    create policy flight_signoffs_select_own on public.flight_signoffs for select using (auth.uid() = user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='flight_signoffs' and policyname='flight_signoffs_insert_own') then
    create policy flight_signoffs_insert_own on public.flight_signoffs for insert with check (auth.uid() = user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='flight_signoffs' and policyname='flight_signoffs_update_own') then
    create policy flight_signoffs_update_own on public.flight_signoffs for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
  end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='flight_signoffs' and policyname='flight_signoffs_delete_own') then
    create policy flight_signoffs_delete_own on public.flight_signoffs for delete using (auth.uid() = user_id);
  end if;
end $$;
create index if not exists flight_signoffs_user_flight_idx on public.flight_signoffs(user_id,flight_id,signed_at desc);
create unique index if not exists flight_signoffs_user_client_uuid_unique on public.flight_signoffs(user_id,client_uuid);

commit;
