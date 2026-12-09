-- 31: individual seat bookings in shared spaces, with an invoice the person pays at the desk.
--
-- Flow: the person picks a chair (hour, day or month) -> create_seat_booking() saves it with an invoice number
-- and holds the seat for 24 hours -> the person takes the number to the desk and pays cash or by bank transfer
-- -> the desk enters the number in mark_invoice_paid() -> the booking is approved and a payment is recorded.
--
-- A booking is one seat. Seats are counted, not numbered: the desk gives a free one on arrival.
-- Every date and time is worked out in Africa/Tripoli (UTC+2, no daylight saving), never in the browser.
-- No cron job is needed: an unpaid invoice stops counting against the seats the moment its hold has passed.

-- ---------------------------------------------------------------- which spaces can be booked
alter table public.shared_spaces
  add column booking_open boolean not null default false;
comment on column public.shared_spaces.booking_open is 'The 360 team switched booking on for this space. Off = shown as "booking soon".';

-- ---------------------------------------------------------------- the bookings
create table public.seat_bookings (
  id uuid primary key default gen_random_uuid(),
  shared_space_id uuid not null references public.shared_spaces (id),
  booked_by uuid not null references public.profiles (id),
  period text not null check (period in ('hour', 'day', 'month')),
  quantity integer not null check (quantity >= 1),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  total_amount numeric(12, 3) not null check (total_amount >= 0),
  invoice_no text not null unique check (invoice_no ~ '^[A-HJ-NP-Z2-9]{6}$'),
  status text not null default 'pending_payment' check (status in ('pending_payment', 'approved', 'cancelled')),
  hold_expires_at timestamptz not null,
  payment_method text check (payment_method in ('cash', 'transfer')),
  paid_at timestamptz,
  received_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint seat_bookings_time_order check (ends_at > starts_at),
  constraint seat_bookings_paid_fields check (
    (status = 'approved') = (paid_at is not null and payment_method is not null)
  )
);
comment on table public.seat_bookings is 'One seat in a shared space, booked by one person. Written only through create_seat_booking and mark_invoice_paid.';

create index seat_bookings_space_time_idx on public.seat_bookings (shared_space_id, starts_at, ends_at);
create index seat_bookings_booked_by_idx on public.seat_bookings (booked_by);
create index seat_bookings_received_by_idx on public.seat_bookings (received_by);

alter table public.seat_bookings enable row level security;
revoke all on public.seat_bookings from anon;
grant select, insert, update, delete on public.seat_bookings to authenticated;

-- A person sees their own bookings. Admin and reception see all. Only an admin can write directly;
-- everyone else goes through the functions below.
create policy seat_bookings_select on public.seat_bookings
  for select to authenticated
  using (
    booked_by = (select private.current_profile_id())
    or (select private.has_role('admin', 'receptionist'))
  );
create policy seat_bookings_admin on public.seat_bookings
  for all to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

create trigger audit_seat_bookings
  after insert or update or delete on public.seat_bookings
  for each row execute function private.audit_row();

-- ---------------------------------------------------------------- payments can belong to a seat booking
alter table public.payments alter column booking_id drop not null;
alter table public.payments add column seat_booking_id uuid references public.seat_bookings (id);
alter table public.payments
  add constraint payments_one_booking check ((booking_id is null) <> (seat_booking_id is null));
create index payments_seat_booking_idx on public.payments (seat_booking_id);

alter table public.payments drop constraint payments_method_check;
alter table public.payments
  add constraint payments_method_check check (method in ('online', 'cash', 'transfer'));

create policy payments_select_seat on public.payments
  for select to authenticated
  using (
    exists (
      select 1 from public.seat_bookings sb
      where sb.id = payments.seat_booking_id and sb.booked_by = (select private.current_profile_id())
    )
  );

-- ---------------------------------------------------------------- helpers (private)

