-- 34: pay a seat or room invoice online through the Dafa gateway.
--
-- Flow: the person opens "My bookings" -> the dafa-pay Edge Function starts a Dafa payment for the invoice's
-- own amount (read here, never taken from the browser) and saves it in online_payments -> the person confirms
-- with the OTP (or pays on the bank-card page) -> the function asks Dafa for the transaction and, only when Dafa
-- says it is paid for exactly this amount, calls finalize_online_payment(), which approves the invoice and
-- records the payment. The Dafa webhook (dafa-webhook) ends in the same call, so it can arrive any number of times.
--
-- Nothing here is reachable from the browser: the table has no policies and the function is for the service role only.

-- ---------------------------------------------------------------- invoices can be paid online
alter table public.seat_bookings drop constraint seat_bookings_payment_method_check;
alter table public.seat_bookings
  add constraint seat_bookings_payment_method_check check (payment_method in ('cash', 'transfer', 'online'));

alter table public.room_invoices drop constraint room_invoices_payment_method_check;
alter table public.room_invoices
  add constraint room_invoices_payment_method_check check (payment_method in ('cash', 'transfer', 'online'));

-- ---------------------------------------------------------------- the Dafa transactions
create table public.online_payments (
  id uuid primary key default gen_random_uuid(),
  dafa_id text not null unique,
  seat_booking_id uuid references public.seat_bookings (id),
  room_invoice_id uuid references public.room_invoices (id),
  provider text not null check (provider in ('sadad', 'edfali', 'mobicash', 'moamalat', 'yussor-pay', 'masrafi-pay', 'sahara-pay')),
  amount numeric(12, 3) not null check (amount > 0),
  status text not null default 'initiated' check (status in ('initiated', 'paid')),
  created_by uuid not null references public.profiles (id),
  is_test boolean not null,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  constraint online_payments_one_invoice check (num_nonnulls(seat_booking_id, room_invoice_id) = 1)
);
comment on table public.online_payments is 'One Dafa payment attempt for an invoice. Written only by the dafa-pay and dafa-webhook Edge Functions (service role).';
create index online_payments_seat_idx on public.online_payments (seat_booking_id);
create index online_payments_room_idx on public.online_payments (room_invoice_id);
create index online_payments_created_by_idx on public.online_payments (created_by);

alter table public.online_payments enable row level security;
revoke all on public.online_payments from anon, authenticated;
grant all on public.online_payments to service_role;

-- ---------------------------------------------------------------- settle an invoice after Dafa confirmed the money
-- Called by the Edge Functions only, and only after Dafa returned is_paid = true for this transaction.
-- Safe to call again: a second call changes nothing. The money is always recorded in payments; the answer says
-- what happened to the invoice:
--   approved      the invoice is now paid
--   already_done  this transaction was settled before
--   already_paid  the desk had marked the invoice paid first (the person paid twice: needs a refund)
--   cancelled     the invoice was cancelled or released before the money arrived (needs a refund or a new booking)
--   no_seats      the hold ran out and the seat went to someone else (needs a refund)
create or replace function public.finalize_online_payment(p_dafa_id text)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  op public.online_payments;
  b public.seat_bookings;
  s public.shared_spaces;
  ri public.room_invoices;
  v_result text;
begin
  select * into op from public.online_payments where dafa_id = p_dafa_id for update;
  if not found then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if op.status = 'paid' then
    return jsonb_build_object('result', 'already_done');
  end if;

  if op.seat_booking_id is not null then
    select * into b from public.seat_bookings where id = op.seat_booking_id for update;
    if b.total_amount <> op.amount then
      raise exception 'amount_mismatch' using errcode = 'check_violation';
    end if;
    if b.status = 'approved' then
      v_result := 'already_paid';
    elsif b.status = 'cancelled' then
      v_result := 'cancelled';
    else
      v_result := 'approved';
      -- The hold ran out: the seat may have gone to someone else in the meantime
      if b.hold_expires_at <= now() then
        select * into s from public.shared_spaces where id = b.shared_space_id for update;
        if private.seat_peak(b.shared_space_id, tstzrange(b.starts_at, b.ends_at, '[)')) >= s.seat_count then
          v_result := 'no_seats';
        end if;
      end if;
    end if;
    if v_result = 'approved' then
      update public.seat_bookings
      set status = 'approved', payment_method = 'online', paid_at = now()
      where id = b.id;
    end if;
    insert into public.payments (seat_booking_id, method, amount, status, provider_ref)
    values (b.id, 'online', op.amount, 'paid', op.dafa_id);
  else
    select * into ri from public.room_invoices where id = op.room_invoice_id for update;
    if ri.total_amount <> op.amount then
      raise exception 'amount_mismatch' using errcode = 'check_violation';
    end if;
    if ri.status = 'approved' then
      v_result := 'already_paid';
    elsif ri.status = 'cancelled' then
      v_result := 'cancelled';
    else
      -- Like the desk: an expired invoice nobody released yet still holds its days, so it can be paid
      v_result := 'approved';
      update public.room_invoices
      set status = 'approved', payment_method = 'online', paid_at = now()
      where id = ri.id;
      update public.bookings set status = 'approved', payment_method = 'online'
      where invoice_id = ri.id and status = 'pending_payment';
    end if;
    insert into public.payments (room_invoice_id, method, amount, status, provider_ref)
    values (ri.id, 'online', op.amount, 'paid', op.dafa_id);
  end if;

  update public.online_payments set status = 'paid', paid_at = now() where id = op.id;
  return jsonb_build_object('result', v_result);
end $$;

revoke execute on function public.finalize_online_payment(text) from public, anon, authenticated;
grant execute on function public.finalize_online_payment(text) to service_role;
