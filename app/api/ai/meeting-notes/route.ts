import { getSessionInfo } from "@/lib/supabase/server";
import { failJson, logIntegration } from "@/lib/integrationLog";
import { AiError, TRANSCRIPT_MODEL, askOpenRouter, friendlyAiMessage } from "@/lib/openrouter";
import { MEETING_SYSTEM } from "@/lib/meetingPrompt";
import { getTranscriptText, recallConfigured } from "@/lib/recall";

export const maxDuration = 60;
const MAX_CHARS = 30_000;

// Consultant clicks "Get notes from the Google Meet": we pull the bot's transcript from Recall and summarize it.
export async function POST(req: Request) {
  const { supabase, user, isConsultant } = await getSessionInfo();
  if (!user) return failJson("app", "unauthorized", "Please sign in again.", 401);
  if (!isConsultant) return failJson("app", "forbidden", "Only consultants can do this.", 403);
  if (!recallConfigured()) return failJson("recall", "no_key", "RECALL_API_KEY is not set in Vercel.", 503);

  const { assessmentId } = await req.json().catch(() => ({}));
  if (typeof assessmentId !== "string") return failJson("app", "bad_request", "Missing assessment.", 400);

  const { data: c, error: cErr } = await supabase.from("consultations").select("recall_bot_id").eq("assessment_id", assessmentId).maybeSingle();
  if (cErr) return failJson("app", "db_error", "Run supabase/migrations/006_recall_bot.sql in Supabase first.", 500);
  if (!c?.recall_bot_id) return failJson("recall", "no_bot", "No note-taker was scheduled for this meeting (it must be a video booking made at least 10 minutes ahead).", 404);

  const t = await getTranscriptText(c.recall_bot_id);
  if ("error" in t) return failJson("recall", "not_ready", t.error, 409);
  const text = t.text.trim().slice(0, MAX_CHARS);
  if (text.length < 80) return failJson("recall", "too_short", "The meeting transcript is empty or too short.", 409);

  try {
    const summary = await askOpenRouter({ model: TRANSCRIPT_MODEL, system: MEETING_SYSTEM, user: `Transcript:\n\n${text}`, action: "meet notes" });
    const savedAt = new Date().toISOString();
    const { error } = await supabase.from("assessments").update({ meeting_summary: summary, meeting_summary_at: savedAt }).eq("id", assessmentId);
    if (error) {
      logIntegration({ service: "openrouter", action: "save meet notes", ok: false, detail: error.message, assessmentId });
      return failJson("app", "save_failed", "We wrote the notes but could not save them. Please try again.");
    }
    return Response.json({ ok: true, summary, savedAt });
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError("unknown", (e as Error).message);
    return failJson("openrouter", err.code, friendlyAiMessage(err));
  }
}
