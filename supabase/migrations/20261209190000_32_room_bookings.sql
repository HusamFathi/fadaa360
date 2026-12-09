-- 32: room and meeting-room bookings for verified organizations, paid at the desk with an invoice number.
--
-- One request = one invoice = one booking row per day (each day has its own hours).
-- The invoice holds all its days for 24 hours. The desk enters the invoice number in mark_invoice_paid(),
-- and every day of it becomes approved at once. Prices: hours x hourly price, never more than the full-day price.
-- The existing bookings table already stops two bookings overlapping (exclusion constraint + bookings_guard).

-- ---------------------------------------------------------------- the invoice
create table public.room_invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations (id),
  booked_by uuid not null references public.profiles (id),
  invoice_no text not null unique check (invoice_no ~ '^[A-HJ-NP-Z2-9]{6}$'),
  total_amount numeric(12, 3) not null check (total_amount >= 0),
  status text not null default 'pending_payment' check (status in ('pending_payment', 'approved', 'cancelled')),
  hold_expires_at timestamptz not null,
  payment_method text check (payment_method in ('cash', 'transfer')),
  paid_at timestamptz,
  received_by uuid references public.profiles (id),
  created_at timestamptz not null default now(),
  constraint room_invoices_paid_fields check (
    (status = 'approved') = (paid_at is not null and payment_method is not null)
  )
);
comment on table public.room_invoices is 'One invoice for the days an organization booked in a room. Written only through create_room_booking and mark_invoice_paid.';
create index room_invoices_org_idx on public.room_invoices (org_id);
create index room_invoices_booked_by_idx on public.room_invoices (booked_by);
create index room_invoices_received_by_idx on public.room_invoices (received_by);

alter table public.room_invoices enable row level security;
revoke all on public.room_invoices from anon;
grant select, insert, update, delete on public.room_invoices to authenticated;

create policy room_invoices_select on public.room_invoices
  for select to authenticated
  using (
    booked_by = (select private.current_profile_id())
    or (select private.is_org_member(room_invoices.org_id))
    or (select private.has_role('admin', 'receptionist'))
  );
create policy room_invoices_admin on public.room_invoices
  for all to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

create trigger audit_room_invoices
  after insert or update or delete on public.room_invoices
  for each row execute function private.audit_row();

-- ---------------------------------------------------------------- bookings and payments know about the invoice
alter table public.bookings add column invoice_id uuid references public.room_invoices (id);
create index bookings_invoice_idx on public.bookings (invoice_id);

alter table public.bookings drop constraint bookings_payment_method_check;
alter table public.bookings
  add constraint bookings_payment_method_check check (payment_method in ('online', 'cash', 'transfer', 'free'));

alter table public.payments add column room_invoice_id uuid references public.room_invoices (id);
create index payments_room_invoice_idx on public.payments (room_invoice_id);
alter table public.payments drop constraint payments_one_booking;
alter table public.payments
  add constraint payments_one_booking check (num_nonnulls(booking_id, seat_booking_id, room_invoice_id) = 1);

create policy payments_select_room on public.payments
  for select to authenticated
  using (
    exists (
      select 1 from public.room_invoices ri
      where ri.id = payments.room_invoice_id and (select private.is_org_member(ri.org_id))
    )
  );

-- ---------------------------------------------------------------- helpers (private)

-- Invoice numbers are unique across seat and room invoices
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
    exit when not exists (select 1 from public.seat_bookings where invoice_no = s)
      and not exists (select 1 from public.room_invoices where invoice_no = s);
  end loop;
  return s;
end $$;

-- Unpaid invoices whose 24 hours ran out free their days (no cron needed: this runs before every new booking)
create or replace function private.sweep_room_holds()
returns void
language sql
volatile
security definer
set search_path to ''
as $$
  with dead as (
    update public.room_invoices set status = 'cancelled'
    where status = 'pending_payment' and hold_expires_at <= now()
    returning id
  )
  update public.bookings set status = 'cancelled'
  where invoice_id in (select id from dead) and status = 'pending_payment';
$$;

