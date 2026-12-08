-- DEMO DATA for looking at the admin Overview and Users pages. NOT applied automatically.
-- Run it in the Supabase SQL editor when you want it. Every demo row has "(demo)" in its name.
-- Remove it all again with the three DELETE lines at the bottom.

insert into public.profiles (full_name, phone, email, gender, age_group, city, created_at)
select
  'مستخدم تجريبي ' || n || ' (demo)',
  '+21891' || lpad((1000000 + n)::text, 7, '0'),
  case when n % 3 = 0 then 'demo' || n || '@example.com' end,
  case when n % 2 = 0 then 'female' else 'male' end,
  (array['18-24', '25-34', '35-44', '45+'])[1 + n % 4],
  (array['Benghazi', 'Tripoli', 'Misrata', 'Derna'])[1 + n % 4],
  now() - (n * interval '17 hours')
from generate_series(1, 45) n;

insert into public.organizations (name, status, created_by, created_at)
select 'منظمة تجريبية ' || n || ' (demo)',
       (array['pending', 'verified', 'verified', 'rejected'])[1 + n % 4],
       (select id from public.profiles where full_name like '%(demo)' order by created_at limit 1),
       now() - (n * interval '2 days')
from generate_series(1, 6) n;

insert into public.org_members (org_id, profile_id, role, status)
select o.id,
       (select id from public.profiles where full_name like '%(demo)' order by created_at desc offset (row_number() over ())::int - 1 limit 1),
       'owner', 'active'
from public.organizations o where o.name like '%(demo)';

-- Remove the demo data:
-- delete from public.org_members where org_id in (select id from public.organizations where name like '%(demo)');
-- delete from public.organizations where name like '%(demo)';
-- delete from public.profiles where full_name like '%(demo)';
