-- 36: the landing page numbers are counted from the real tables, not typed in.
--
-- landing_stats() returns totals only (no names, no phone numbers, no rows), so it is safe for visitors who are not
-- signed in. It runs as its owner because visitors cannot read profiles, check-ins or bookings directly.
-- The page asks for it on every visit, so the numbers are always current.
--
-- Replaces the hand-edited site_stats table from migration 35 and its trigger function.

create function public.landing_stats()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $function$
  select jsonb_build_object(
    -- People with an attendee account that is switched on and not erased
    'members', (
      select count(*) from public.profiles
      where not is_team_member and is_active and anonymized_at is null
    ),
    'organizations', (select count(*) from public.organizations where status = 'verified'),
    -- Sessions that have already started
    'sessions', (select count(*) from public.sessions where starts_at <= now()),
    'check_ins', (select count(*) from public.check_ins),
    -- Room bookings and seat bookings that were approved (paid or approved by the team)
    'bookings', (
      (select count(*) from public.bookings where status = 'approved')
      + (select count(*) from public.seat_bookings where status = 'approved')
    )
  )
$function$;
comment on function public.landing_stats() is 'Totals for the public landing page: members, verified organizations, sessions held, check-ins, approved bookings. Counts only.';

revoke all on function public.landing_stats() from public;
grant execute on function public.landing_stats() to anon, authenticated;

-- The manual table is no longer used
drop table public.site_stats;
drop function private.site_stats_touch();
