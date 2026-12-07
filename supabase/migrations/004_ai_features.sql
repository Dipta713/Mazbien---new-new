-- Run once in Supabase -> SQL Editor. Safe to run twice.
-- 1) Saves the AI meeting summary next to the assessment it belongs to.
alter table public.assessments add column if not exists meeting_summary text;
alter table public.assessments add column if not exists meeting_summary_at timestamptz;

-- 2) Saves each AI weekly report so the dashboard can show the latest one.
create table if not exists public.weekly_reports (
  id          uuid primary key default gen_random_uuid(),
  body        text not null,
  stats       jsonb,
  model       text,
  created_at  timestamptz not null default now()
);
alter table public.weekly_reports enable row level security;

drop policy if exists "weekly_reports: consultant read" on public.weekly_reports;
drop policy if exists "weekly_reports: consultant insert" on public.weekly_reports;
create policy "weekly_reports: consultant read"   on public.weekly_reports for select to authenticated using (public.is_consultant());
create policy "weekly_reports: consultant insert" on public.weekly_reports for insert to authenticated with check (public.is_consultant());
