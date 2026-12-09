-- Photo and ID identity checks are removed. Every session uses the Basic check.
--
-- Where people check in now:
--   Basic sessions: at the room's own door, by scanning the room QR (self_scan), or at the reception desk
--   (desk_scan) for people without a smartphone.
--
-- 1. Sessions that were set to Photo or ID become Basic. Their check-in mode is not changed.
-- 2. identity_level can only be 'basic' from now on.
-- 3. The rule "self check-in only for Basic sessions" is always true now, so it is dropped.
--
-- The photos table and its rows are left as they are.

update public.sessions
   set identity_level = 'basic'
 where identity_level <> 'basic';

alter table public.sessions drop constraint if exists sessions_identity_level_check;
alter table public.sessions
  add constraint sessions_identity_level_check check (identity_level = 'basic');

alter table public.sessions drop constraint if exists sessions_self_scan_basic_only;
