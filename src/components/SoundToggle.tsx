"use client";
import { useEffect, useState } from "react";
import { setSoundOn } from "@/lib/sound";

/** Browsers only allow audio after a tap, so sound starts from this button (or the first tap, if it was left on). */
export function SoundToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    if (localStorage.getItem("quiz-sound") !== "on") return;
    setOn(true);
    const start = (e: PointerEvent) => {
      if ((e.target as Element).closest(".sound-toggle") || document.documentElement.dataset.theme) return;
      setSoundOn(true);
    };
    window.addEventListener("pointerdown", start, { once: true });
    return () => window.removeEventListener("pointerdown", start);
  }, []);

  return (
    <button
      className="sound-toggle"
      aria-pressed={on}
      aria-label={on ? "Turn music and sounds off" : "Turn on Jingle Bells music and sounds"}
      title={on ? "Music on" : "Music off"}
      onClick={() => { setSoundOn(!on); setOn(!on); }}
    >
      <span className="bell" aria-hidden>{on ? "🔔" : "🔕"}</span>
    </button>
  );
}
