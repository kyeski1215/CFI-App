-- Blitz starter pack: one record on the pack owner's account (collection 'pack', id 'blitz') that Blitz
-- members and the students they share with can read. Only the owner can write it (owners write their own
-- rows). Also limits the shared video/resource library to Blitz members.
-- Run after sharing-all-in-one.sql. Safe to run more than once.

drop policy if exists "blitz reads the pack" on public.records;
create policy "blitz reads the pack" on public.records
  for select to authenticated
  using (collection = 'pack' and not deleted and public.is_app_admin(user_id) and public.can_see_blitz_fleet());

-- The shared library used to be readable by everyone; now it's part of the Blitz pack.
drop policy if exists "everyone reads the shared library" on public.records;
drop policy if exists "blitz reads the shared library" on public.records;
create policy "blitz reads the shared library" on public.records
  for select to authenticated
  using (collection = 'resources' and not deleted and public.is_app_admin(user_id) and public.can_see_blitz_fleet());
