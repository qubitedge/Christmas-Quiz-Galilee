"use client";
import Link from "next/link";
import QRCode from "qrcode";
import { use, useEffect, useState } from "react";
import { Confetti } from "@/components/Confetti";
import { Countdown } from "@/components/Countdown";
import { Leaderboard, Podium } from "@/components/Leaderboard";
import { catLabel, finalize, isChristmas, OPTIONS, useGame, useGameSounds, useTheme, type GameState } from "@/lib/game";
import { EDU } from "@/lib/site";
import { sfx } from "@/lib/sound";
import { supabase } from "@/lib/supabase";

type Player = { id: string; display_name: string };

export default function LivePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [code, setCode] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    supabase.from("quiz_sessions").select("join_code,theme").eq("id", id).maybeSingle()
      .then(({ data }) => setCode(data && isChristmas(data.theme) !== EDU ? data.join_code : null));
  }, [id]);
  if (code === undefined) return <div className="card center"><p className="muted">Loading…</p></div>;
  if (!code) {
    return (
      <div className="card center stack">
        <h2>Competition not found</h2>
        <p className="muted">It may not exist, or you&apos;re not signed in as admin.</p>
        <Link href="/admin" className="btn">Go to dashboard</Link>
      </div>
    );
  }
  return <Live id={id} code={code} />;
}

function Live({ id, code }: { id: string; code: string }) {
  const { state, online, refresh, now } = useGame(code);
  useGameSounds(state, { chimeOnReveal: true });
  useTheme(state?.session.theme);
  const [players, setPlayers] = useState<Player[]>([]);
  const [answerKey, setAnswerKey] = useState<string | null>(null);
  const [qr, setQr] = useState("");
  const [joinUrl, setJoinUrl] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const count = state?.session.players;
  const qid = state?.question?.id;

  useEffect(() => {
    const url = `${process.env.NEXT_PUBLIC_APP_URL || location.origin}/play/${code}`;
    setJoinUrl(url);
    QRCode.toDataURL(url, { margin: 1, width: 320, color: { dark: "#143C30", light: "#F8F5EA" } }).then(setQr);
  }, [code]);
  useEffect(() => {
    supabase.from("participants").select("id,display_name").eq("session_id", id).order("joined_at")
      .then(({ data }) => setPlayers(data ?? []));
  }, [id, count]);
  useEffect(() => {
    setAnswerKey(null);
    if (qid) supabase.from("session_questions").select("correct_option").eq("id", qid).single()
      .then(({ data }) => setAnswerKey(data?.correct_option ?? null));
  }, [qid]);

  async function call(fn: string, args: object = { p_session: id }) {
    setBusy(true); setError("");
    const { error } = await supabase.rpc(fn, args);
    if (error) setError(error.message);
    await refresh();
    setBusy(false);
  }

  if (!state) return <div className="card center"><p className="muted">Connecting…</p></div>;
  const s = state.session;
  const q = state.question;

  return (
    <div className="card wide live">
      <header className="admin-head">
        <div>
          <Link href="/admin" className="link small">← Dashboard</Link>
          <h1>Game <span className="mono">{s.code}</span> <span className={`state ${s.status.toLowerCase()}`}>{s.status.toLowerCase()}</span></h1>
        </div>
        <div className="row wrap">
          {s.status === "ACTIVE" && <button className="btn ghost small" disabled={busy} onClick={() => call("admin_pause")}>Pause</button>}
          {s.status === "PAUSED" && <button className="btn gold small" disabled={busy} onClick={() => call("admin_resume")}>Resume</button>}
        </div>
      </header>
      {error && <p className="error" role="alert">{error}</p>}

      {s.status === "WAITING" && (
        <div className="grid-2">
          <section className="center">
            <p className="eyebrow">Scan to join</p>
            {qr && <img src={qr} alt={`QR code to join game ${s.code}`} className="qr" />}
            <p className="big-code mono">{s.code}</p>
            <p className="small"><a className="link" href={joinUrl} target="_blank">{joinUrl}</a></p>
            <button className="btn ghost small" onClick={() => navigator.clipboard.writeText(joinUrl)}>Copy link</button>
          </section>
          <section>
            <h3>{players.length} player{players.length === 1 ? "" : "s"} joined <span className="muted small">· {online.length} online</span></h3>
            <ul className="players">
              {players.map((p) => (
                <li key={p.id}>
                  <span className={online.includes(p.id) ? "dot on" : "dot"} title={online.includes(p.id) ? "Online" : "Offline"} />
                  {p.display_name}
                  <button className="x" aria-label={`Remove ${p.display_name}`} disabled={busy}
                    onClick={() => confirm(`Remove ${p.display_name}?`) && call("admin_remove_participant", { p_participant: p.id })}>×</button>
                </li>
              ))}
            </ul>
            <button className="btn red big" disabled={busy || !players.length} onClick={() => call("admin_start_game")}>
              Start competition
            </button>
          </section>
        </div>
      )}

      {(s.status === "ACTIVE" || s.status === "PAUSED") && (
        <>
          {!q && <div className="center"><h2>Everyone&apos;s ready.</h2><p className="muted">{players.length} players · {online.length} online</p></div>}
          {q && (
            <section className="projector">
              <div className="q-head">
                <p className="eyebrow">Question {q.number} of {s.total} · {catLabel(q.category)}</p>
                {q.status === "ACTIVE" && (
                  <Countdown deadline={q.deadline_ms} remaining={q.remaining_ms} total={s.timer} now={now} onDone={() => finalize(q.id)} />
                )}
              </div>
              <h2 className="q-text">{q.text}</h2>
              {q.text_te && <p className="te q-te" lang="te">{q.text_te}</p>}
              <div className="options">
                {OPTIONS.map((o) => (
                  <div key={o} data-l={o}
                    className={`opt ${q.status === "REVEALED" ? (o === q.correct ? "correct" : "dim") : ""}`}>
                    <span className="letter">{o}</span>
                    <span>{q.options[o]}{q.options_te?.[o] && <span className="te" lang="te">{q.options_te[o]}</span>}</span>
                    {q.status !== "REVEALED" && o === answerKey && <span className="key" title="Only you can see this">answer</span>}
                  </div>
                ))}
              </div>
              <p className="answered"><b>{q.answered}</b> / {s.players} answered</p>
              {q.status === "REVEALED" && q.explanation && <p className="muted">{q.explanation}</p>}
              {q.status === "REVEALED" && q.explanation_te && <p className="muted" lang="te">{q.explanation_te}</p>}
            </section>
          )}

          <div className="controls">
            {q?.status === "ACTIVE" && (
              <button className="btn ghost" disabled={busy} onClick={() => confirm("Close this question now?") && call("admin_close_question")}>
                Close question now
              </button>
            )}
            {q?.status === "CLOSED" && <button className="btn gold big" disabled={busy} onClick={() => call("admin_reveal")}>Reveal answer & leaderboard</button>}
            {(!q || q.status === "REVEALED") && s.current < s.total && (
              <button className="btn red big" disabled={busy || s.status === "PAUSED"} onClick={() => call("admin_next_question")}>
                {q ? `Next: question ${s.current + 1}` : "Start question 1"} →
              </button>
            )}
            {q?.status === "REVEALED" && (
              <button className={`btn big ${s.current >= s.total ? "red" : "ghost"}`} disabled={busy}
                onClick={() => (s.current >= s.total || confirm("End the game early?")) && call("admin_complete")}>
                Finish &amp; show winner
              </button>
            )}
          </div>

          {q?.status === "REVEALED" && state.leaderboard && (
            <section><h3>Leaderboard</h3><Leaderboard rows={state.leaderboard} /></section>
          )}
        </>
      )}

      {s.status === "COMPLETED" && <Results id={id} state={state} />}
    </div>
  );
}

