-- PILOT BOOK pre-launch reset: READ-ONLY INVENTORY ONLY.
-- Run in Supabase SQL Editor on the current production project.
-- This script does not delete or modify any data.
select 'auth.users' as table_name, count(*)::bigint as row_count from auth.users
union all select 'public.flights', count(*)::bigint from public.flights
union all select 'public.aircraft', count(*)::bigint from public.aircraft
union all select 'public.pilot_profiles', count(*)::bigint from public.pilot_profiles
union all select 'public.flight_signoffs', count(*)::bigint from public.flight_signoffs
order by table_name;

-- Breakdown by user (IDs only; do not publish email addresses in screenshots).
select u.id as user_id, u.created_at as account_created_at,
       (select count(*) from public.flights f where f.user_id=u.id) as flights,
       (select count(*) from public.aircraft a where a.user_id=u.id) as aircraft,
       (select count(*) from public.pilot_profiles p where p.user_id=u.id) as profiles,
       (select count(*) from public.flight_signoffs s where s.user_id=u.id) as signoffs
from auth.users u
order by u.created_at;
