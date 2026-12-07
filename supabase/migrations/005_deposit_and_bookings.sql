-- Run once in Supabase -> SQL Editor. Safe to run twice (it never deletes or changes existing data).
-- These two things already existed in the live database but were never saved in the repo.

-- 1) Deposit status on the client's package choice ('none' until the $100 deposit is paid).
alter table public.assessment_package_choices
  add column if not exists deposit_status text not null default 'none';

-- 2) The booked consultation (one per assessment). Only created if it does not exist yet.
do $$
begin
  if not exists (select 1 from pg_tables where schemaname = 'public' and tablename = 'consultations') then
    create table public.consultations (
      assessment_id    uuid primary key references public.assessments(id) on delete cascade,
      starts_at        timestamptz not null,
      ends_at          timestamptz not null,
      meeting_type     text not null check (meeting_type in ('video','in_person')),
      client_address   text,
      meet_link        text,
      google_event_id  text,
      created_at       timestamptz not null default now()
    );
    alter table public.consultations enable row level security;
    create policy "consult: owner all" on public.consultations for all to authenticated
      using (public.owns_assessment(assessment_id)) with check (public.owns_assessment(assessment_id));
    create policy "consult: consultant all" on public.consultations for all to authenticated
      using (public.is_consultant()) with check (public.is_consultant());
  end if;
end $$;
