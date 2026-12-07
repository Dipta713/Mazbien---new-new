import { createClient } from "@/lib/supabase/server";
import { createEvent, freeSlots, getBusy, GoogleError, SLOT_MINUTES } from "@/lib/googleCalendar";
import { failJson, logIntegration } from "@/lib/integrationLog";
import { sendEmail } from "@/lib/email";
import { getQuote } from "@/lib/quote";
import { bookingEmail } from "@/lib/emailTemplates";
import { scheduleBot } from "@/lib/recall";

export async function POST(req: Request) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return failJson("app", "unauthorized", "Please sign in again.", 401);

  const { assessmentId, startISO, type, address } = await req.json().catch(() => ({}));
  if (!assessmentId || !startISO || !["video", "in_person"].includes(type)) return failJson("app", "bad_request", "Missing booking details.", 400);

  // RLS: this only returns a row if the signed-in user owns the assessment.
  const { data: a } = await supabase.from("assessments").select("id,organizations(name)").eq("id", assessmentId).maybeSingle();
  if (!a) return failJson("app", "not_found", "We could not find that assessment.", 404);
  const org = Array.isArray(a.organizations) ? a.organizations[0] : a.organizations;

  // Booking is locked until the $100 deposit is paid (checked here too, not only in the page).
  const { data: choice } = await supabase.from("assessment_package_choices").select("deposit_status").eq("assessment_id", assessmentId).maybeSingle();
  if (!choice || choice.deposit_status === "none") return failJson("app", "deposit_required", "Pay the $100 deposit first to book a time.", 402);
  const startMs = Date.parse(startISO);
  if (Number.isNaN(startMs) || startMs < Date.now()) return failJson("app", "bad_time", "Pick a time in the future.", 400);
  const endMs = startMs + SLOT_MINUTES * 60000;

  // If Google fails, we still save the booking (without a calendar event) so the client is not stuck.
  let ev: { eventId: string; meetLink: string | null } = { eventId: "manual", meetLink: null };
  try {
    // Check again right before booking, in case someone took the slot a minute ago.
    const busy = await getBusy(new Date(startMs), new Date(endMs));
    if (freeSlots(busy).every((s) => s.start !== startMs)) return failJson("google_calendar", "slot_taken", "That time was just taken. Please pick another one.", 409);
    ev = await createEvent({
      startISO: new Date(startMs).toISOString(), endISO: new Date(endMs).toISOString(),
      clientEmail: user.email ?? "", orgName: org?.name ?? "Client", type, location: address,
    });
    logIntegration({ service: "google_calendar", action: "events.insert", ok: true, assessmentId });
  } catch (e) {
    const err = e instanceof GoogleError ? e : new GoogleError("unknown", (e as Error).message);
    logIntegration({ service: "google_calendar", action: "events.insert", ok: false, status: err.status, detail: `${err.code}: ${err.message} (saved without calendar event)`, assessmentId });
  }

  // Free note-taker: a bot joins the Google Meet when it starts. If this fails the booking still stands.
  const botId = type === "video" && ev.meetLink ? await scheduleBot(ev.meetLink, new Date(startMs).toISOString(), assessmentId) : null;

  const { error } = await supabase.from("consultations").upsert({
    assessment_id: assessmentId, starts_at: new Date(startMs).toISOString(), ends_at: new Date(endMs).toISOString(),
    meeting_type: type, client_address: address ?? null, meet_link: ev.meetLink, google_event_id: ev.eventId,
  }, { onConflict: "assessment_id" });
  if (error) {
    logIntegration({ service: "google_calendar", action: "consultations.upsert", ok: false, detail: error.message, assessmentId });
    return failJson("app", "db_error", "We could not save your booking. Please try again or message the consultant.", 500);
  }

  // Saved separately so a missing 006 migration can never break a booking.
  if (botId) {
    const { error: botErr } = await supabase.from("consultations").update({ recall_bot_id: botId }).eq("assessment_id", assessmentId);
    if (botErr) logIntegration({ service: "recall", action: "save bot id", ok: false, detail: `${botErr.message} (run supabase/migrations/006_recall_bot.sql)`, assessmentId });
  }

  // Booking email with the meeting details and the total. If this fails the booking still stands.
  let emailSent = false;
  const quote = await getQuote(supabase, assessmentId);
  if (quote) {
    const when = new Date(startMs).toLocaleString("en-CA", { timeZone: "America/Edmonton", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
    const mail = bookingEmail(quote, { when, type, meetLink: ev.meetLink, address, dashboardUrl: `${new URL(req.url).origin}/dashboard/${assessmentId}` });
    emailSent = await sendEmail({ to: user.email ?? "", assessmentId, subject: mail.subject, html: mail.html });
  }
  return Response.json({ ok: true, startsAt: new Date(startMs).toISOString(), meetLink: ev.meetLink, emailSent });
}
