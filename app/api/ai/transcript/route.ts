import { getSessionInfo } from "@/lib/supabase/server";
import { failJson, logIntegration } from "@/lib/integrationLog";
import { MEETING_SYSTEM } from "@/lib/meetingPrompt";
import { AiError, TRANSCRIPT_MODEL, askOpenRouter, friendlyAiMessage } from "@/lib/openrouter";

export const maxDuration = 60;

const COOLDOWN_MS = 10_000;
const MAX_CHARS = 30_000;

export async function POST(req: Request) {
  const { supabase, user, isConsultant } = await getSessionInfo();
  if (!user) return failJson("app", "unauthorized", "Please sign in again.", 401);
  if (!isConsultant) return failJson("app", "forbidden", "Only consultants can do this.", 403);

  const { assessmentId, transcript } = await req.json().catch(() => ({}));
  if (typeof assessmentId !== "string" || typeof transcript !== "string") return failJson("app", "bad_request", "Missing assessment or transcript.", 400);
  const text = transcript.trim();
  if (text.length < 80) return failJson("app", "too_short", "Paste a longer transcript (at least a few sentences).", 400);
  if (text.length > MAX_CHARS) return failJson("app", "too_long", `That transcript is too long. Please paste ${MAX_CHARS.toLocaleString("en-CA")} characters or fewer.`, 400);

  const { data: a, error: readErr } = await supabase.from("assessments").select("id,meeting_summary_at").eq("id", assessmentId).maybeSingle();
  if (readErr) {
    logIntegration({ service: "openrouter", action: "transcript read", ok: false, detail: readErr.message, assessmentId });
    return failJson("app", "db_error", "The database is missing the new summary column. Run supabase/migrations/004_ai_features.sql in Supabase first.", 500);
  }
  if (!a) return failJson("app", "not_found", "We could not find that assessment.", 404);
  if (a.meeting_summary_at && Date.now() - new Date(a.meeting_summary_at).getTime() < COOLDOWN_MS) {
    return failJson("app", "too_soon", "Please wait a few seconds before trying again.", 429);
  }

  try {
    const summary = await askOpenRouter({ model: TRANSCRIPT_MODEL, system: MEETING_SYSTEM, user: `Transcript:\n\n${text}`, action: "transcript summary" });
    const savedAt = new Date().toISOString();
    const { error } = await supabase.from("assessments").update({ meeting_summary: summary, meeting_summary_at: savedAt }).eq("id", assessmentId);
    if (error) {
      logIntegration({ service: "openrouter", action: "save transcript summary", ok: false, detail: error.message, assessmentId });
      return failJson("app", "save_failed", "We wrote the summary but could not save it. Please try again.");
    }
    return Response.json({ ok: true, summary, savedAt });
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError("unknown", (e as Error).message);
    return failJson("openrouter", err.code, friendlyAiMessage(err));
  }
}
