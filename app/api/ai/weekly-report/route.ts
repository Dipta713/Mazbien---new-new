import { getSessionInfo } from "@/lib/supabase/server";
import { failJson, logIntegration } from "@/lib/integrationLog";
import { AiError, REPORT_MODEL, askOpenRouter, friendlyAiMessage } from "@/lib/openrouter";
import { one } from "@/lib/format";

export const maxDuration = 60;

const DAY = 86_400_000;

const SYSTEM = `You write a short weekly activity report for the owner of Mazbien IntelliHub, a Calgary AI training company.
You get JSON with counts for this week and last week.
Rules:
- 90 to 140 words, plain text, no markdown, no bullet symbols, 2 or 3 short paragraphs.
- Use ONLY the numbers in the JSON. Never invent numbers, names or causes.
- Say what went up, down or stayed flat compared with last week, using the actual change (for example "up from 2 to 5").
- Mention the most common industry and the most chosen package if the JSON has them.
- You may suggest one simple follow-up action. Do not guess why numbers changed; say what the data shows.
- If everything is zero, say it was a quiet week and suggest one way to get more signups.`;

export async function POST() {
  const { supabase, user, isConsultant } = await getSessionInfo();
  if (!user) return failJson("app", "unauthorized", "Please sign in again.", 401);
  if (!isConsultant) return failJson("app", "forbidden", "Only consultants can do this.", 403);

  const now = Date.now();
  const thisStart = now - 7 * DAY;
  const prevStart = now - 14 * DAY;
  const inThis = (iso: string | null) => !!iso && Date.parse(iso) >= thisStart && Date.parse(iso) <= now;
  const inPrev = (iso: string | null) => !!iso && Date.parse(iso) >= prevStart && Date.parse(iso) < thisStart;

  const [asm, choices, msgs] = await Promise.all([
    supabase.from("assessments").select("status,created_at,submitted_at,organizations(industry)").limit(2000),
    supabase.from("assessment_package_choices").select("chosen_at,paid_at,deposit_status,packages(name)").limit(2000),
    supabase.from("contact_messages").select("created_at").limit(2000),
  ]);
  if (asm.error) {
    logIntegration({ service: "openrouter", action: "weekly report stats", ok: false, detail: asm.error.message });
    return failJson("app", "db_error", "We could not read the signup data. Please try again.", 500);
  }

  const A = (asm.data ?? []) as unknown as { status: string; created_at: string; submitted_at: string | null; organizations: { industry: string | null } | { industry: string | null }[] | null }[];
  const C = (choices.data ?? []) as unknown as { chosen_at: string; paid_at: string | null; deposit_status: string; packages: { name: string } | { name: string }[] | null }[];
  const M = (msgs.data ?? []) as { created_at: string }[];

  const top = (list: (string | null | undefined)[]) => {
    const counts = new Map<string, number>();
    list.filter(Boolean).forEach((k) => counts.set(k as string, (counts.get(k as string) ?? 0) + 1));
    const best = [...counts.entries()].sort((x, y) => y[1] - x[1])[0];
    return best ? `${best[0]} (${best[1]})` : null;
  };

  const stats = {
    period: "last 7 days vs the 7 days before",
    assessments_started: { this_week: A.filter((a) => inThis(a.created_at)).length, last_week: A.filter((a) => inPrev(a.created_at)).length },
    assessments_submitted: { this_week: A.filter((a) => inThis(a.submitted_at)).length, last_week: A.filter((a) => inPrev(a.submitted_at)).length },
    deposits_paid: { this_week: C.filter((c) => inThis(c.paid_at)).length, last_week: C.filter((c) => inPrev(c.paid_at)).length },
    contact_messages: { this_week: M.filter((m) => inThis(m.created_at)).length, last_week: M.filter((m) => inPrev(m.created_at)).length },
    still_waiting_for_review: A.filter((a) => a.status === "submitted").length,
    top_industry_this_week: top(A.filter((a) => inThis(a.submitted_at)).map((a) => one(a.organizations)?.industry)),
    most_chosen_package_this_week: top(C.filter((c) => inThis(c.chosen_at)).map((c) => one(c.packages)?.name)),
  };

  try {
    const body = await askOpenRouter({ model: REPORT_MODEL, system: SYSTEM, user: JSON.stringify(stats, null, 2), action: "weekly report", maxTokens: 2000 });
    const createdAt = new Date().toISOString();
    const { error } = await supabase.from("weekly_reports").insert({ body, stats, model: REPORT_MODEL });
    if (error) logIntegration({ service: "openrouter", action: "save weekly report", ok: false, detail: error.message });
    return Response.json({ ok: true, body, createdAt, saved: !error });
  } catch (e) {
    const err = e instanceof AiError ? e : new AiError("unknown", (e as Error).message);
    return failJson("openrouter", err.code, friendlyAiMessage(err));
  }
}
