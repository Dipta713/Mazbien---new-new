// Sends email with Resend (free, no card). If RESEND_API_KEY is empty, email is skipped and nothing breaks.
// Note: Resend's test sender (onboarding@resend.dev) only delivers to the email you signed up to Resend with,
// unless you verify your own domain and set EMAIL_FROM.
import { logIntegration } from "@/lib/integrationLog";

export async function sendEmail(args: { to: string; subject: string; html: string; assessmentId?: string; replyTo?: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !args.to) {
    logIntegration({ service: "email", action: "send", ok: true, detail: "skipped (no RESEND_API_KEY or no recipient)", assessmentId: args.assessmentId });
    return false;
  }
  try {
    const payload: Record<string, unknown> = {
      from: process.env.EMAIL_FROM || "Mazbien IntelliHub <onboarding@resend.dev>",
      to: [args.to],
      subject: args.subject,
      html: args.html,
    };
    if (args.replyTo) payload.reply_to = args.replyTo;
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      logIntegration({ service: "email", action: "send", ok: false, status: res.status, detail: j.message ?? "send failed", assessmentId: args.assessmentId });
      return false;
    }
    logIntegration({ service: "email", action: "send", ok: true, assessmentId: args.assessmentId });
    return true;
  } catch (e) {
    logIntegration({ service: "email", action: "send", ok: false, detail: (e as Error).message, assessmentId: args.assessmentId });
    return false;
  }
}

/** Escape text before putting it inside an HTML email. */
export function esc(s: unknown): string {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