-- The time range of a booking. Errors are short codes the web app turns into a sentence.
create or replace function private.seat_range(s public.shared_spaces, p_period text, p_date date, p_start_hour integer, p_qty integer)
returns tstzrange
language plpgsql
stable
set search_path to ''
as $$
declare
  tz constant text := 'Africa/Tripoli';
  v_start timestamptz;
  v_end timestamptz;
  v_opens time := coalesce(s.opens_at, time '00:00');
  v_closes time := coalesce(s.closes_at, time '24:00');
  v_open_min integer := extract(hour from coalesce(s.opens_at, time '00:00'))::int * 60 + extract(minute from coalesce(s.opens_at, time '00:00'))::int;
  v_close_min integer := case when s.closes_at is null then 1440 else extract(hour from s.closes_at)::int * 60 + extract(minute from s.closes_at)::int end;
begin
  if p_date is null or p_qty is null or p_qty < 1 then
    raise exception 'invalid_quantity' using errcode = 'check_violation';
  end if;

  if p_period = 'hour' then
    if p_qty > 8 or p_start_hour is null or p_start_hour < 0 or p_start_hour > 23 then
      raise exception 'invalid_quantity' using errcode = 'check_violation';
    end if;
    if p_start_hour * 60 < v_open_min or (p_start_hour + p_qty) * 60 > v_close_min then
      raise exception 'outside_hours' using errcode = 'check_violation';
    end if;
    v_start := (p_date + make_interval(hours => p_start_hour)) at time zone tz;
    v_end := v_start + make_interval(hours => p_qty);
    if v_start < now() then
      raise exception 'in_the_past' using errcode = 'check_violation';
    end if;
  elsif p_period = 'day' then
    if p_qty > 31 then
      raise exception 'invalid_quantity' using errcode = 'check_violation';
    end if;
    v_start := (p_date + v_opens) at time zone tz;
    v_end := ((p_date + (p_qty - 1)) + v_closes) at time zone tz;
    if v_end <= now() then
      raise exception 'in_the_past' using errcode = 'check_violation';
    end if;
  elsif p_period = 'month' then
    if p_qty > 6 then
      raise exception 'invalid_quantity' using errcode = 'check_violation';
    end if;
    v_start := (p_date + v_opens) at time zone tz;
    v_end := (((p_date + make_interval(months => p_qty))::date - 1) + v_closes) at time zone tz;
    if v_end <= now() then
      raise exception 'in_the_past' using errcode = 'check_violation';
    end if;
  else
    raise exception 'invalid_quantity' using errcode = 'check_violation';
  end if;

  return tstzrange(v_start, v_end, '[)');
end $$;

-- The most seats in use at the same moment inside a time range. Unpaid invoices count only while their hold lasts.
create or replace function private.seat_peak(p_space uuid, p_range tstzrange)
returns integer
language sql
stable
set search_path to ''
as $$
  with act as (
    select tstzrange(b.starts_at, b.ends_at, '[)') as r
    from public.seat_bookings b
    where b.shared_space_id = p_space
      and (b.status = 'approved' or (b.status = 'pending_payment' and b.hold_expires_at > now()))
      and tstzrange(b.starts_at, b.ends_at, '[)') && p_range
  ),
  pts as (select greatest(lower(r), lower(p_range)) as t from act)
  select coalesce(max((select count(*) from act a where a.r @> pts.t)), 0)::integer from pts
$$;

create or replace function private.new_invoice_no()
returns text
language plpgsql
volatile
set search_path to ''
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  s text;
  i integer;
begin
  loop
    s := '';
    for i in 1..6 loop
      s := s || substr(chars, 1 + floor(random() * 32)::integer, 1);
    end loop;
    exit when not exists (select 1 from public.seat_bookings where invoice_no = s);
  end loop;
  return s;
end $$;

-- The person asking: signed in, with an active profile
create or replace function private.active_profile()
returns uuid
language plpgsql
stable
security definer
set search_path to ''
as $$
declare v uuid;
begin
  select id into v from public.profiles where auth_user_id = (select auth.uid()) and is_active;
  if v is null then
    raise exception 'not_signed_in' using errcode = '28000';
  end if;
  return v;
