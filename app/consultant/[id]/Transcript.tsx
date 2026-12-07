"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";

export default function Transcript({ assessmentId, saved }: { assessmentId: string; saved: { summary: string; at: string | null } | null }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function fromMeet() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/ai/meeting-notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assessmentId }) });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setResult({ summary: json.summary, at: json.savedAt });
      else setErr(json?.error?.userMessage ?? "Could not get the meeting notes. Please try again later.");
    } catch {
      setErr("We could not reach the server. Please try again.");
    }
    setBusy(false);
  }

  async function run() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/ai/transcript", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assessmentId, transcript: text }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) { setResult({ summary: json.summary, at: json.savedAt }); setText(""); }
      else setErr(json?.error?.userMessage ?? "The summary is not available right now. Please try again later.");
    } catch {
      setErr("We could not reach the server. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div className="panel p-6">
      <h2 className="text-xl font-bold">Meeting summary and action items</h2>
      <p className="mt-1 text-sm text-ink/55">Paste a meeting transcript. A free AI model may log what you send, so use practice transcripts only, not real client details.</p>
      <button onClick={fromMeet} disabled={busy} className="btn btn-dark mt-3 !py-2.5"><Sparkles size={16} /> {busy ? "Working…" : "Get notes from the Google Meet"}</button>
      <p className="mt-1 text-xs text-ink/50">Works for video bookings. The Mazbien Notetaker bot joins when the meeting starts. Click this a few minutes after it ends. Tell clients the meeting is recorded.</p>
      <textarea className="input mt-3" rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the transcript here…" />
      <button onClick={run} disabled={busy || text.trim().length < 80} className="btn btn-dark mt-2 !py-2.5"><Sparkles size={16} /> {busy ? "Writing…" : "Summarize meeting"}</button>
      {err && <p role="alert" className="mt-3 rounded-xl bg-pink-soft p-3 text-sm font-semibold text-pink">{err}</p>}
      {result && (
        <div className="mt-4 rounded-2xl bg-paper p-4">
          <p className="whitespace-pre-wrap text-ink/85">{result.summary}</p>
          <p className="mt-3 text-xs text-ink/50">{result.at ? `Saved ${new Date(result.at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })} · ` : ""}AI-written, check before sharing</p>
        </div>
      )}
    </div>
  );
}