function Results({ id, state }: { id: string; state: GameState }) {
  const rows = state.leaderboard ?? [];
  const [burst, setBurst] = useState(0);

  async function exportCsv() {
    const { data } = await supabase.from("answers")
      .select("participant_id, points, selected_option, is_correct, elapsed_ms, session_questions(sequence_number)")
      .eq("session_id", id);
    const per = new Map<string, Record<number, string>>();
    for (const a of (data ?? []) as unknown as { participant_id: string; points: number; selected_option: string; session_questions: { sequence_number: number } }[]) {
      const m = per.get(a.participant_id) ?? {};
      m[a.session_questions.sequence_number] = `${a.selected_option}:${a.points}`;
      per.set(a.participant_id, m);
    }
    const qs = Array.from({ length: state.session.total }, (_, i) => i + 1);
    const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [
      ["Rank", "Name", "Points", "Correct", "Correct time (s)", ...qs.map((n) => `Q${n} answer:points`)].map(esc).join(","),
      ...rows.map((r) => [r.rank, r.name, r.points, r.correct, (r.time_ms / 1000).toFixed(3), ...qs.map((n) => per.get(r.id)?.[n] ?? "")].map(esc).join(",")),
    ];
    const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
    Object.assign(document.createElement("a"), { href: url, download: `quiz-${state.session.code}-results.csv` }).click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="center">
      <Confetti key={burst} />
      <p className="eyebrow">Final results</p>
      <h2 className="title winner">{rows[0] ? `${rows[0].name} wins!` : "Game over"}</h2>
      <Podium rows={rows} />
      <Leaderboard rows={rows} />
      <div className="row wrap mt" style={{ justifyContent: "center" }}>
        <button className="btn red" onClick={() => { setBurst((b) => b + 1); sfx.fanfare(); }}>Celebrate again</button>
        <button className="btn gold" onClick={exportCsv}>Export results (CSV)</button>
      </div>
    </section>
  );
}