end $$;

-- ---------------------------------------------------------------- functions the web app calls

-- Price and free seats for a choice, without saving anything. Always returns; a problem comes back as "error".
create or replace function public.quote_seat_booking(p_space uuid, p_period text, p_date date, p_start_hour integer, p_quantity integer)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  s public.shared_spaces;
  v_range tstzrange;
  v_unit numeric;
begin
  perform private.active_profile();
  select * into s from public.shared_spaces where id = p_space and active;
  if not found then
    return jsonb_build_object('error', 'space_not_found');
  end if;
  v_unit := case p_period when 'hour' then s.price_hour when 'day' then s.price_day when 'month' then s.price_month end;
  if v_unit is null then
    return jsonb_build_object('error', 'period_not_offered');
  end if;
  v_range := private.seat_range(s, p_period, p_date, p_start_hour, p_quantity);
  return jsonb_build_object(
    'starts_at', lower(v_range),
    'ends_at', upper(v_range),
    'total', round(v_unit * p_quantity, 3),
    'free_seats', greatest(s.seat_count - private.seat_peak(p_space, v_range), 0),
    'booking_open', s.booking_open
  );
exception
  when check_violation then
    return jsonb_build_object('error', sqlerrm);
end $$;

-- Book one seat. Saves it with an invoice number and holds the seat for 24 hours.
create or replace function public.create_seat_booking(p_space uuid, p_period text, p_date date, p_start_hour integer, p_quantity integer)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := private.active_profile();
  s public.shared_spaces;
  v_range tstzrange;
  v_unit numeric;
  b public.seat_bookings;
begin
  -- Lock the space: two people booking the last seat at the same moment are handled one after the other
  select * into s from public.shared_spaces where id = p_space and active for update;
  if not found then
    raise exception 'space_not_found' using errcode = 'check_violation';
  end if;
  if not s.booking_open then
    raise exception 'booking_closed' using errcode = 'check_violation';
  end if;
  v_unit := case p_period when 'hour' then s.price_hour when 'day' then s.price_day when 'month' then s.price_month end;
  if v_unit is null then
    raise exception 'period_not_offered' using errcode = 'check_violation';
  end if;

  v_range := private.seat_range(s, p_period, p_date, p_start_hour, p_quantity);
  if private.seat_peak(p_space, v_range) >= s.seat_count then
    raise exception 'no_seats' using errcode = 'check_violation';
  end if;

  insert into public.seat_bookings (
    shared_space_id, booked_by, period, quantity, starts_at, ends_at, total_amount, invoice_no, hold_expires_at
  ) values (
    p_space, v_me, p_period, p_quantity, lower(v_range), upper(v_range),
    round(v_unit * p_quantity, 3), private.new_invoice_no(), now() + interval '24 hours'
  ) returning * into b;

  return jsonb_build_object(
    'id', b.id,
    'invoice_no', b.invoice_no,
    'total', b.total_amount,
    'starts_at', b.starts_at,
    'ends_at', b.ends_at,
    'hold_expires_at', b.hold_expires_at
  );
end $$;

