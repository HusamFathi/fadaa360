-- DEMO DATA for every current table, to look at the admin Overview, Users and Spaces pages filled.
-- Every demo row has "(demo)" in its name (people, organizations, rooms, shared spaces, programs).
-- Rows in the other tables are linked to those, so supabase/seed-demo-remove.sql removes everything.
--
-- It runs with the audit and guard triggers switched off for this one transaction, so it does NOT
-- write rows into audit_log (those rows can never be deleted). All demo people have no login (they
-- appear under "No account"), because logins live in Supabase Auth.

begin;
set local session_replication_role = replica;

-- 1. People: 60 users spread over about 7 weeks, 3 of them suspended
insert into public.profiles (full_name, phone, email, gender, age_group, city, is_active, created_at)
select
  names.f[1 + n % 20] || ' ' || names.l[1 + (n * 7) % 12] || ' (demo)',
  '+21891' || lpad((2000000 + n)::text, 7, '0'),
  case when n % 3 = 0 then 'demo.user' || n || '@example.com' end,
  case when (1 + n % 20) <= 10 then 'male' else 'female' end,
  (array['18-24', '25-34', '35-44', '45+'])[1 + (n * 3) % 4],
  (array['Benghazi', 'Benghazi', 'Tripoli', 'Misrata', 'Derna', 'Tobruk'])[1 + n % 6],
  n % 20 <> 0,
  now() - (n * interval '21 hours') - (n % 5) * interval '37 minutes'
from generate_series(1, 60) n
cross join lateral (select
  array['محمد','أحمد','علي','عمر','خالد','يوسف','إبراهيم','سالم','مصطفى','حسين','فاطمة','مريم','عائشة','خديجة','نور','سارة','هدى','ليلى','أسماء','رنا'] as f,
  array['العبيدي','الورفلي','الشريف','المصراتي','الزوي','الفيتوري','بوزيد','الهوني','الساعدي','المسماري','التواتي','الشلماني'] as l
) names;

create temp table dp on commit drop as
select id, created_at, row_number() over (order by phone) as rn
from public.profiles where full_name like '%(demo)';

-- 2. Consents: one per person
insert into public.consents (profile_id, text_version, channel, given_at)
select id, 'v1.0',
  case when rn % 7 = 0 then 'import' when rn % 11 = 0 then 'desk' else 'web' end,
  created_at
from dp;

-- 3. Organizations: 8 (5 verified, 2 pending, 1 rejected)
with o(n, name, status) as (values
  (1, 'مبادرة الأمل للشباب', 'verified'),
  (2, 'جمعية نور للتنمية', 'verified'),
  (3, 'منظمة بنغازي الخضراء', 'verified'),
  (4, 'مركز ريادة', 'verified'),
  (5, 'رواد التعليم', 'pending'),
  (6, 'فريق تطوع بنغازي', 'pending'),
  (7, 'شبكة المرأة والعمل', 'rejected'),
  (8, 'مؤسسة غد أفضل', 'verified')
)
insert into public.organizations (name, status, created_by, verified_by, created_at)
select o.name || ' (demo)', o.status, dp.id,
  case when o.status = 'pending' then null
       else (select id from public.profiles where is_team_member and team_role = 'admin' limit 1) end,
  now() - o.n * interval '3 days'
from o join dp on dp.rn = o.n;

create temp table dorg on commit drop as
select id, created_by, status, row_number() over (order by created_at desc) as rn
from public.organizations where name like '%(demo)';

-- 4. Organization members: the owner plus 3 members each (one still only invited)
insert into public.org_members (org_id, profile_id, role, status)
select o.id, o.created_by, 'owner', 'active' from dorg o
union all
select o.id, dp.id, 'member', case when k = 0 then 'invited' else 'active' end
from dorg o
cross join generate_series(0, 2) k
join dp on dp.rn = 10 + o.rn * 3 + k;

