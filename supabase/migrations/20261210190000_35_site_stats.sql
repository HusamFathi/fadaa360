-- 35: the impact numbers on the landing page ("6,000+ training hours", ...), edited by an admin.
--
-- These are Tanmia 360's own figures since 2018 (training hours, projects, people reached). They are not
-- something this app can count, so an admin types them in from the Statistics page. The landing page reads them
-- (visitors can read, only an admin can change). Five fixed rows: an admin changes the value, never adds or removes one.

create table public.site_stats (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key in ('training_hours', 'projects', 'registered', 'direct_beneficiaries', 'indirect_beneficiaries')),
  -- Shown as "value+" (a figure of "N or more")
  value integer not null check (value >= 0),
  sort_order integer not null,
  updated_at timestamptz not null default now()
);
comment on table public.site_stats is 'Impact figures shown on the public landing page. Five fixed rows, edited by an admin.';

-- The figures published on tanmia360.org when this was added
insert into public.site_stats (key, value, sort_order) values
  ('training_hours', 6000, 1),
  ('projects', 1700, 2),
  ('registered', 3500, 3),
  ('direct_beneficiaries', 2000, 4),
  ('indirect_beneficiaries', 1000, 5);

create function private.site_stats_touch()
returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  new.updated_at := now();
  return new;
end
$function$;

create trigger site_stats_touch
  before update on public.site_stats
  for each row execute function private.site_stats_touch();

alter table public.site_stats enable row level security;
revoke all on public.site_stats from anon, authenticated;
grant select on public.site_stats to anon, authenticated;
grant update (value) on public.site_stats to authenticated;

create policy site_stats_select_anon on public.site_stats
  for select to anon
  using (true);
create policy site_stats_select on public.site_stats
  for select to authenticated
  using (true);
create policy site_stats_update on public.site_stats
  for update to authenticated
  using ((select private.has_role('admin')))
  with check ((select private.has_role('admin')));

create trigger audit_site_stats
  after update on public.site_stats
  for each row execute function private.audit_row();
