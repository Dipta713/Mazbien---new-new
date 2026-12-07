"use client";
import { useState } from "react";

export default function ContactForm() {
  const [done, setDone] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const f = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: f.get("first_name"), last_name: f.get("last_name"), email: f.get("email"),
          phone: f.get("phone"), message: f.get("message"), website: f.get("website"),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ok) setErr(json?.error?.userMessage ?? "We could not send that. Please try again or email us directly.");
      else setDone(true);
    } catch {
      setErr("We could not send that. Please try again or email us directly.");
    }
    setBusy(false);
  }

  if (done) return <p className="mt-8 rounded-2xl bg-mint-soft p-6 font-semibold">Thanks, your message is in. We will reply soon.</p>;

  return (
    <form onSubmit={submit} className="mt-8 grid gap-4 sm:grid-cols-2">
      <label className="text-sm font-semibold">First name<input name="first_name" required className="input mt-1" /></label>
      <label className="text-sm font-semibold">Last name<input name="last_name" required className="input mt-1" /></label>
      <label className="text-sm font-semibold">Email<input name="email" type="email" required className="input mt-1" /></label>
      <label className="text-sm font-semibold">Phone number<input name="phone" type="tel" className="input mt-1" /></label>
      <label className="text-sm font-semibold sm:col-span-2">Message<textarea name="message" required rows={5} className="input mt-1" /></label>
      {/* Spam trap: hidden from people, bots fill it in */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      {err && <p role="alert" className="text-sm text-pink sm:col-span-2">{err}</p>}
      <button disabled={busy} className="btn btn-primary sm:col-span-2 sm:w-fit">{busy ? "Sending…" : "Send message"}</button>
    </form>
  );
}
