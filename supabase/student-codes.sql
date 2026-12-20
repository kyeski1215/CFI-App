-- Student invite codes: run once in Supabase → SQL Editor (after student-access.sql and student-study.sql).
-- Each shared student gets a short code. A student signs up with any email, types the code, and is linked
-- to that one student page. The email match still works too.

create table if not exists public.student_links (
  cfi_user uuid not null default auth.uid(),  -- the instructor
  card_id text not null,                       -- the instructor's student record id
  code text not null unique,                   -- what the student types (stored upper-case, no dash)
  student_user uuid,                           -- set when a student claims the code
  claimed_at timestamptz,
  primary key (cfi_user, card_id)
);
alter table public.student_links enable row level security;
grant select, insert, update, delete on public.student_links to authenticated;

drop policy if exists "instructor manages own codes" on public.student_links;
create policy "instructor manages own codes" on public.student_links
  for all to authenticated using (cfi_user = auth.uid()) with check (cfi_user = auth.uid());
drop policy if exists "student sees own link" on public.student_links;
create policy "student sees own link" on public.student_links
  for select to authenticated using (student_user = auth.uid());

-- The student types a code: link it to them (only if nobody else has it yet).
create or replace function public.claim_student_code(p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare c text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
declare n int;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  update public.student_links set student_user = auth.uid(), claimed_at = now()
    where code = c and (student_user is null or student_user = auth.uid());
  get diagnostics n = row_count;
  if n = 0 then
    if exists (select 1 from public.student_links where code = c) then raise exception 'That code is already used by another account. Ask your instructor for a new one.'; end if;
    raise exception 'That code wasn''t found. Check it with your instructor.';
  end if;
  return 'ok';
end $$;
grant execute on function public.claim_student_code(text) to authenticated;

-- True when the signed-in person is linked to this card by code or by email.
create or replace function public.is_my_card(cfi uuid, card text, card_email text) returns boolean
language sql stable security definer set search_path = public as $$
  select lower(coalesce(card_email, '')) = lower(coalesce(auth.jwt()->>'email', '')) and coalesce(card_email, '') <> ''
    or exists (select 1 from public.student_links l where l.cfi_user = cfi and l.card_id = card and l.student_user = auth.uid());
$$;
grant execute on function public.is_my_card(uuid, text, text) to authenticated;

-- Students read their card (code or email).
drop policy if exists "students read their card" on public.records;
create policy "students read their card" on public.records
  for select to authenticated
  using (collection = 'cards' and not deleted and public.is_my_card(user_id, id, data->>'studentEmail'));

-- Their study activity (code or email).
create or replace function public.owns_shared_card(cfi uuid, card text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.records r
    where r.user_id = cfi and r.collection = 'cards' and r.id = card and not r.deleted
      and public.is_my_card(r.user_id, r.id, r.data->>'studentEmail')
  );
$$;

-- Students of Blitz CFIs see the fleet and pack (code or email).
create or replace function public.can_see_blitz_fleet() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_blitz_member(auth.uid())
    or exists (
      select 1 from public.records c
      where c.collection = 'cards' and not c.deleted
        and public.is_my_card(c.user_id, c.id, c.data->>'studentEmail')
        and public.is_blitz_member(c.user_id)
    )
$$;
