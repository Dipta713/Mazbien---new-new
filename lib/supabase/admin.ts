// Server-only Supabase client that bypasses row-level security. Used ONLY by the weekly cron job.
// Needs SUPABASE_SERVICE_ROLE_KEY in Vercel (never prefix it with NEXT_PUBLIC_).
import { createClient } from "@supabase/supabase-js";

export function adminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return null;
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false } });
}
