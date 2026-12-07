"use client";
import { useState } from "react";
import { Sparkles } from "lucide-react";

export default function WeeklyReport({ initial }: { initial: { body: string; created_at: string } | null }) {
  const [report, setReport] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function generate() {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/ai/weekly-report", { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) setReport({ body: json.body, created_at: json.createdAt });
      else setErr(json?.error?.userMessage ?? "The report is not available right now. Please try again later.");
    } catch {
      setErr("We could not reach the server. Please try again.");
    }
    setBusy(false);
  }

  return (
    <div className="panel mt-8 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Weekly report</h2>
          <p className="text-sm text-ink/55">The numbers come from your database. The AI only explains them.</p>
        </div>
        <button onClick={generate} disabled={busy} className="btn btn-dark !py-2.5"><Sparkles size={16} /> {busy ? "Writing…" : report ? "Write a new report" : "Write this week's report"}</button>
      </div>
      {err && <p role="alert" className="mt-4 rounded-xl bg-pink-soft p-3 text-sm font-semibold text-pink">{err}</p>}
      {report && (
        <div className="mt-4 rounded-2xl bg-paper p-4">
          <p className="whitespace-pre-wrap text-ink/85">{report.body}</p>
          <p className="mt-3 text-xs text-ink/50">Written {new Date(report.created_at).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })} · AI-written, check before sharing</p>
        </div>
      )}
    </div>
  );
}