-- 5. Rooms and meeting rooms for organizations (the last one is switched off but has bookings)
with r(name, kind, floor, desk, desktop, cozy, outdoor, chair, amenities, opens, closes, minh, hourly, daily, active) as (values
  ('قاعة التدريب أ', 'room', 1, 20, 0, 0, 0, 10, array['whiteboard','projector','screen','wifi','ac','power'], '08:00', '20:00', 2, 40, 300, true),
  ('قاعة التدريب ب', 'room', 1, 12, 0, 0, 0, 8, array['whiteboard','projector','wifi','ac','power'], '08:00', '20:00', 2, 30, 220, true),
  ('قاعة الاجتماعات 1', 'meeting_room', 0, 0, 0, 0, 0, 8, array['screen','video_conf','wifi','ac'], '09:00', '17:00', 1, 25, 150, true),
  ('قاعة الاجتماعات 2', 'meeting_room', 2, 0, 0, 0, 0, 6, array['screen','wifi','ac','coffee_break'], '09:00', '17:00', 1, 20, 120, true),
  ('قاعة الحاسوب', 'room', -1, 0, 18, 0, 0, 2, array['wifi','ac','power','printer'], '08:00', '18:00', 2, 45, 320, true),
  ('قاعة المؤتمرات', 'room', 2, 0, 0, 0, 0, 60, array['projector','screen','video_conf','wifi','ac','coffee_break','water'], '08:00', '22:00', 3, 90, 700, false)
), ins as (
  insert into public.spaces (name, kind, floor, desk_count, desktop_count, cozy_count, outdoor_count, chair_count,
                             capacity, amenities, opens_at, closes_at, min_hours_per_day, parent_id, rentable_to, active)
  select name || ' (demo)', kind, floor, desk, desktop, cozy, outdoor, chair,
         desk + desktop + cozy + outdoor + chair, amenities, opens::time, closes::time, minh, null, 'org_only', active
  from r
  returning id, name
)
insert into public.space_prices (space_id, period, amount, valid_from)
select ins.id, p.period, case p.period when 'hour' then r.hourly else r.daily end, current_date - 60
from ins
join r on ins.name = r.name || ' (demo)'
cross join (values ('hour'), ('day')) p(period);

create temp table dsp on commit drop as
select s.id, s.name, row_number() over (order by s.name) as rn,
  (select p.amount from public.space_prices p where p.space_id = s.id and p.period = 'hour') as hourly
from public.spaces s where s.name like '%(demo)';

-- 6. Shared spaces for individual people (one seat type each)
insert into public.shared_spaces (name, floor, active, price_hour, price_day, price_month, seat_type, seat_count, amenities, opens_at, closes_at)
values
  ('المساحة المفتوحة (demo)', 0, true, 3, 15, 250, 'desk', 24, array['wifi','ac','power','water','coffee_break'], '08:00', '22:00'),
  ('الركن الهادئ (demo)', 1, true, 5, 25, 400, 'desk', 10, array['wifi','ac','power'], '08:00', '20:00'),
  ('الحواسيب المشتركة (demo)', -1, true, 6, 30, 500, 'desktop', 12, array['wifi','ac','power','printer'], '09:00', '19:00'),
  ('الشرفة (demo)', 2, true, 2, 10, 150, 'outdoor', 8, array['wifi','water'], '09:00', '20:00'),
  ('ركن الاسترخاء (demo)', 0, false, 4, 20, 320, 'cozy', 6, array['wifi','coffee_break'], '10:00', '20:00');

-- 7. Bookings: 40, from 12 days ago to 6 days ahead, in every status
with b as (
  select n, (n % 6) + 1 as srn, (n / 6) * 3 - 12 as d, 2 + n % 5 as hrs from generate_series(1, 40) n
), c as (
  select b.*, sp.id as space_id, sp.hourly, o.id as org_id, o.created_by,
    case when b.d < 0 then (array['approved','approved','approved','cancelled','approved','rejected'])[1 + b.n % 6]
         else (array['approved','pending_approval','pending_payment','approved','pending_approval'])[1 + b.n % 5] end as status,
    (array['online','cash','free'])[1 + b.n % 3] as m0
  from b
  join dsp sp on sp.rn = b.srn
  join dorg o on o.rn = (array[1, 2, 3, 4, 8])[1 + b.n % 5]
), d as (
  select c.*,
    case when status = 'pending_payment' then 'online'
         when status = 'pending_approval' and m0 = 'online' then 'cash'
         else m0 end as pm
  from c
)
insert into public.bookings (space_id, booked_by, org_id, starts_at, ends_at, total_amount, payment_method, status,
                             hold_expires_at, is_event, created_at)
select space_id, created_by, org_id,
  date_trunc('day', now()) + d * interval '1 day' + interval '9 hours',
  date_trunc('day', now()) + d * interval '1 day' + (9 + hrs) * interval '1 hour',
  case when pm = 'free' then 0 else hrs * hourly end,
  pm, status,
  case when status = 'pending_payment' then now() + interval '20 minutes' end,
  n % 7 = 0,
  least(now(), date_trunc('day', now()) + d * interval '1 day' - interval '5 days' - n * interval '1 hour')
