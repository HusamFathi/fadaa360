-- 30: review an organization (accept or reject), with a reason for a rejection.
--   * rejection_reason: what the 360 team tells the person when an organization is not approved
--   * reviewed_at:      when the decision was made
--   * verified_by:      already exists; from now on it holds the admin who made the decision (accept or reject)
--   * review_organization(): the only way to decide, admin only, records who and when
--   * a guard so nobody but an admin can write these fields (the creator may still edit a pending organization)

alter table public.organizations
  add column rejection_reason text,
  add column reviewed_at timestamptz;

comment on column public.organizations.verified_by is 'The admin who decided on the organization (accepted or rejected it)';
comment on column public.organizations.reviewed_at is 'When the decision was made';
comment on column public.organizations.rejection_reason is 'Shown to the organization when it was not approved';

alter table public.organizations
  add constraint organizations_rejection_reason_check
  check (rejection_reason is null or (status = 'rejected' and btrim(rejection_reason) <> ''));

-- The creator can edit a pending organization through the API (policy organizations_update_creator).
-- That policy does not look at columns, so without this guard the creator could write the review fields.
create or replace function private.organizations_guard()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  -- Triggers run for the service role and for the database owner too; only a signed-in non-admin is limited
  if (select auth.uid()) is not null and not private.has_role('admin') then
    if tg_op = 'INSERT' then
      if new.verified_by is not null or new.reviewed_at is not null or new.rejection_reason is not null then
        raise exception 'only an admin can review an organization' using errcode = '42501';
      end if;
    elsif new.verified_by is distinct from old.verified_by
       or new.reviewed_at is distinct from old.reviewed_at
       or new.rejection_reason is distinct from old.rejection_reason then
      raise exception 'only an admin can review an organization' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger organizations_guard
  before insert or update on public.organizations
  for each row execute function private.organizations_guard();

-- Accept or reject a pending organization.
-- Runs as the caller, so the admin policy on organizations (and the 2-step login) still applies.
create or replace function public.review_organization(p_org uuid, p_approve boolean, p_reason text default null)
returns void
language plpgsql
set search_path to ''
as $$
declare
  v_status text;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not private.has_role('admin') then
    raise exception 'admins only' using errcode = '42501';
  end if;

  select status into v_status from public.organizations where id = p_org for update;
  if not found then
    raise exception 'organization not found' using errcode = 'P0002';
  end if;
  if v_status <> 'pending' then
    raise exception 'only a pending organization can be reviewed' using errcode = 'check_violation';
  end if;
  if not p_approve and v_reason is null then
    raise exception 'a reason is required to reject an organization' using errcode = 'check_violation';
  end if;

  update public.organizations
  set status = case when p_approve then 'verified' else 'rejected' end,
      verified_by = private.current_profile_id(),
      reviewed_at = now(),
      rejection_reason = case when p_approve then null else v_reason end
  where id = p_org;
end $$;

revoke execute on function public.review_organization(uuid, boolean, text) from public, anon;
grant execute on function public.review_organization(uuid, boolean, text) to authenticated;
