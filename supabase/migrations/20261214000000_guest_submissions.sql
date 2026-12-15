-- L. Glow — guest quiz submissions (studio QR-code pages, Dec 2026)
-- Run in the Supabase SQL Editor after all prior migrations.
--
-- Thea teaches in yoga studios and hands out QR codes that open the quizzes
-- at /go/... on the web, with no account required. Visitors give a first
-- name + email up front; every quiz they finish lands here instead of the
-- per-user result tables, which all require a real public.users row
-- (user_id NOT NULL + FK) and owner-only RLS — loosening those to fit
-- account-less rows would mean an anonymous insert policy on the tables
-- holding real clients' data. This table is the one place anon can write.
--
-- `kind` is the destination table's own name and `payload` is exactly the
-- row the app would have inserted there (minus user_id), so claiming later
-- is a straight copy, not a translation.
--
-- Claiming: public.claim_guest_submissions(), called from AuthContext on
-- every sign-in, copies unclaimed rows whose email matches the signed-in
-- user's *confirmed* email into the real tables, preserving the original
-- timestamp, and marks them claimed. Claimed rows are kept, not deleted —
-- Thea's Studio Visitors view keeps showing what was submitted at the
-- studio (the visitor saw "Thea will see your answers" when they gave
-- their email), independent of the account's later
-- consented_to_practitioner_view setting, which governs the copied rows.

create table public.guest_submissions (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in (
                'dosha_results', 'guna_results', 'agni_results',
                'tongue_checks', 'prakriti_responses', 'vikriti_responses'
              )),
  email       text not null check (
                email = lower(btrim(email))
                and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
                and length(email) <= 254
              ),
  first_name  text check (first_name is null or length(first_name) <= 100),
  payload     jsonb not null check (pg_column_size(payload) < 200000),
  created_at  timestamptz not null default now(),
  claimed_by  uuid references public.users (id) on delete set null,
  claimed_at  timestamptz
);

create index guest_submissions_unclaimed_email_idx
  on public.guest_submissions (email) where claimed_by is null;
create index guest_submissions_created_at_idx
  on public.guest_submissions (created_at desc);

alter table public.guest_submissions enable row level security;

-- Insert-only for the public. No select policy for anon/owners: the app
-- inserts without returning the row, and nobody can list other visitors'
-- submissions through the API.
create policy "Anyone can submit a guest quiz result"
  on public.guest_submissions for insert
  to anon, authenticated
  with check (claimed_by is null and claimed_at is null);

create policy "Practitioners can read guest submissions"
  on public.guest_submissions for select
  using (public.is_practitioner());

-- ── claim_guest_submissions ──────────────────────────────────────────────
-- SECURITY DEFINER so it can read auth.users and write to guest_submissions
-- (which has no update policy). Only ever acts on auth.uid()'s own email,
-- and only once that email is confirmed — otherwise anyone could sign up
-- with someone else's address and pull their results into a new account.
-- Each row is copied in its own sub-transaction: one malformed payload is
-- skipped (left unclaimed, warning logged) instead of failing the batch.

create or replace function public.claim_guest_submissions()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  uid     uuid := auth.uid();
  v_email text;
  r       record;
  p       jsonb;
  claimed integer := 0;
begin
  if uid is null then
    return 0;
  end if;

  select lower(btrim(u.email)) into v_email
  from auth.users u
  where u.id = uid and u.email_confirmed_at is not null;

  if v_email is null then
    return 0;
  end if;

  for r in
    select * from public.guest_submissions
    where email = v_email and claimed_by is null
    order by created_at
    for update skip locked
  loop
    p := r.payload;
    begin
      if r.kind = 'dosha_results' then
        insert into public.dosha_results (user_id, dosha, vata_score, pitta_score, kapha_score, answers, platform, taken_at)
        values (uid, p->>'dosha', (p->>'vata_score')::int, (p->>'pitta_score')::int, (p->>'kapha_score')::int,
                p->'answers', p->>'platform', r.created_at);

      elsif r.kind = 'guna_results' then
        insert into public.guna_results (user_id, dominant, sattva_score, rajas_score, tamas_score, answers, platform, taken_at)
        values (uid, p->>'dominant', (p->>'sattva_score')::int, (p->>'rajas_score')::int, (p->>'tamas_score')::int,
                p->'answers', p->>'platform', r.created_at);

      elsif r.kind = 'agni_results' then
        insert into public.agni_results (user_id, agni_type, sama_count, vishama_count, tikshna_count, manda_count, answers, platform, taken_at)
        values (uid, p->>'agni_type',
                coalesce((p->>'sama_count')::int, 0), coalesce((p->>'vishama_count')::int, 0),
                coalesce((p->>'tikshna_count')::int, 0), coalesce((p->>'manda_count')::int, 0),
                p->'answers', p->>'platform', r.created_at);

      elsif r.kind = 'tongue_checks' then
        insert into public.tongue_checks (user_id, reading, shape, size, color, coating, ama_level, signs, platform, taken_at)
        values (uid, p->>'reading', p->>'shape', p->>'size', p->>'color', p->>'coating',
                coalesce((p->>'ama_level')::int, 0),
                coalesce(array(select jsonb_array_elements_text(coalesce(p->'signs', '[]'::jsonb))), '{}'),
                p->>'platform', r.created_at);

      elsif r.kind = 'prakriti_responses' then
        insert into public.prakriti_responses (user_id, tier, answers, platform, completed_at)
        values (uid, p->>'tier', p->'answers', p->>'platform', r.created_at);

      elsif r.kind = 'vikriti_responses' then
        insert into public.vikriti_responses (user_id, tier, answers, platform, completed_at)
        values (uid, p->>'tier', p->'answers', p->>'platform', r.created_at);
      end if;

      update public.guest_submissions
      set claimed_by = uid, claimed_at = now()
      where id = r.id;
      claimed := claimed + 1;
    exception when others then
      raise warning 'claim_guest_submissions: skipped % (%): %', r.id, r.kind, sqlerrm;
    end;
  end loop;

  return claimed;
end;
$$;

revoke all on function public.claim_guest_submissions() from public, anon;
grant execute on function public.claim_guest_submissions() to authenticated;