from d;

-- 8. Payments for the bookings that have one
insert into public.payments (booking_id, method, amount, provider_ref, status, received_by, created_at)
select b.id,
  case when b.payment_method = 'cash' then 'cash' else 'online' end,
  b.total_amount,
  case when b.payment_method = 'online' then 'DEMO-' || replace(b.id::text, '-', '') end,
  case b.status
    when 'approved' then 'paid'
    when 'pending_payment' then 'pending'
    else (case when abs(hashtext(b.id::text)) % 2 = 0 then 'refunded' else 'failed' end)
  end,
  case when b.payment_method = 'cash'
       then (select id from public.profiles where is_team_member and team_role = 'receptionist' limit 1) end,
  least(now(), b.created_at + interval '1 day')
from public.bookings b
join dsp on dsp.id = b.space_id
where b.payment_method <> 'free'
  and b.status in ('approved', 'pending_payment', 'cancelled')
  and (b.status <> 'cancelled' or b.payment_method = 'online');

-- 9. Programs
insert into public.programs (org_id, name, donor, start_date, end_date) values
  (null, 'إدراك 360 للشباب (demo)', 'الاتحاد الأوروبي', current_date - 30, current_date + 30),
  (null, 'المهارات الرقمية (demo)', 'UNDP', current_date - 14, current_date + 45),
  (null, 'ريادة الأعمال للنساء (demo)', 'GIZ', current_date - 60, current_date - 5),
  ((select id from dorg where rn = 1), 'ورشة تطوعية (demo)', null, current_date + 5, current_date + 12);

-- 10. Sessions: 16 (one is live right now)
with s(prog, title, days, hour, dur, cap, appr, walk, ident, mode) as (values
  ('إدراك 360 للشباب (demo)', 'الجلسة 1: التعارف', -14, 10, 3, 100, true, 'blocked', 'basic', 'desk_scan'),
  ('إدراك 360 للشباب (demo)', 'الجلسة 2: مهارات التواصل', -7, 10, 3, 100, true, 'blocked', 'basic', 'desk_scan'),
  ('إدراك 360 للشباب (demo)', 'الجلسة 3: العمل الجماعي', 0, null, 3, 100, true, 'needs_approval', 'photo', 'desk_scan'),
  ('إدراك 360 للشباب (demo)', 'الجلسة 4: التخطيط', 7, 10, 3, 100, true, 'blocked', 'photo', 'desk_scan'),
  ('المهارات الرقمية (demo)', 'أساسيات الحاسوب', -6, 14, 2, 40, false, 'allowed', 'basic', 'self_scan'),
  ('المهارات الرقمية (demo)', 'الإنترنت والأمان', -3, 14, 2, 40, false, 'allowed', 'basic', 'self_scan'),
  ('المهارات الرقمية (demo)', 'أدوات المكتب', 1, 14, 2, 40, false, 'allowed', 'basic', 'self_scan'),
  ('المهارات الرقمية (demo)', 'مشروع التخرج', 4, 14, 2, 40, true, 'blocked', 'id', 'desk_scan'),
  ('ريادة الأعمال للنساء (demo)', 'ريادة 1: الفكرة', -50, 9, 4, 30, true, 'blocked', 'id', 'desk_scan'),
  ('ريادة الأعمال للنساء (demo)', 'ريادة 2: السوق', -40, 9, 4, 30, true, 'blocked', 'id', 'desk_scan'),
  ('ريادة الأعمال للنساء (demo)', 'ريادة 3: التمويل', -30, 9, 4, 30, true, 'blocked', 'id', 'desk_scan'),
  ('ريادة الأعمال للنساء (demo)', 'ريادة 4: العرض', -20, 9, 4, 30, true, 'blocked', 'id', 'desk_scan'),
  ('ورشة تطوعية (demo)', 'اجتماع التعارف', 5, 16, 2, 25, false, 'allowed', 'basic', 'desk_scan'),
  ('ورشة تطوعية (demo)', 'تدريب ميداني 1', 8, 9, 4, 25, false, 'blocked', 'basic', 'desk_scan'),
  ('ورشة تطوعية (demo)', 'تدريب ميداني 2', 10, 9, 4, 25, false, 'blocked', 'basic', 'desk_scan'),
  ('ورشة تطوعية (demo)', 'ختام الورشة', 12, 9, 3, 25, false, 'allowed', 'basic', 'desk_scan')
), t as (
  select s.*, case when s.hour is null then now() - interval '1 hour'
                   else date_trunc('day', now()) + s.days * interval '1 day' + s.hour * interval '1 hour' end as starts_at
  from s
)
insert into public.sessions (program_id, title, starts_at, ends_at, capacity, approval_required, walk_in_rule, identity_level, check_in_mode)
select p.id, t.title, t.starts_at, t.starts_at + t.dur * interval '1 hour', t.cap, t.appr, t.walk, t.ident, t.mode
from t join public.programs p on p.name = t.prog;

