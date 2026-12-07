-- Run once in Supabase -> SQL Editor. Safe to run twice.
-- Remembers which Recall.ai note-taking bot was scheduled for each booked consultation.
alter table public.consultations add column if not exists recall_bot_id text;
