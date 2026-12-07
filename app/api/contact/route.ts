import { createClient } from "@/lib/supabase/server";
import { failJson, logIntegration } from "@/lib/integrationLog";
import { esc, sendEmail } from "@/lib/email";

// Saves the contact form to Supabase AND emails it to OWNER_EMAIL (reply-to = the visitor).
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const first = String(body.first_name ?? "").trim().slice(0, 80);
  const last = String(body.last_name ?? "").trim().slice(0, 80);
  const email = String(body.email ?? "").trim().slice(0, 200);
  const phone = String(body.phone ?? "").trim().slice(0, 40);
  const message = String(body.message ?? "").trim().slice(0, 5000);

  // Hidden "website" field: real people leave it empty, bots fill it in. Pretend success.
  if (body.website) return Response.json({ ok: true });

  if (!first || !last || !message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return failJson("app", "bad_request", "Please fill in your name, a valid email and a message.", 400);
  }

  // 1) Save a copy in Supabase
  let saved = false;
  try {
    const supabase = createClient();
    const { error } = await supabase.from("contact_messages").insert({ first_name: first, last_name: last, email, phone: phone || null, message });
    saved = !error;
    if (error) logIntegration({ service: "email", action: "save contact message", ok: false, detail: error.message });
  } catch (e) {
    logIntegration({ service: "email", action: "save contact message", ok: false, detail: (e as Error).message });
  }

  // 2) Email it to the owner
  const to = process.env.OWNER_EMAIL ?? "";
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px">
    <h2 style="color:#E8590C;margin:0 0 12px">New message from the Mazbien website</h2>
    <p><b>Name:</b> ${esc(first)} ${esc(last)}<br><b>Email:</b> <a href="mailto:${esc(email)}">${esc(email)}</a><br><b>Phone:</b> ${esc(phone) || "not given"}</p>
    <p style="white-space:pre-wrap;background:#FFF4EC;padding:14px;border-radius:10px">${esc(message)}</p>
    <p style="color:#666;font-size:13px">Just hit Reply to answer ${esc(first)} directly.</p></div>`;
  const emailed = await sendEmail({ to, subject: `New website message from ${first} ${last}`, html, replyTo: email });

  if (!saved && !emailed) {
    return failJson("email", "contact_failed", "We could not send that. Please try again or email us directly.");
  }
  return Response.json({ ok: true, emailed });
}