-- Price of one day: hours x hourly price, never more than the full-day price. No hourly price = the day price.
create or replace function private.room_day_price(p_space uuid, p_hours integer)
returns numeric
language sql
stable
set search_path to ''
as $$
  with p as (
    select
      (select amount from public.space_prices
        where space_id = p_space and period = 'hour' and valid_from <= current_date and (valid_to is null or valid_to >= current_date)
        order by valid_from desc limit 1) as hourly,
      (select amount from public.space_prices
        where space_id = p_space and period = 'day' and valid_from <= current_date and (valid_to is null or valid_to >= current_date)
        order by valid_from desc limit 1) as daily
  )
  select case
    when hourly is null and daily is null then null
    when hourly is null then daily
    when daily is null then round(hourly * p_hours, 3)
    else least(round(hourly * p_hours, 3), daily)
  end from p
$$;

-- Check every requested day and price it. Each day comes back with an "error" (or null if it is fine).
-- p_days = [{"date": "2026-12-20", "from": 9, "to": 13}, ...]  (whole hours, Tripoli time)
create or replace function private.room_plan(s public.spaces, p_days jsonb)
returns jsonb
language plpgsql
stable
set search_path to ''
as $$
declare
  tz constant text := 'Africa/Tripoli';
  el jsonb;
  d date;
  f integer;
  t integer;
  hrs integer;
  amt numeric;
  err text;
  v_start timestamptz;
  v_end timestamptz;
  v_open integer := case when s.opens_at is null then 0 else extract(hour from s.opens_at)::int * 60 + extract(minute from s.opens_at)::int end;
  v_close integer := case when s.closes_at is null then 1440 else extract(hour from s.closes_at)::int * 60 + extract(minute from s.closes_at)::int end;
  v_min integer := coalesce(s.min_hours_per_day, 1);
  v_out jsonb := '[]'::jsonb;
  v_total numeric := 0;
  v_seen date[] := '{}';
begin
  if jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) = 0 or jsonb_array_length(p_days) > 31 then
    raise exception 'invalid_days' using errcode = 'check_violation';
  end if;

  for el in select value from jsonb_array_elements(p_days) loop
    d := (el ->> 'date')::date;
    f := (el ->> 'from')::integer;
    t := (el ->> 'to')::integer;
    if d is null or f is null or t is null then
      raise exception 'invalid_days' using errcode = 'check_violation';
    end if;
    hrs := t - f;
    err := null;
    amt := null;
    v_start := (d + make_interval(hours => f)) at time zone tz;
    v_end := (d + make_interval(hours => t)) at time zone tz;

    if d = any (v_seen) then
      err := 'duplicate_day';
    elsif f < 0 or t > 24 or t <= f then
      err := 'invalid_days';
    elsif hrs < v_min then
      err := 'too_short';
    elsif f * 60 < v_open or t * 60 > v_close then
      err := 'outside_hours';
    elsif v_start < now() then
      err := 'in_the_past';
    else
      amt := private.room_day_price(s.id, hrs);
      if amt is null then
        err := 'no_price';
      elsif exists (
        select 1
        from public.bookings b
        join public.spaces x on x.id = b.space_id
        where (b.status = 'approved'
               or (b.status in ('pending_payment', 'pending_approval') and coalesce(b.hold_expires_at, 'infinity'::timestamptz) > now()))
          and tstzrange(b.starts_at, b.ends_at, '[)') && tstzrange(v_start, v_end, '[)')
          and (b.space_id = s.id or b.space_id = s.parent_id or x.parent_id = s.id)
      ) then
        err := 'taken';
      end if;
    end if;

    v_seen := v_seen || d;
    v_out := v_out || jsonb_build_object(
      'date', d, 'from', f, 'to', t, 'hours', hrs, 'amount', amt,
      'starts_at', v_start, 'ends_at', v_end, 'error', err
    );
    if err is null then
      v_total := v_total + amt;
    end if;
  end loop;

  return jsonb_build_object('days', v_out, 'total', v_total);
end $$;

-- ---------------------------------------------------------------- functions the web app calls

