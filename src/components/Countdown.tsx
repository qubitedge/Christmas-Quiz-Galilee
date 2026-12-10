"use client";
import { useEffect, useRef, useState } from "react";
import { sfx } from "@/lib/sound";

/** Display-only ring. The server deadline is what actually counts. */
export function Countdown({ deadline, remaining, total, now, onDone }: {
  deadline: number | null; remaining: number | null; total: number; now: () => number; onDone?: () => void;
}) {
  const [, tick] = useState(0);
  const fired = useRef<number | null>(null);
  const lastSec = useRef(0);
  useEffect(() => {
    const t = setInterval(() => tick((x) => x + 1), 100);
    return () => clearInterval(t);
  }, []);

  const left = deadline ? Math.max(0, deadline - now()) : Math.max(0, remaining ?? 0);
  useEffect(() => {
    if (deadline && left === 0 && fired.current !== deadline) {
      fired.current = deadline;
      onDone?.();
    }
  });

  const C = 2 * Math.PI * 44;
  const secs = Math.ceil(left / 1000);
  useEffect(() => {
    if (deadline && secs !== lastSec.current && secs > 0 && secs <= 5) sfx.tick();
    lastSec.current = secs;
  }, [secs, deadline]);
  return (
    <div className={`timer${secs <= 5 ? " urgent" : ""}`} role="timer" aria-label={`${secs} seconds left`}>
      <svg viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="44" className="track" />
        <circle cx="50" cy="50" r="44" className="bar" strokeDasharray={C}
          strokeDashoffset={C * (1 - Math.min(1, left / (total * 1000)))} />
      </svg>
      <span>{secs}</span>
    </div>
  );
}
