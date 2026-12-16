"use client";
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { Confetti } from "@/components/Confetti";
import { Countdown } from "@/components/Countdown";
import { Leaderboard, Podium, Rules } from "@/components/Leaderboard";
import { catLabel, finalize, isChristmas, OPTIONS, useGame, useGameSounds, useTheme, type GameState, type Option } from "@/lib/game";
import { EDU } from "@/lib/site";
import { sfx } from "@/lib/sound";

type Answer = { question_id: string; option: Option };
type Me = { id: string; name: string; answer: Answer | null };

async function api(code: string, body?: object) {
  const res = await fetch(`/api/game/${code}`, body
    ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }
    : { cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong — try again");
  return data;
}

export default function Play({ params }: { params: Promise<{ code: string }> }) {
  const code = use(params).code.toUpperCase();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const { state, now } = useGame(code, me);
  useGameSounds(state);
  useTheme(state?.session.theme);
  const players = state?.session.players;
  const lastPlayers = useRef(players);

  const loadMe = () => api(code).then((d) => setMe(d.me ?? null)).catch(() => setMe(null));
  useEffect(() => { loadMe(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  // Someone left (or the host removed a player): make sure we're still registered.
  useEffect(() => {
    if (me && players !== undefined && lastPlayers.current !== undefined && players < lastPlayers.current) loadMe();
    lastPlayers.current = players;
  }, [players]); // eslint-disable-line react-hooks/exhaustive-deps

  if (state === undefined || me === undefined) return <div className="card center"><p className="muted">Loading…</p></div>;
  // Each website only plays its own games (both share one database).
  if (state === null || isChristmas(state.session.theme) === EDU) {
    return (
      <div className="card center">
        <h2>Game not found</h2>
        <p className="muted">Check the code <b>{code}</b> and try again.</p>
        <Link href="/" className="btn">Back</Link>
      </div>
    );
  }

  const s = state.session;
  if (!me) {
    if (s.status !== "WAITING") {
      return (
        <div className="card center">
          <h2>This competition has started</h2>
          <p className="muted">New players can only join before the first question.</p>
        </div>
      );
    }
    return <JoinForm code={code} players={s.players} onJoined={setMe} />;
  }

  if (s.status === "COMPLETED") return <Final state={state} me={me} />;
  if (s.status === "CANCELLED") return <div className="card center"><h2>This game was cancelled</h2></div>;
  if (s.status === "WAITING") {
    return (
      <div className="card center">
        <p className="eyebrow">You&apos;re in!</p>
        <h1>Welcome, {me.name}</h1>
        <div className="big-number">{s.players}</div>
        <p className="muted">{s.players === 1 ? "player has" : "players have"} joined · waiting for the host to start</p>
        <div className="dots" aria-hidden><span /><span /><span /></div>
        <Rules />
      </div>
    );
  }
  if (!state.question) {
    return (
      <div className="card center">
        <p className="eyebrow">The game has started</p>
        <h1>Get ready, {me.name}!</h1>
        <p className="muted">The first question is coming…</p>
        <div className="dots" aria-hidden><span /><span /><span /></div>
      </div>
    );
  }
  return <QuestionView key={state.question.id} code={code} state={state} me={me} now={now} />;
}

function JoinForm({ code, players, onJoined }: { code: string; players: number; onJoined: (m: Me) => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="card center stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true); setError("");
        try { onJoined((await api(code, { action: "join", name })).me); sfx.jingle(); }
        catch (err) { setError((err as Error).message); }
        setBusy(false);
      }}
    >
      <p className="eyebrow">Game {code}</p>
      <h1>What&apos;s your name?</h1>
      <p className="muted">{players} {players === 1 ? "player" : "players"} waiting</p>
      <label htmlFor="name" className="sr-only">Display name</label>
      <input id="name" placeholder="Your name" maxLength={30} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn red big" disabled={busy || !name.trim()}>{busy ? "Joining…" : "Join"}</button>
      <Rules />
    </form>
  );
}

function QuestionView({ code, state, me, now }: { code: string; state: GameState; me: Me; now: () => number }) {
  const q = state.question!;
  const paused = state.session.status === "PAUSED";
  const [mine, setMine] = useState<Answer | null>(me.answer?.question_id === q.id ? me.answer : null);
  const [sending, setSending] = useState<Option | null>(null);
  const [error, setError] = useState("");
  const answer = mine?.option ?? null;
  const open = q.status === "ACTIVE" && !paused;
  const myRow = state.leaderboard?.find((r) => r.id === me.id);
  const prevStatus = useRef(q.status);
  useEffect(() => {
    if (q.status === "REVEALED" && prevStatus.current !== "REVEALED") (answer === q.correct ? sfx.correct : sfx.wrong)();
    prevStatus.current = q.status;
  }, [q.status]); // eslint-disable-line react-hooks/exhaustive-deps

  async function submit(option: Option) {
    setSending(option); setError("");
    try {
      await api(code, { action: "answer", questionId: q.id, option });
      setMine({ question_id: q.id, option }); // shown as locked only after the server confirms
    } catch (err) {
      const msg = (err as Error).message;
      setError(msg === "Failed to fetch" ? "Connection problem — tap again" : msg);
      if (/already answered/i.test(msg)) api(code).then((d) => d.me?.answer && setMine(d.me.answer));
    }
    setSending(null);
  }

  const optClass = (o: Option) => {
    if (q.status === "REVEALED") return o === q.correct ? "opt correct" : o === answer ? "opt wrong" : "opt dim";
    if (o === answer) return "opt picked";
    if (o === sending) return "opt sending";
    return answer ? "opt dim" : "opt";
  };

  return (
    <div className="card play">
      <div className="q-head">
        <div>
          <p className="eyebrow">Question {q.number} of {state.session.total} · {catLabel(q.category)}</p>
          <p className="muted small">{me.name}{myRow ? ` · ${myRow.points} pts · #${myRow.rank}` : ""}</p>
        </div>
        {q.status === "ACTIVE" && (
          <Countdown deadline={q.deadline_ms} remaining={q.remaining_ms} total={state.session.timer} now={now} onDone={() => finalize(q.id)} />
        )}
      </div>
      <h2 className="q-text">{q.text}</h2>
      {q.text_te && <p className="te q-te" lang="te">{q.text_te}</p>}

      <div className="options">
        {OPTIONS.map((o) => (
          <button key={o} data-l={o} className={optClass(o)} disabled={!open || !!answer || !!sending} onClick={() => submit(o)}>
            <span className="letter">{o}</span>
            <span>{q.options[o]}{q.options_te?.[o] && <span className="te" lang="te">{q.options_te[o]}</span>}</span>
          </button>
        ))}
      </div>

      <div className="status" aria-live="polite">
        {error && <p className="error">{error}</p>}
        {paused && <p className="banner">The host paused the game</p>}
        {q.status === "ACTIVE" && answer && <p className="banner ok">Answer {answer} locked in</p>}
        {q.status === "ACTIVE" && sending && <p className="banner">Sending…</p>}
        {q.status === "CLOSED" && <p className="banner">Time&apos;s up! {answer ? `You answered ${answer}.` : "No answer this time."} Waiting for the reveal…</p>}
        {q.status === "REVEALED" && (
          <>
            <p className={`banner ${answer === q.correct ? "ok" : "bad"}`}>
              {answer === q.correct ? `Correct! +${myRow?.last_points ?? 0} points`
                : answer ? `Not this time — the answer was ${q.correct}` : `No answer — it was ${q.correct}`}
            </p>
            {q.explanation && <p className="muted small">{q.explanation}</p>}
            {q.explanation_te && <p className="muted small" lang="te">{q.explanation_te}</p>}
          </>
        )}
      </div>

      {q.status === "REVEALED" && state.leaderboard && (
        <section>
          <h3>Leaderboard</h3>
          <Leaderboard rows={state.leaderboard} meId={me.id} limit={10} />
        </section>
      )}
    </div>
  );
}

function Final({ state, me }: { state: GameState; me: Me }) {
  const rows = state.leaderboard ?? [];
  const mine = rows.find((r) => r.id === me.id);
  const xmas = isChristmas(state.session.theme);
  return (
    <div className="card center">
      <Confetti />
      <p className="eyebrow">Final results</p>
      <h1 className="winner">{rows[0] ? `${rows[0].name} wins!` : "Game over"}</h1>
      <Podium rows={rows} />
      {mine?.rank === 1 && <p className="banner gold-banner">You won!{xmas && " Merry Christmas, champion!"}</p>}
      {mine && mine.rank > 1 && (
        <p className="banner ok">You finished <b>#{mine.rank}</b> with <b>{mine.points}</b> points ({mine.correct}/{state.session.total} correct)</p>
      )}
      <Leaderboard rows={rows} meId={me.id} />
      <p className="muted small">{xmas ? "Merry Christmas!" : "Well played, everyone!"}</p>
    </div>
  );
}
