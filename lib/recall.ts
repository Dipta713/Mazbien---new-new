// Recall.ai sends a note-taking bot into a Google Meet and gives us the transcript afterwards.
// Server only. RECALL_API_KEY lives in Vercel. Set RECALL_REGION to the region shown in your Recall dashboard
// URL (us-east-1, us-west-2, eu-central-1 or ap-northeast-1). Default is us-east-1.
import { logIntegration } from "@/lib/integrationLog";

const base = () => `https://${process.env.RECALL_REGION || "us-east-1"}.recall.ai/api/v1`;
const headers = () => ({ Authorization: `Token ${process.env.RECALL_API_KEY}`, "Content-Type": "application/json", accept: "application/json" });

export const recallConfigured = () => !!process.env.RECALL_API_KEY;

/** Schedules a bot to join at startISO (Recall wants 10+ minutes notice). If the meeting starts in under 10 minutes
 *  or began less than 45 minutes ago, the bot joins right away instead. Returns the bot id, or null (never throws). */
export async function scheduleBot(meetingUrl: string, startISO: string, assessmentId?: string): Promise<string | null> {
  if (!recallConfigured()) return null;
  const minsAway = (Date.parse(startISO) - Date.now()) / 60_000;
  if (minsAway < -45) {
    logIntegration({ service: "recall", action: "schedule bot", ok: false, detail: "meeting started over 45 minutes ago, bot not sent", assessmentId });
    return null;
  }
  const joinNow = minsAway < 10;
  try {
    const res = await fetch(`${base()}/bot/`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({
        meeting_url: meetingUrl,
        bot_name: "Mazbien Notetaker",
        ...(joinNow ? {} : { join_at: startISO }),
        recording_config: { transcript: { provider: { recallai_streaming: { mode: "prioritize_low_latency", language_code: "en" } } } },
      }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.id) {
      logIntegration({ service: "recall", action: "schedule bot", ok: false, status: res.status, detail: JSON.stringify(json).slice(0, 300), assessmentId });
      return null;
    }
    logIntegration({ service: "recall", action: "schedule bot", ok: true, status: res.status, assessmentId });
    return json.id as string;
  } catch (e) {
    logIntegration({ service: "recall", action: "schedule bot", ok: false, detail: (e as Error).message, assessmentId });
    return null;
  }
}

/** Returns the transcript as "Name: what they said" lines, or an error message for the consultant. */
export async function getTranscriptText(botId: string): Promise<{ text: string } | { error: string }> {
  try {
    const res = await fetch(`${base()}/bot/${encodeURIComponent(botId)}/`, { headers: headers() });
    const bot = await res.json().catch(() => ({}));
    if (!res.ok) return { error: "Recall could not find that meeting bot." };
    const url = bot?.recordings?.[0]?.media_shortcuts?.transcript?.data?.download_url;
    if (!url) return { error: "The transcript is not ready yet. Wait a few minutes after the meeting ends and try again." };
    const tr = await fetch(url);
    const parts = (await tr.json().catch(() => null)) as { participant?: { name?: string }; words?: { text: string }[] }[] | null;
    if (!Array.isArray(parts)) return { error: "The transcript could not be read yet. Try again in a few minutes." };
    const text = parts.map((p) => `${p.participant?.name ?? "Speaker"}: ${(p.words ?? []).map((w) => w.text).join(" ")}`).join("\n");
    return { text };
  } catch (e) {
    logIntegration({ service: "recall", action: "get transcript", ok: false, detail: (e as Error).message });
    return { error: "We could not reach Recall. Please try again." };
  }
}
