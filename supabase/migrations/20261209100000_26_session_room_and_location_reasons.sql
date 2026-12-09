-- Door check-in per room, with a location check.
--
-- 1. A session can be placed in a room (sessions.space_id). The room door QR finds the session running
--    in that room right now. Sessions that already have a booking take the room of the booking.
-- 2. check_in_attempts gets two new rejection reasons: too_far (the phone is not at the venue) and
--    location_unavailable (no location, or too imprecise to trust).

alter table public.sessions
  add column if not exists space_id uuid references public.spaces (id);

create index if not exists sessions_space_idx on public.sessions (space_id) where space_id is not null;

update public.sessions s
   set space_id = b.space_id
  from public.bookings b
 where b.id = s.booking_id and s.space_id is null;

alter table public.check_in_attempts drop constraint if exists check_in_attempts_reason_check;
alter table public.check_in_attempts
  add constraint check_in_attempts_reason_check
  check (reason = any (array[
    'not_registered', 'not_approved', 'wrong_session', 'already_checked_in',
    'code_expired', 'session_not_open', 'too_far', 'location_unavailable'
  ]));
