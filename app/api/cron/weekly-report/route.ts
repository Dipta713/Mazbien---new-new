import { adminClient } from "@/lib/supabase/admin";
import { logIntegration } from "@/lib/integrationLog";
import { AiError, REPORT_MODEL, askOpenRouter } from "@/lib/openrouter";
import { sendEmail } from "@/lib/email";

export const maxDuration = 60;
const DAY = 86_400_000;

const SYSTEM = `You write a short weekly report for the owner of Mazbien IntelliHub, a Calgary AI training company.
You get JSON with counts for this week and last week.
Rules: 80 to 130 words, plain text, no markdown, 2 short paragraphs. Use ONLY the numbers in the JSON.
Say what went up, down or stayed flat (for example "up from 2 to 5"). Lead with new user signups.
Do not guess why numbers changed. Suggest one simple follow-up action. If everything is zero, call it a quiet week.`;

// Vercel Cron calls this every Monday (see vercel.json) and sends "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const db = adminClient();
  const owner = process.env.OWNER_EMAIL;
  if (!db || !owner) return Response.json({ ok: false, error: "SUPABASE_SERVICE_ROLE_KEY or OWNER_EMAIL is missing" }, { status: 503 });

  const now = Date.now();
  const thisStart = now - 7 * DAY, prevStart = now - 14 * DAY;
  const inThis = (iso?: string | null) => !!iso && Date.parse(iso) >= thisStart;
  const inPrev = (iso?: string | null) => !!iso && Date.parse(iso) >= prevStart && Date.parse(iso) < thisStart;
  const pair = (rows: (string | null | undefined)[]) => ({ this_week: rows.filter(inThis).length, last_week: rows.filter(inPrev).length });

  const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
  const [asm, choices, msgs] = await Promise.all([
    db.from("assessments").select("created_at,submitted_at").limit(2000),
    db.from("assessment_package_choices").select("paid_at").limit(2000),
    db.from("contact_messages").select("created_at").limit(2000),
  ]);

  const stats = {
    period: "last 7 days vs the 7 days before",
    new_user_signups: pair((users?.users ?? []).map((u) => u.created_at)),
    assessments_started: pair((asm.data ?? []).map((a) => a.created_at)),
    assessments_submitted: pair((asm.data ?? []).map((a) => a.submitted_at)),
    deposits_paid: pair((choices.data ?? []).map((c) => c.paid_at)),
    contact_messages: pair((msgs.data ?? []).map((m) => m.created_at)),
  };

  try {
    const body = await askOpenRouter({ model: REPORT_MODEL, system: SYSTEM, user: JSON.stringify(stats, null, 2), action: "cron weekly report", maxTokens: 2000 });
    await db.from("weekly_reports").insert({ body, stats, model: REPORT_MODEL });
    const html = `<div style="font-family:sans-serif;max-width:560px"><h2>Mazbien weekly report</h2><p style="white-space:pre-wrap">${body.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p><p style="color:#888;font-size:12px">AI-written from your Supabase counts.</p></div>`;
    const sent = await sendEmail({ to: owner, subject: "Mazbien weekly report", html });
    return Response.json({ ok: true, emailed: sent });
  } catch (e) {
    const msg = e instanceof AiError ? `${e.code}: ${e.message}` : (e as Error).message;
    logIntegration({ service: "cron", action: "weekly report", ok: false, detail: msg });
    return Response.json({ ok: false, error: msg }, { status: 502 });
  }
}
