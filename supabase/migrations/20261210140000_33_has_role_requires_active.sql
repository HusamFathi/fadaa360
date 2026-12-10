-- 33: a suspended staff member loses their role at once.
--
-- Suspending a person bans their login in Auth, which stops new sign-ins and token refreshes, but a token
-- already issued stays valid until it expires (about an hour). has_role() did not look at is_active, so a
-- suspended receptionist or admin could keep using the desk and admin functions during that time.
-- Same function as before, plus the is_active check. Grants are unchanged (create or replace keeps them).

create or replace function private.has_role(variadic roles text[])
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1 from public.profiles
    where auth_user_id = (select auth.uid())
      and is_team_member
      and is_active
      and team_role = any (roles)
      and (team_role <> 'admin' or coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2')
  )
$function$;
