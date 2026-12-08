-- 24: admin Overview numbers in one call, and the user status columns for the Users page.

-- A person an admin switched off cannot sign in (the staff-admin function also bans the login in Auth).
-- anonymized_at is set when an admin removed the person's data on request.
alter table public.profiles
  add column is_active boolean not null default true,
  add column anonymized_at timestamptz;

-- Only an admin may change these two columns, never the person themselves.
create or replace function private.profiles_guard()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if (select auth.uid()) is not null and not private.has_role('admin') then
    if new.is_team_member is distinct from old.is_team_member
       or new.team_role is distinct from old.team_role
       or new.auth_user_id is distinct from old.auth_user_id then
      raise exception 'only an admin can change team role or login link' using errcode = '42501';
    end if;
    if new.must_change_password and not old.must_change_password then
      raise exception 'only an admin can require a password change' using errcode = '42501';
    end if;
    if new.is_active is distinct from old.is_active
       or new.anonymized_at is distinct from old.anonymized_at then
      raise exception 'only an admin can change the account status' using errcode = '42501';
    end if;
  end if;
  return new;
end $function$;

-- One request returns every number on the admin Overview page.
-- It runs with the caller's rights, so row-level security still applies, and it refuses anyone who is not an admin.
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security invoker
set search_path to ''
as $function$
declare
  v_today timestamptz := (date_trunc('day', now() at time zone 'Africa/Tripoli') at time zone 'Africa/Tripoli');
  r jsonb;
begin
  if not private.has_role('admin') then
    raise exception 'admins only' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'users', (
      select jsonb_build_object(
        'total', count(*),
        'new_7d', count(*) filter (where created_at >= now() - interval '7 days'),
        'with_account', count(*) filter (where auth_user_id is not null),
        'suspended', count(*) filter (where not is_active)
      ) from public.profiles where not is_team_member
    ),
    'users_by_gender', (
      select coalesce(jsonb_object_agg(g, n), '{}'::jsonb)
      from (select coalesce(gender, 'unknown') g, count(*) n from public.profiles where not is_team_member group by 1) s
    ),
    'users_by_age', (
      select coalesce(jsonb_agg(jsonb_build_object('key', g, 'n', n) order by g), '[]'::jsonb)
      from (select coalesce(age_group, 'unknown') g, count(*) n from public.profiles where not is_team_member group by 1) s
    ),
    'users_by_city', (
      select coalesce(jsonb_agg(jsonb_build_object('key', g, 'n', n) order by n desc, g), '[]'::jsonb)
      from (
        select coalesce(city, 'unknown') g, count(*) n from public.profiles where not is_team_member
        group by 1 order by n desc, g limit 6
      ) s
    ),
    'signups_weekly', (
      select coalesce(jsonb_agg(jsonb_build_object('week', w::date, 'n', coalesce(c.n, 0)) order by w), '[]'::jsonb)
      from generate_series(date_trunc('week', now()) - interval '49 days', date_trunc('week', now()), interval '7 days') w
      left join (
        select date_trunc('week', created_at) wk, count(*) n from public.profiles where not is_team_member group by 1
      ) c on c.wk = w
    ),
    'staff', (
      select jsonb_build_object(
        'total', count(*),
        'admin', count(*) filter (where team_role = 'admin'),
        'receptionist', count(*) filter (where team_role = 'receptionist'),
        'me', count(*) filter (where team_role = 'me'),
        'coordinator', count(*) filter (where team_role = 'coordinator')
      ) from public.profiles where is_team_member
    ),
    'orgs', (
      select jsonb_build_object(
        'total', count(*),
        'pending', count(*) filter (where status = 'pending'),
        'verified', count(*) filter (where status = 'verified'),
        'rejected', count(*) filter (where status = 'rejected')
      ) from public.organizations
    ),
    'spaces', jsonb_build_object(
      'rooms', (select count(*) from public.spaces),
      'rooms_active', (select count(*) from public.spaces where active),
      'room_seats', (select coalesce(sum(capacity), 0) from public.spaces where active),
      'shared', (select count(*) from public.shared_spaces),
      'shared_active', (select count(*) from public.shared_spaces where active),
      'shared_seats', (select coalesce(sum(seat_count), 0) from public.shared_spaces where active)
    ),
    'bookings', (
      select jsonb_build_object(
        'total', count(*),
        'pending_payment', count(*) filter (where status = 'pending_payment'),
        'pending_approval', count(*) filter (where status = 'pending_approval'),
        'approved', count(*) filter (where status = 'approved'),
        'rejected', count(*) filter (where status = 'rejected'),
        'cancelled', count(*) filter (where status = 'cancelled')
      ) from public.bookings
    ),
    'revenue', jsonb_build_object(
      'month', (select coalesce(sum(amount), 0) from public.payments
                where status = 'paid' and created_at >= date_trunc('month', now())),
      'total', (select coalesce(sum(amount), 0) from public.payments where status = 'paid')
    ),
    'programs', jsonb_build_object(
      'upcoming_sessions', (select count(*) from public.sessions where starts_at > now()),
      'pending_registrations', (select count(*) from public.registrations where status = 'pending'),
      'check_ins_today', (select count(*) from public.check_ins where checked_in_at >= v_today)
    ),
    'attention', jsonb_build_object(
      'spaces_off_with_bookings', (
        select count(distinct b.space_id) from public.bookings b
        join public.spaces s on s.id = b.space_id
        where not s.active and b.status in ('pending_payment', 'pending_approval', 'approved') and b.ends_at > now()
      )
    ),
    'recent', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'at', a.at, 'action', a.action, 'entity', a.entity, 'actor', p.full_name
      ) order by a.id desc), '[]'::jsonb)
      from (select * from public.audit_log order by id desc limit 10) a
      left join public.profiles p on p.id = a.actor_id
    )
  ) into r;
  return r;
end $function$;

revoke execute on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;
