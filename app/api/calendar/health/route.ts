import { getBusy, GoogleError } from "@/lib/googleCalendar";

// Visit /api/calendar/health to see if Google Calendar is working right now.
// {"ok":true} = fine. Anything else shows the exact Google error (for example invalid_grant = token expired).
export async function GET() {
  try {
    await getBusy(new Date(), new Date(Date.now() + 60 * 60 * 1000));
    return Response.json({ ok: true });
  } catch (e) {
    const err = e instanceof GoogleError ? e : new GoogleError("unknown", (e as Error).message);
    return Response.json({ ok: false, code: err.code, error: err.message }, { status: 500 });
  }
}