create temp table dses on commit drop as
select s.id, s.starts_at, s.approval_required, s.walk_in_rule, s.identity_level, s.check_in_mode, p.id as program_id, p.name as pname,
  row_number() over (order by s.starts_at, s.title) as sn
from public.sessions s join public.programs p on p.id = s.program_id
where p.name like '%(demo)';

-- 11. Registrations
insert into public.registrations (profile_id, session_id, status, source, created_at)
select dp.id, s.id,
  case
    when s.approval_required and s.starts_at > now() - interval '2 hours' and (dp.rn + s.sn) % 10 = 0 then 'pending'
    when s.approval_required and (dp.rn + s.sn) % 10 = 1 then 'rejected'
    when (dp.rn + s.sn) % 10 = 2 then 'cancelled'
    else 'approved'
  end,
  case when s.walk_in_rule <> 'blocked' and dp.rn % 11 = 0 then 'walk_in'
       when dp.rn % 7 = 0 then 'import'
       else 'online' end,
  least(now(), s.starts_at - interval '3 days' - dp.rn * interval '10 minutes')
from dses s
cross join dp
where (dp.rn * 7 + s.sn * 13) % 10 < case when s.pname like 'إدراك%' then 7 when s.pname like 'المهارات%' then 5 else 3 end;

-- 12. Passes for approved registrations
insert into public.passes (registration_id, token_hash, short_code)
select r.id,
  md5(random()::text || r.id::text) || md5(r.id::text),
  (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
   from generate_series(1, 6) g where r.id is not null)
from public.registrations r
join dses s on s.id = r.session_id
where r.status = 'approved';

-- 13. Check-ins for approved registrations of sessions that already started
insert into public.check_ins (registration_id, checked_in_at, method, proof, identity_check, staff_id)
select r.id,
  least(now() - interval '1 minute', s.starts_at + (abs(hashtext(r.id::text)) % 30) * interval '1 minute'),
  case when s.check_in_mode = 'self_scan' then 'self_scan'
       when abs(hashtext(r.id::text)) % 9 = 0 then 'manual' else 'scan' end,
  case when s.check_in_mode = 'self_scan' then 'pass'
       when abs(hashtext(r.id::text)) % 9 = 0 then (array['phone', 'code', 'id'])[1 + abs(hashtext(r.id::text)) % 3]
       else 'pass' end,
  s.identity_level,
  case when s.check_in_mode = 'self_scan' then null
       else (select id from public.profiles where is_team_member and team_role = 'receptionist' limit 1) end
from public.registrations r
join dses s on s.id = r.session_id
where r.status = 'approved' and s.starts_at < now() and abs(hashtext(r.id::text)) % 7 <> 0;

-- 14. Self check-in tries: every accepted one, plus rejected tries with a reason
insert into public.check_in_attempts (profile_id, session_id, attempted_at, result, reason)
select r.profile_id, r.session_id, c.checked_in_at, 'accepted', null
from public.check_ins c
join public.registrations r on r.id = c.registration_id
join dses s on s.id = r.session_id
where c.method = 'self_scan'
union all
select dp.id, s.id, s.starts_at + (dp.rn % 40) * interval '1 minute', 'rejected',
  (array['not_registered', 'not_approved', 'wrong_session', 'already_checked_in', 'code_expired', 'session_not_open'])[1 + (dp.rn + s.sn) % 6]
from dses s
join dp on dp.rn % 5 = 0
where s.check_in_mode = 'self_scan' and s.starts_at < now() - interval '1 hour';

-- 15. Photos (tiny placeholder images) for the first 18 people, at the photo-level program
insert into public.photos (profile_id, program_id, image, taken_by, taken_at, delete_after)
select dp.id, p.id, '\xffd8ffe000104a46494600010101004800480000ffd9'::bytea,
  (select id from public.profiles where is_team_member and team_role = 'receptionist' limit 1),
  now() - interval '14 days',
  (p.end_date + 30)::timestamp at time zone 'Africa/Tripoli'
from dp
join public.programs p on p.name = 'إدراك 360 للشباب (demo)'
where dp.rn <= 18;

commit;
