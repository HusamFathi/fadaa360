-- Removes everything supabase/seed-demo.sql added. Runs with the audit triggers off, so it leaves no audit rows.
-- Foreign keys are not checked in this mode, so the order below matters: children first.

begin;
set local session_replication_role = replica;

create temp table dprofiles on commit drop as select id from public.profiles where full_name like '%(demo)';
create temp table dspaces on commit drop as select id from public.spaces where name like '%(demo)';
create temp table dprograms on commit drop as select id from public.programs where name like '%(demo)';
create temp table dsessions on commit drop as select id from public.sessions where program_id in (select id from dprograms);
create temp table dbookings on commit drop as
  select id from public.bookings where space_id in (select id from dspaces) or booked_by in (select id from dprofiles);
create temp table dregs on commit drop as
  select id from public.registrations where profile_id in (select id from dprofiles) or session_id in (select id from dsessions);

delete from public.check_in_attempts where profile_id in (select id from dprofiles) or session_id in (select id from dsessions);
delete from public.check_ins where registration_id in (select id from dregs);
delete from public.passes where registration_id in (select id from dregs);
delete from public.registrations where id in (select id from dregs);
delete from public.photos where profile_id in (select id from dprofiles) or program_id in (select id from dprograms);
delete from public.consents where profile_id in (select id from dprofiles);
delete from public.payments where booking_id in (select id from dbookings);
delete from public.sessions where id in (select id from dsessions) or booking_id in (select id from dbookings);
delete from public.bookings where id in (select id from dbookings);
delete from public.programs where id in (select id from dprograms);
delete from public.space_prices where space_id in (select id from dspaces);
delete from public.spaces where id in (select id from dspaces);
delete from public.shared_spaces where name like '%(demo)';
delete from public.org_members
  where org_id in (select id from public.organizations where name like '%(demo)')
     or profile_id in (select id from dprofiles);
delete from public.organizations where name like '%(demo)';
delete from public.profiles where id in (select id from dprofiles);

commit;
