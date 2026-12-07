"use client";
import { useState } from "react";

// Opens the Google Meet and shows a notice that the AI note-taker is starting.
export default function MeetLink({ href, label, className }: { href: string; label: string; className?: string }) {
  const [started, setStarted] = useState(false);
  return (
    <span className="block">
      <a
        className={className}
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={() => setStarted(true)}
      >
        {label}
      </a>
      {started && (
        <span role="status" className="mt-2 block rounded-xl bg-paper p-3 text-sm text-ink/80">
          AI note-taker is starting. A bot called &ldquo;Mazbien Notetaker&rdquo; will join this Google Meet to record and take notes.
          By staying in the meeting you agree to this. Notes are written by AI and may contain mistakes.
        </span>
      )}
    </span>
  );
}
