"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { bgUrl, supabase } from "./supabase";
import { duck, sfx, silence } from "./sound";

export type Option = "A" | "B" | "C" | "D";
export const OPTIONS: Option[] = ["A", "B", "C", "D"];

export type Row = {
  id: string; name: string; points: number; correct: number; time_ms: number;
  last_points: number; rank: number; prev_rank: number;
};

export type GameState = {
  server_now: number;
  session: {
    id: string; code: string; current: number; total: number; timer: number; players: number; theme?: string;
    status: "DRAFT" | "WAITING" | "ACTIVE" | "PAUSED" | "COMPLETED" | "CANCELLED";
  };
  question: null | {
    id: string; number: number; category: string; text: string; options: Record<Option, string>;
    status: "PENDING" | "ACTIVE" | "CLOSED" | "REVEALED";
    deadline_ms: number | null; remaining_ms: number | null;
    correct: Option | null; explanation: string | null; answered: number;
    // Telugu, shown under the English; absent until telugu.sql is run, null where not translated
    text_te?: string | null; options_te?: Record<Option, string | null>; explanation_te?: string | null;
  };
  leaderboard: Row[] | null;
};

/** Live public game state: loads from Postgres, then follows broadcasts on the private channel game:<CODE>. */
export function useGame(code: string, me?: { id: string; name: string } | null) {
  const [state, setState] = useState<GameState | null | undefined>(undefined);
  const [online, setOnline] = useState<string[]>([]);
  const offset = useRef(0); // server clock − device clock, for the display-only countdown

  const apply = useCallback((s: GameState | null) => {
    if (!s) return setState(null);
    setState((prev) => {
      if (prev && prev.server_now > s.server_now) return prev; // ignore out-of-order messages
      offset.current = s.server_now - Date.now();
      return s;
    });
  }, []);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.rpc("get_public_state", { p_code: code });
    if (!error) apply(data as GameState | null);
  }, [code, apply]);

  useEffect(() => {
    refresh();
    const ch = supabase.channel(`game:${code}`, { config: { private: true, presence: { key: me?.id ?? "" } } });
    ch.on("broadcast", { event: "*" }, ({ payload }) => apply(payload as GameState))
      .on("presence", { event: "sync" }, () => setOnline(Object.keys(ch.presenceState())))
      .subscribe((status) => {
        if (status !== "SUBSCRIBED") return;
        refresh(); // catch anything missed while connecting
        if (me) ch.track({ name: me.name });
      });
    const onVisible = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", refresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", refresh);
      supabase.removeChannel(ch);
    };
  }, [code, me?.id, me?.name, refresh, apply]); // eslint-disable-line react-hooks/exhaustive-deps

  const now = useCallback(() => Date.now() + offset.current, []);
  return { state, online, refresh, now };
}

/** Lets any screen close a question the moment its timer hits zero. Idempotent on the server. */
export function finalize(questionId: string) {
  setTimeout(() => supabase.rpc("finalize_question", { p_sq: questionId }), 300);
}

/** Plays festive sounds on game transitions and ducks the music while a question is open. */
export function useGameSounds(state: GameState | null | undefined, { chimeOnReveal = false } = {}) {
  const prev = useRef<GameState | null>(null);
  useEffect(() => {
    const p = prev.current;
    prev.current = state ?? null;
    if (!state || !p) return; // never play on first load
    const q = state.question;
    if (q?.status === "ACTIVE" && q.id !== p.question?.id) sfx.jingle();
    if (chimeOnReveal && q?.status === "REVEALED" && p.question?.status !== "REVEALED") sfx.correct();
    if (state.session.status === "COMPLETED" && p.session.status !== "COMPLETED") sfx.fanfare();
    if (state.session.status === "WAITING" && state.session.players > p.session.players) sfx.join();
  }, [state, chimeOnReveal]);
  const open = state?.question?.status === "ACTIVE" && state.session.status === "ACTIVE";
  useEffect(() => { duck(open); }, [open]);
}

export const isChristmas = (theme?: string | null) => !theme || theme === "CHRISTMAS";
export const catLabel = (c: string) => (c === "BIBLE" ? "Bible" : c === "CHRISTMAS" ? "Christmas" : c);

/** The education platform's built-in subjects (hosts can still type any other subject). */
export const SUBJECTS: [name: string, icon: string][] = [
  ["AI", "🤖"], ["Machine Learning", "📈"], ["Python", "🐍"], ["Data Science", "📊"], ["Web Development", "🌐"],
  ["Maths", "➗"], ["Science", "🔬"], ["General Knowledge", "🌍"], ["Cybersecurity", "🔐"], ["Databases", "🗄️"],
  ["Learning Analytics & Predictive AI", "🎓"],
];
/** Theme of a mixed game that draws questions from every subject. */
export const ALL_SUBJECTS = "All Subjects";
export const themeSlug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** Christmas is the default look. Any other theme (an education subject) gets its own backdrop and no music. */
export function useTheme(theme?: string | null) {
  useEffect(() => {
    const root = document.documentElement;
    if (isChristmas(theme)) return void delete root.dataset.theme;
    const slug = themeSlug(theme!);
    root.dataset.theme = slug;
    root.style.setProperty("--subject-bg", `url("${bgUrl(slug)}")`);
    silence();
    return () => { delete root.dataset.theme; root.style.removeProperty("--subject-bg"); };
  }, [theme]);
}