-- Price and availability of a request, saving nothing
create or replace function public.quote_room_booking(p_space uuid, p_days jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  s public.spaces;
begin
  perform private.active_profile();
  select * into s from public.spaces where id = p_space and active;
  if not found then
    return jsonb_build_object('error', 'space_not_found');
  end if;
  if s.rentable_to = 'individual' then
    return jsonb_build_object('error', 'not_for_orgs');
  end if;
  return private.room_plan(s, p_days);
exception
  when check_violation or invalid_text_representation or invalid_datetime_format or datetime_field_overflow or numeric_value_out_of_range then
    return jsonb_build_object('error', 'invalid_days');
end $$;

-- Book a room for an organization. Saves one booking per day under one invoice and holds them for 24 hours.
create or replace function public.create_room_booking(p_space uuid, p_org uuid, p_days jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := private.active_profile();
  s public.spaces;
  v_org_status text;
  v_plan jsonb;
  v_bad jsonb;
  v_day jsonb;
  v_invoice public.room_invoices;
begin
  if not private.is_org_member(p_org) then
    raise exception 'not_member' using errcode = '42501';
  end if;
  select status into v_org_status from public.organizations where id = p_org;
  if v_org_status is distinct from 'verified' then
    raise exception 'org_not_verified' using errcode = 'check_violation';
  end if;

  select * into s from public.spaces where id = p_space and active;
  if not found then
    raise exception 'space_not_found' using errcode = 'check_violation';
  end if;
  if s.rentable_to = 'individual' then
    raise exception 'not_for_orgs' using errcode = 'check_violation';
  end if;

  -- Free the days of invoices nobody paid, then check the request
  perform private.sweep_room_holds();
  v_plan := private.room_plan(s, p_days);
  select d into v_bad from jsonb_array_elements(v_plan -> 'days') d where d ->> 'error' is not null limit 1;
  if v_bad is not null then
    raise exception '%', v_bad ->> 'error' using errcode = 'check_violation', detail = v_bad ->> 'date';
  end if;

  insert into public.room_invoices (org_id, booked_by, invoice_no, total_amount, hold_expires_at)
  values (p_org, v_me, private.new_invoice_no(), (v_plan ->> 'total')::numeric, now() + interval '24 hours')
  returning * into v_invoice;

  for v_day in select value from jsonb_array_elements(v_plan -> 'days') loop
    begin
      insert into public.bookings (
        space_id, booked_by, org_id, starts_at, ends_at, total_amount, payment_method, status, hold_expires_at, invoice_id
      ) values (
        p_space, v_me, p_org, (v_day ->> 'starts_at')::timestamptz, (v_day ->> 'ends_at')::timestamptz,
        (v_day ->> 'amount')::numeric, 'cash', 'pending_payment', v_invoice.hold_expires_at, v_invoice.id
      );
    exception
      when exclusion_violation then
        raise exception 'taken' using errcode = 'check_violation', detail = v_day ->> 'date';
    end;
  end loop;

  return jsonb_build_object(
    'id', v_invoice.id,
    'invoice_no', v_invoice.invoice_no,
    'total', v_invoice.total_amount,
    'hold_expires_at', v_invoice.hold_expires_at,
    'days', v_plan -> 'days'
  );
end $$;

-- Cancel an unpaid invoice: the person who booked, the organization's owner or an admin
create or replace function public.cancel_room_invoice(p_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_me uuid := private.active_profile();
  ri public.room_invoices;
begin
  select * into ri from public.room_invoices where id = p_id for update;
  if not found or not (ri.booked_by = v_me or private.is_org_owner(ri.org_id) or private.has_role('admin')) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if ri.status <> 'pending_payment' then
    raise exception 'not_pending' using errcode = 'check_violation';
  end if;
  update public.room_invoices set status = 'cancelled' where id = p_id;
  update public.bookings set status = 'cancelled' where invoice_id = p_id and status = 'pending_payment';
end $$;

-- ---------------------------------------------------------------- desk: one screen for seat and room invoices

create or replace function public.lookup_invoice(p_invoice text)
returns jsonb
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_no text := upper(regexp_replace(coalesce(p_invoice, ''), '[^A-Za-z0-9]', '', 'g'));
  b public.seat_bookings;
  ri public.room_invoices;
begin
  if not private.has_role('admin', 'receptionist') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into b from public.seat_bookings where invoice_no = v_no;
  if found then
    return jsonb_build_object(
      'kind', 'seat',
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
      'phone_last3', (select right(phone, 3) from public.profiles where id = b.booked_by),
      'org', null,
      'days', null
    );
  end if;

  select * into ri from public.room_invoices where invoice_no = v_no;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  return jsonb_build_object(
    'kind', 'room',
    'id', ri.id,
    'invoice_no', ri.invoice_no,
    'status', ri.status,
    'expired', ri.status = 'pending_payment' and ri.hold_expires_at <= now(),
    'total', ri.total_amount,
    'period', null,
    'quantity', (select count(*) from public.bookings where invoice_id = ri.id),
    'starts_at', (select min(starts_at) from public.bookings where invoice_id = ri.id),
    'ends_at', (select max(ends_at) from public.bookings where invoice_id = ri.id),
    'hold_expires_at', ri.hold_expires_at,
    'payment_method', ri.payment_method,
    'paid_at', ri.paid_at,
    'space', (select string_agg(distinct sp.name, ', ') from public.bookings bk join public.spaces sp on sp.id = bk.space_id where bk.invoice_id = ri.id),
    'person', (select full_name from public.profiles where id = ri.booked_by),
    'phone_last3', (select right(phone, 3) from public.profiles where id = ri.booked_by),
    'org', (select name from public.organizations where id = ri.org_id),
    'days', (select jsonb_agg(jsonb_build_object('starts_at', bk.starts_at, 'ends_at', bk.ends_at, 'amount', bk.total_amount) order by bk.starts_at)
             from public.bookings bk where bk.invoice_id = ri.id)
  );
end $$;

create or replace function public.mark_invoice_paid(p_invoice text, p_method text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_no text := upper(regexp_replace(coalesce(p_invoice, ''), '[^A-Za-z0-9]', '', 'g'));
  v_staff uuid;
  b public.seat_bookings;
  s public.shared_spaces;
  ri public.room_invoices;
begin
  if not private.has_role('admin', 'receptionist') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_method not in ('cash', 'transfer') then
    raise exception 'invalid_method' using errcode = 'check_violation';
  end if;
  select id into v_staff from public.profiles where auth_user_id = (select auth.uid());

  select * into b from public.seat_bookings where invoice_no = v_no for update;
  if found then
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
  end if;

  select * into ri from public.room_invoices where invoice_no = v_no for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if ri.status = 'approved' then
    raise exception 'already_paid' using errcode = 'check_violation';
  end if;
  -- Cancelled by the person, or released after 24 hours and possibly booked by someone else
  if ri.status = 'cancelled' then
    raise exception 'cancelled' using errcode = 'check_violation';
  end if;
  -- An expired invoice nobody released yet still holds its days, so it can be paid

  update public.room_invoices
  set status = 'approved', payment_method = p_method, paid_at = now(), received_by = v_staff
  where id = ri.id;
  update public.bookings set status = 'approved', payment_method = p_method
  where invoice_id = ri.id and status = 'pending_payment';
  insert into public.payments (room_invoice_id, method, amount, status, received_by)
  values (ri.id, p_method, ri.total_amount, 'paid', v_staff);
  return jsonb_build_object('invoice_no', ri.invoice_no, 'total', ri.total_amount, 'method', p_method);
end $$;

-- ---------------------------------------------------------------- who can call what
revoke execute on function public.quote_room_booking(uuid, jsonb) from public, anon;
revoke execute on function public.create_room_booking(uuid, uuid, jsonb) from public, anon;
revoke execute on function public.cancel_room_invoice(uuid) from public, anon;
grant execute on function public.quote_room_booking(uuid, jsonb) to authenticated;
grant execute on function public.create_room_booking(uuid, uuid, jsonb) to authenticated;
grant execute on function public.cancel_room_invoice(uuid) to authenticated;

-- lookup_invoice and mark_invoice_paid keep the grants they already had; the helpers are never called from the app
revoke all on function private.sweep_room_holds() from public, anon, authenticated;
revoke all on function private.room_day_price(uuid, integer) from public, anon, authenticated;
revoke all on function private.room_plan(public.spaces, jsonb) from public, anon, authenticated;
revoke all on function private.new_invoice_no() from public, anon, authenticated;
