-- 25: more about an organization: type (for profit or not), industry, location, contact details,
-- and three attached documents kept in a private bucket.
--   license               الترخيص
--   commercial license    رخصة تجارية
--   chamber registration  قيد غرفة

alter table public.organizations
  add column org_type text,
  add column industry text,
  add column city text,
  add column address text,
  add column contact_phone text,
  add column contact_email text,
  add column website text,
  add column license_path text,
  add column commercial_license_path text,
  add column chamber_registration_path text;

-- Nullable because organizations that already exist have none of these. The web form asks for the main ones.
alter table public.organizations
  add constraint organizations_org_type_check check (org_type in ('for_profit', 'non_profit')),
  add constraint organizations_industry_check check (industry in (
    'education', 'technology', 'health', 'arts_culture', 'media', 'business',
    'community', 'environment', 'humanitarian', 'youth', 'other')),
  add constraint organizations_contact_phone_check check (contact_phone ~ '^\+2189[0-9]{8}$'),
  add constraint organizations_contact_email_check check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$');

-- The creator may still edit a pending organization (existing policy organizations_update_creator),
-- which is how the file paths are added after the files are uploaded. Once it is verified it is locked.

-- Private bucket: the files are personal business papers. Nobody gets a public link.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'org-documents',
  'org-documents',
  false,
  5242880, -- 5 MB
  array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

-- Files live under "<organization id>/<file name>". The first folder tells which organization a file belongs to.
-- The case expression keeps a badly named file from raising a cast error.
create or replace function private.org_of_document(object_name text)
returns uuid
language sql
immutable
set search_path to ''
as $$
  select case
    when (storage.foldername(object_name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then ((storage.foldername(object_name))[1])::uuid
  end
$$;

-- The creator uploads while the organization is pending
create policy "org documents: creator insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'org-documents'
    and (select private.is_org_creator(private.org_of_document(name)))
    and exists (
      select 1 from public.organizations o
      where o.id = private.org_of_document(name) and o.status = 'pending'
    )
  );

-- The creator, the organization's members and admins can read them
create policy "org documents: read" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'org-documents'
    and (
      (select private.is_org_creator(private.org_of_document(name)))
      or (select private.is_org_member(private.org_of_document(name)))
      or (select private.has_role('admin'))
    )
  );

-- The creator may replace or remove a file while the organization is pending. Admins any time.
create policy "org documents: delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'org-documents'
    and (
      (select private.has_role('admin'))
      or (
        (select private.is_org_creator(private.org_of_document(name)))
        and exists (
          select 1 from public.organizations o
          where o.id = private.org_of_document(name) and o.status = 'pending'
        )
      )
    )
  );
