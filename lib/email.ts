// Sends email so CLIENTS get their receipts, not just the owner.
//
// Two ways to send, tried in this order:
//  1) Resend  - used when EMAIL_FROM is set (a domain you verified at resend.com/domains),
//               or when the email is going to OWNER_EMAIL. Resend's free test mode can ONLY
//               deliver to the account owner's own address, which is why clients got nothing.
//  2) Gmail   - used for everyone else. It sends from the same Google account that runs the
//               calendar (needs the gmail.send permission on GOOGLE_REFRESH_TOKEN).
//
// Nothing here ever throws. If both fail the page still works and the failure is in the Vercel logs.
import { logIntegration } from "@/lib/integrationLog";
import { accessToken, calendarConfigured } from "@/lib/googleCalendar";

type Mail = { to: string; subject: string; html: string; assessmentId?: string; replyTo?: string };

const clean = (s: string) => s.replace(/[\r\n]+/g, " ").trim(); // stops header injection

async function sendViaResend(m: Mail): Promise<boolean> {
  const key = process.env.RESEND_API_KEY!;
  try {
    const payload: Record<string, unknown> = {
      from: process.env.EMAIL_FROM || "Mazbien IntelliHub <onboarding@resend.dev>",
      to: [clean(m.to)],
      subject: clean(m.subject),
      html: m.html,
    };
    if (m.replyTo) payload.reply_to = clean(m.replyTo);
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      logIntegration({ service: "email", action: "send (resend)", ok: false, status: res.status, detail: j.message ?? "send failed", assessmentId: m.assessmentId });
      return false;
    }
    logIntegration({ service: "email", action: "send (resend)", ok: true, assessmentId: m.assessmentId });
    return true;
  } catch (e) {
    logIntegration({ service: "email", action: "send (resend)", ok: false, detail: (e as Error).message, assessmentId: m.assessmentId });
    return false;
  }
}

async function sendViaGmail(m: Mail): Promise<boolean> {
  try {
    const token = await accessToken();
    const encodeWord = (s: string) => `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`;
    const sender = clean(process.env.GMAIL_SENDER || process.env.OWNER_EMAIL || "");
    const bodyB64 = Buffer.from(m.html, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n");
    const mime = [
      `From: ${encodeWord("Mazbien IntelliHub")} <${sender}>`,
      `To: ${clean(m.to)}`,
      m.replyTo ? `Reply-To: ${clean(m.replyTo)}` : "",
      `Subject: ${encodeWord(clean(m.subject))}`,
      "MIME-Version: 1.0",
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      bodyB64,
    ].filter((l, i) => l !== "" || i >= 5).join("\r\n");
    const raw = Buffer.from(mime, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ raw }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      logIntegration({ service: "email", action: "send (gmail)", ok: false, status: res.status, detail: j?.error?.message ?? "send failed", assessmentId: m.assessmentId });
      return false;
    }
    logIntegration({ service: "email", action: "send (gmail)", ok: true, assessmentId: m.assessmentId });
    return true;
  } catch (e) {
    logIntegration({ service: "email", action: "send (gmail)", ok: false, detail: (e as Error).message, assessmentId: m.assessmentId });
    return false;
  }
}

export async function sendEmail(args: Mail): Promise<boolean> {
  if (!args.to) {
    logIntegration({ service: "email", action: "send", ok: true, detail: "skipped (no recipient)", assessmentId: args.assessmentId });
    return false;
  }
  const owner = (process.env.OWNER_EMAIL ?? "").trim().toLowerCase();
  const resendCanDeliver = !!process.env.RESEND_API_KEY && (!!process.env.EMAIL_FROM || args.to.trim().toLowerCase() === owner);

  if (resendCanDeliver && (await sendViaResend(args))) return true;
  if (calendarConfigured() && (await sendViaGmail(args))) return true;

  if (!resendCanDeliver && !calendarConfigured()) {
    logIntegration({ service: "email", action: "send", ok: false, detail: "no way to send: set EMAIL_FROM (verified Resend domain) or the Google keys", assessmentId: args.assessmentId });
  }
  return false;
}

/** Escape text before putting it inside an HTML email. */
export function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
