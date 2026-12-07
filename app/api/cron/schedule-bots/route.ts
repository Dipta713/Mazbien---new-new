import { logIntegration } from "@/lib/integrationLog";
import { markEventBot, upcomingMeetEvents } from "@/lib/googleCalendar";
import { recallConfigured, scheduleBot } from "@/lib/recall";

export const maxDuration = 60;

// "Always on" note-taker: looks at the consultant's Google Calendar and sends the bot to EVERY meeting that has a Meet link.
// Meetings that already have a bot are skipped (the bot id is saved on the Google event).
// Vercel Cron calls this (see vercel.json) with "Authorization: Bearer <CRON_SECRET>".
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!recallConfigured()) return Response.json({ ok: false, error: "RECALL_API_KEY is not set" }, { status: 503 });

  try {
    const events = await upcomingMeetEvents(36);
    let scheduled = 0, skipped = 0, failed = 0;
    for (const ev of events) {
      if (ev.botId) { skipped++; continue; }
      const botId = await scheduleBot(ev.meetLink, ev.startISO);
      if (!botId) { failed++; continue; }
      await markEventBot(ev.id, botId).catch((e) => logIntegration({ service: "recall", action: "mark event", ok: false, detail: (e as Error).message }));
      scheduled++;
    }
    return Response.json({ ok: true, found: events.length, scheduled, skipped, failed });
  } catch (e) {
    logIntegration({ service: "cron", action: "schedule bots", ok: false, detail: (e as Error).message });
    return Response.json({ ok: false, error: (e as Error).message }, { status: 502 });
  }
}