-- A person cancels their own unpaid invoice (the seat is free again at once)
create or replace function public.cancel_seat_booking(p_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := private.active_profile();
  b public.seat_bookings;
begin
  select * into b from public.seat_bookings where id = p_id for update;
  if not found or (b.booked_by <> v_me and not private.has_role('admin')) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if b.status <> 'pending_payment' then
    raise exception 'not_pending' using errcode = 'check_violation';
  end if;
  update public.seat_bookings set status = 'cancelled' where id = p_id;
end $$;

-- Desk: look an invoice up by its number before taking the money
create or replace function public.lookup_invoice(p_invoice text)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  b public.seat_bookings;
  v_result jsonb;
begin
  if not private.has_role('admin', 'receptionist') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into b from public.seat_bookings where invoice_no = upper(regexp_replace(coalesce(p_invoice, ''), '[^A-Za-z0-9]', '', 'g'));
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  select jsonb_build_object(
    'id', b.id,
    'invoice_no', b.invoice_no,
    'status', b.status,
    'expired', b.status = 'pending_payment' and b.hold_expires_at <= now(),
    'total', b.total_amount,
    'period', b.period,
    'quantity', b.quantity,
    'starts_at', b.starts_at,
    'ends_at', b.ends_at,
    'hold_expires_at', b.hold_expires_at,
    'payment_method', b.payment_method,
    'paid_at', b.paid_at,
    'space', (select name from public.shared_spaces where id = b.shared_space_id),
    'person', (select full_name from public.profiles where id = b.booked_by),
    'phone_last3', (select right(phone, 3) from public.profiles where id = b.booked_by)
  ) into v_result;
  return v_result;
end $$;

-- Desk: the person paid. Approves the booking and records the payment.
create or replace function public.mark_invoice_paid(p_invoice text, p_method text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_staff uuid;
  b public.seat_bookings;
  s public.shared_spaces;
begin
  if not private.has_role('admin', 'receptionist') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_method not in ('cash', 'transfer') then
    raise exception 'invalid_method' using errcode = 'check_violation';
  end if;
  select id into v_staff from public.profiles where auth_user_id = (select auth.uid());

  select * into b from public.seat_bookings
  where invoice_no = upper(regexp_replace(coalesce(p_invoice, ''), '[^A-Za-z0-9]', '', 'g')) for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if b.status = 'approved' then
    raise exception 'already_paid' using errcode = 'check_violation';
  end if;
  if b.status = 'cancelled' then
    raise exception 'cancelled' using errcode = 'check_violation';
  end if;

  -- The hold ran out: the seat may have gone to someone else in the meantime
  if b.hold_expires_at <= now() then
    select * into s from public.shared_spaces where id = b.shared_space_id for update;
    if private.seat_peak(b.shared_space_id, tstzrange(b.starts_at, b.ends_at, '[)')) >= s.seat_count then
      raise exception 'no_seats' using errcode = 'check_violation';
    end if;
  end if;

  update public.seat_bookings
  set status = 'approved', payment_method = p_method, paid_at = now(), received_by = v_staff
  where id = b.id;

  insert into public.payments (seat_booking_id, method, amount, status, received_by)
  values (b.id, p_method, b.total_amount, 'paid', v_staff);

  return jsonb_build_object('invoice_no', b.invoice_no, 'total', b.total_amount, 'method', p_method);
end $$;

-- Who can call what: signed-in people only, never visitors
revoke execute on function public.quote_seat_booking(uuid, text, date, integer, integer) from public, anon;
revoke execute on function public.create_seat_booking(uuid, text, date, integer, integer) from public, anon;
revoke execute on function public.cancel_seat_booking(uuid) from public, anon;
revoke execute on function public.lookup_invoice(text) from public, anon;
revoke execute on function public.mark_invoice_paid(text, text) from public, anon;
grant execute on function public.quote_seat_booking(uuid, text, date, integer, integer) to authenticated;
grant execute on function public.create_seat_booking(uuid, text, date, integer, integer) to authenticated;
grant execute on function public.cancel_seat_booking(uuid) to authenticated;
grant execute on function public.lookup_invoice(text) to authenticated;
grant execute on function public.mark_invoice_paid(text, text) to authenticated;

-- The helpers are only called from inside the functions above, never straight from the app
revoke all on function private.seat_range(public.shared_spaces, text, date, integer, integer) from public, anon, authenticated;
revoke all on function private.seat_peak(uuid, tstzrange) from public, anon, authenticated;
revoke all on function private.new_invoice_no() from public, anon, authenticated;
revoke all on function private.active_profile() from public, anon, authenticated;
