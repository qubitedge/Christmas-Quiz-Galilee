"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { CSV_COLUMNS, csvToQuestions, toCsv } from "@/lib/csv";
import { ALL_SUBJECTS, catLabel, isChristmas, OPTIONS, SUBJECTS, themeSlug, useTheme, type Option } from "@/lib/game";
import { EDU as edu } from "@/lib/site";
import { bgUrl, supabase } from "@/lib/supabase";
import { Desk } from "./Desk";

type Category = string; // BIBLE / CHRISTMAS, or an education subject
type Question = {
  id: string; question_text: string; category: Category; option_a: string; option_b: string; option_c: string;
  option_d: string; correct_option: Option; explanation: string | null; active: boolean;
  question_text_te: string | null; option_a_te: string | null; option_b_te: string | null;
  option_c_te: string | null; option_d_te: string | null; explanation_te: string | null;
};
type Game = { id: string; join_code: string; status: string; created_at: string; current_question: number; total_questions: number };
const optKey = (o: Option) => `option_${o.toLowerCase()}` as "option_a" | "option_b" | "option_c" | "option_d";
const teKey = (o: Option) => `${optKey(o)}_te` as "option_a_te" | "option_b_te" | "option_c_te" | "option_d_te";

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

/** Host dashboard for this website: Christmas, or Education when NEXT_PUBLIC_SITE=edu. */
export function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  const userId = session?.user.id;
  useEffect(() => {
    setIsAdmin(null);
    if (userId) supabase.rpc("is_admin").then(({ data }) => setIsAdmin(!!data));
  }, [userId]);

  if (session === undefined || (session && isAdmin === null)) return <div className="card center"><p className="muted">Loading…</p></div>;
  if (!session) return <Login />;
  if (!isAdmin) {
    return (
      <div className="card center stack">
        <h2>Not an admin account</h2>
        <p className="muted">{session.user.email} is signed in but isn&apos;t listed in <code>public.admins</code>. See the README setup steps.</p>
        <button className="btn ghost" onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    );
  }
  return <Dashboard email={session.user.email ?? ""} />;
}

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Desk
      eyebrow={edu ? "Education Quiz Arena" : "Christmas Bible Quiz Arena"}
      title={<>Host<br />Desk</>}
      note={edu ? "Teachers only. Players join with the code ✎" : "Hosts only. Players join with the code ✎"}
      banner="Host sign in"
      pads={[
        { k: "A", small: "ENTER", big: "SIGN IN", form: "login" },
        { k: "B", small: "ESC", big: "BACK", href: "/" },
      ]}
      copy={<>
        <p>{edu
          ? "Sign in to open the question bank, pick a subject and launch a live quiz your whole class can join from any phone."
          : "Sign in to set the questions, start the competition and put the live leaderboard up on the big screen."}</p>
        <p>Move the lens slowly across the left page: every good quizmaster keeps a few answers in invisible ink.</p>
      </>}
    >
      <form
        id="login" className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true); setError("");
          const { error } = await supabase.auth.signInWithPassword({ email, password });
          if (error) setError(error.message);
          setBusy(false);
        }}
      >
        <p className="sheet-head">Admin sign in</p>
        <label className="field">Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="field">Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn red big" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      </form>
    </Desk>
  );
}

function Dashboard({ email }: { email: string }) {
  const [tab, setTab] = useState<"games" | "bank">("games");
  const [all, setAll] = useState<Question[]>([]);
  const [theme, setTheme] = useState<string | null>(edu ? null : "CHRISTMAS"); // education: the chosen subject
  useTheme(theme);
  const load = async () => {
    const { data } = await supabase.from("question_bank").select("*").order("category").order("created_at");
    setAll((data as Question[]) ?? []);
  };
  useEffect(() => { load(); }, []);

  // Built-in subjects first, then any the host has added.
  const subjects = [...new Set([...SUBJECTS.map(([n]) => n), ...all.map((q) => q.category).filter((c) => c !== "BIBLE" && c !== "CHRISTMAS")])];
  const signOut = <button className="btn ghost small" onClick={() => supabase.auth.signOut()}>Sign out</button>;
  if (!theme) return <Portal subjects={subjects} questions={all} onPick={setTheme} signOut={signOut} />;

  const cats = isChristmas(theme) ? ["BIBLE", "CHRISTMAS"] : theme === ALL_SUBJECTS ? subjects : [theme];
  const questions = all.filter((q) => cats.includes(q.category));
  return (
    <div className="card wide">
      <header className="admin-head">
        <div>
          <p className="eyebrow">{edu ? `Education Quiz Arena · ${theme}` : "Christmas Bible Quiz Arena"}</p>
          <h1>Host dashboard</h1>
        </div>
        <div className="row">
          <span className="muted small">{email}</span>
          {edu && <button className="btn ghost small" onClick={() => setTheme(null)}>Switch subject</button>}
          {signOut}
        </div>
      </header>
      <nav className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "games"} onClick={() => setTab("games")}>Competitions</button>
        <button role="tab" aria-selected={tab === "bank"} onClick={() => setTab("bank")}>Question bank ({questions.length})</button>
      </nav>
      {tab === "games"
        ? <Games key={theme} theme={theme} cats={cats} questions={questions} reload={load} />
        : <Bank cats={cats} questions={questions} reload={load} />}
    </div>
  );
}

/** Education only: pick a subject (or all of them), and manage the background image. */
function Portal({ subjects, questions, onPick, signOut }: {
  subjects: string[]; questions: Question[]; onPick: (t: string) => void; signOut: React.ReactNode;
}) {
  const [subject, setSubject] = useState("");
  const icon = new Map(SUBJECTS);
  const count = (c: string) => questions.filter((q) => q.active && q.category === c).length;
  return (
    <div className="card wide stack">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Education Quiz Arena · Host</p>
          <h1>Pick a subject</h1>
        </div>
        {signOut}
      </header>
      <div className="modes subjects">
        <button className="mode" onClick={() => onPick(ALL_SUBJECTS)}>
          <span className="icon" aria-hidden>🎯</span><b>All subjects</b>
          <small className="muted">Mixed quiz · {subjects.reduce((n, c) => n + count(c), 0)} questions</small>
        </button>
        {subjects.map((s) => (
          <button key={s} className="mode" onClick={() => onPick(s)}>
            <span className="icon" aria-hidden>{icon.get(s) ?? "🎓"}</span><b>{s}</b>
            <small className="muted">{count(s)} questions</small>
          </button>
        ))}
      </div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (subject.trim()) onPick(subject.trim()); }}>
        <input placeholder="…or start a new subject" maxLength={40} value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="New subject" />
        <button className="btn" disabled={!subject.trim()}>Go</button>
      </form>
      <Backgrounds subjects={subjects} />
    </div>
  );
}

/** Upload/replace/remove the backdrop, for every subject or one. Stored in the public "backgrounds" bucket. */
function Backgrounds({ subjects }: { subjects: string[] }) {
  const [target, setTarget] = useState("default");
  const [v, setV] = useState(() => String(Date.now())); // cache-buster for the preview after a change
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const bucket = () => supabase.storage.from("backgrounds");
  const path = `edu/${target}`;

  async function run(p: PromiseLike<{ error: { message: string } | null }>, ok: string) {
    setBusy(true); setMsg(null);
    const { error } = await p;
    setBusy(false);
    if (error) return setMsg({ ok: false, text: `${error.message} — has supabase/edu-platform.sql been run?` });
    const now = String(Date.now());
    setV(now);
    if (target === "default") document.documentElement.style.setProperty("--default-bg", `url("${bgUrl("default", now)}")`);
    setMsg({ ok: true, text: ok });
  }
  function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 5 * 1024 * 1024) {
      return setMsg({ ok: false, text: "Pick a PNG, JPG, WebP or GIF image under 5 MB." });
    }
    run(bucket().upload(path, file, { upsert: true, cacheControl: "60", contentType: file.type }),
      "Background saved — players see it within a minute.");
  }

  return (
    <section className="stack bg-upload">
      <h3>Background image</h3>
      <p className="muted small">Shown behind every screen of the education platform. Set one for all subjects, and optionally a different one per subject. Without an upload, each subject keeps its built-in theme.</p>
      <div className="row wrap">
        <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="Background for" className="narrow">
          <option value="default">All subjects (default)</option>
          {subjects.map((s) => <option key={s} value={themeSlug(s)}>{s}</option>)}
        </select>
        <label className={busy ? "btn small disabled" : "btn small"}>
          {busy ? "Saving…" : "Upload image"}
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden disabled={busy} onChange={upload} />
        </label>
        <button className="btn ghost small danger" disabled={busy}
          onClick={() => confirm("Remove this background image?") && run(bucket().remove([path]), "Background removed.")}>
          Remove
        </button>
      </div>
      <img key={path + v} className="bg-preview" src={bgUrl(target, v)} alt="Current background"
        onError={(e) => { e.currentTarget.hidden = true; }} />
      {msg && <p className={msg.ok ? "banner ok small" : "error small"} role="status">{msg.text}</p>}
    </section>
  );
}

/** Template download + upload. Uploaded questions go into the bank; the new ids are handed back. */
function CsvButtons({ cats, onImported }: { cats: string[]; onImported: (ids: string[]) => Promise<void> }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  function template() {
    const xmas = cats.includes("BIBLE");
    const sample = xmas
      ? ["BIBLE", "EXAMPLE – Who built the ark? (rows starting with EXAMPLE are skipped)", "ఓడను ఎవరు నిర్మించారు?", "Moses", "మోషే", "Noah", "నోవహు",
         "Abraham", "అబ్రాహాము", "David", "దావీదు", "B", "Genesis 6:13–22", "ఆదికాండము 6:13–22"]
      : [cats[0], "EXAMPLE – Your question here (rows starting with EXAMPLE are skipped)", "", "Option A", "", "Option B", "", "Option C", "", "Option D", "", "A", "Why A is right (optional)", ""];
    const url = URL.createObjectURL(new Blob([toCsv([CSV_COLUMNS, sample])], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: `questions-template-${cats[0].toLowerCase().replace(/\W+/g, "-")}.csv` }).click();
    URL.revokeObjectURL(url);
  }
  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-uploading the same file after fixing it
    if (!file) return;
    const { rows, errors } = csvToQuestions(await file.text(), cats);
    if (errors.length) return setMsg({ ok: false, text: `Nothing imported. ${errors.slice(0, 5).join(" · ")}${errors.length > 5 ? ` · +${errors.length - 5} more` : ""}` });
    const { data, error } = await supabase.from("question_bank").insert(rows).select("id");
    if (error) return setMsg({ ok: false, text: error.message });
    await onImported((data ?? []).map((r) => r.id));
    setMsg({ ok: true, text: `Imported ${rows.length} question${rows.length === 1 ? "" : "s"} into the bank.` });
  }
  return (
    <>
      <div className="row wrap">
        <button className="btn ghost small" onClick={template}>Download CSV template</button>
        <label className="btn ghost small">Upload CSV<input type="file" accept=".csv,text/csv" hidden onChange={upload} /></label>
      </div>
      {msg && <p className={msg.ok ? "banner ok small" : "error small"} role="status">{msg.text}</p>}
    </>
  );
}

function Games({ theme, cats, questions, reload }: { theme: string; cats: Category[]; questions: Question[]; reload: () => Promise<void> }) {
  const router = useRouter();
  const [games, setGames] = useState<Game[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [filter, setFilter] = useState("ALL");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = questions.filter((q) => q.active);
  const byId = new Map(questions.map((q) => [q.id, q]));

  useEffect(() => {
    supabase.from("quiz_sessions").select("id,join_code,status,created_at,current_question,total_questions")
      .eq("theme", theme).order("created_at", { ascending: false }).limit(20)
      .then(({ data }) => setGames((data as Game[]) ?? []));
  }, [theme]);

  // Random = empty selection topped up evenly per category (5 Bible + 5 Christmas). Hybrid = keep manual picks, top up the rest.
  function fill(keep: string[]) {
    const chosen = [...keep];
    const pool = shuffle(active.filter((q) => !chosen.includes(q.id)));
    const each = Math.ceil(10 / cats.length);
    for (const cat of cats) {
      const have = chosen.filter((id) => byId.get(id)?.category === cat).length;
      pool.filter((q) => q.category === cat).slice(0, Math.max(0, each - have)).forEach((q) => chosen.length < 10 && chosen.push(q.id));
    }
    pool.forEach((q) => chosen.length < 10 && !chosen.includes(q.id) && chosen.push(q.id));
    setPicked(keep.length ? chosen : shuffle(chosen));
  }

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 10 ? [...p, id] : p));

  async function create() {
    setBusy(true); setError("");
    const { data, error } = await supabase.rpc("admin_create_session", { p_question_ids: picked, p_theme: theme });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/admin/live/${data.id}`);
  }

  return (
    <div className="grid-2">
      <section>
        <h3>New competition</h3>
        <p className="muted small">
          Pick 10 questions by hand, generate them randomly
          {isChristmas(theme) ? " (5 Bible + 5 Christmas)" : cats.length > 1 ? " (spread across the subjects)" : ""}, pick a few and fill the rest,
          or upload a CSV (question, options and answer{isChristmas(theme) && ", English + Telugu"}) — its first 10 questions are picked for you.
        </p>
        <div className="row wrap">
          <button className="btn gold small" onClick={() => fill([])}>Random 10</button>
          <button className="btn ghost small" onClick={() => fill(picked)} disabled={picked.length >= 10}>Fill the rest randomly</button>
          <button className="btn ghost small" onClick={() => setPicked([])} disabled={!picked.length}>Clear</button>
        </div>
        <CsvButtons cats={cats} onImported={async (ids) => { await reload(); setPicked(ids.slice(0, 10)); }} />
        <ol className="picked">
          {picked.map((id) => (
            <li key={id}>
              <span className="tag">{catLabel(byId.get(id)?.category ?? "")}</span>
              <span>{byId.get(id)?.question_text}</span>
              <button className="x" aria-label="Remove" onClick={() => toggle(id)}>×</button>
            </li>
          ))}
        </ol>
        {error && <p className="error">{error}</p>}
        <button className="btn red big" disabled={picked.length !== 10 || busy} onClick={create}>
          {busy ? "Creating…" : `Create competition (${picked.length}/10)`}
        </button>

        <h3 className="mt">Recent competitions</h3>
        {!games.length && <p className="muted small">None yet.</p>}
        <ul className="games">
          {games.map((g) => (
            <li key={g.id}>
              <Link href={`/admin/live/${g.id}`}>
                <b className="mono">{g.join_code}</b>
                <span className={`state ${g.status.toLowerCase()}`}>{g.status.toLowerCase()}</span>
                <span className="muted small">Q{g.current_question}/{g.total_questions} · {new Date(g.created_at).toLocaleString()}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="row between">
          <h3>Choose questions</h3>
          {cats.length > 1 && (
            <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter category" className="narrow">
              <option value="ALL">All</option>
              {cats.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
            </select>
          )}
        </div>
        <ul className="qpick">
          {active.filter((q) => filter === "ALL" || q.category === filter).map((q) => {
            const n = picked.indexOf(q.id);
            return (
              <li key={q.id}>
                <label className={n >= 0 ? "on" : undefined}>
                  <input type="checkbox" checked={n >= 0} disabled={n < 0 && picked.length >= 10} onChange={() => toggle(q.id)} />
                  <span className="tag">{catLabel(q.category)}</span>
                  <span>{q.question_text}</span>
                  {n >= 0 && <b className="order">{n + 1}</b>}
                </label>
              </li>
            );
          })}
        </ul>
        {!active.length && <p className="muted small">No questions for this quiz yet — upload a CSV or add them in the Question bank tab.</p>}
      </section>
    </div>
  );
}

const EMPTY: Omit<Question, "id"> = {
  question_text: "", category: "BIBLE", option_a: "", option_b: "", option_c: "", option_d: "",
  correct_option: "A", explanation: "", active: true,
  question_text_te: "", option_a_te: "", option_b_te: "", option_c_te: "", option_d_te: "", explanation_te: "",
};

function Bank({ cats, questions, reload }: { cats: Category[]; questions: Question[]; reload: () => Promise<void> }) {
  const [editing, setEditing] = useState<(Omit<Question, "id"> & { id?: string }) | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const count = (c: Category) => questions.filter((q) => q.category === c && q.active).length;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setError("");
    const { id, ...row } = editing;
    const { error } = id
      ? await supabase.from("question_bank").update(row).eq("id", id)
      : await supabase.from("question_bank").insert(row);
    if (error) return setError(error.message);
    setEditing(null);
    reload();
  }

  async function act(fn: PromiseLike<{ error: { message: string } | null }>) {
    const { error } = await fn;
    if (error) alert(error.message);
    reload();
  }

  return (
    <div>
      <div className="row between wrap">
        <p className="muted">Active: {cats.map((c, i) => <span key={c}>{i > 0 && " · "}<b>{count(c)}</b> {catLabel(c)}</span>)}</p>
        <div className="row">
          <input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} className="narrow" aria-label="Search questions" />
          <button className="btn small" onClick={() => setEditing({ ...EMPTY, category: cats[0] })}>+ Add question</button>
        </div>
      </div>

      {editing && (
        <form className="editor stack" onSubmit={save}>
          <h3>{editing.id ? "Edit question" : "New question"}</h3>
          <label className="field">Question
            <textarea required rows={2} value={editing.question_text} onChange={(e) => setEditing({ ...editing, question_text: e.target.value })} />
          </label>
          <label className="field">Question (Telugu, optional)
            <textarea rows={2} lang="te" value={editing.question_text_te ?? ""} onChange={(e) => setEditing({ ...editing, question_text_te: e.target.value })} />
          </label>
          <div className="grid-2">
            {OPTIONS.map((o) => (
              <label key={o} className="field">
                <span className="row">
                  Option {o}
                  <input type="radio" name="correct" className="radio" checked={editing.correct_option === o}
                    onChange={() => setEditing({ ...editing, correct_option: o })} aria-label={`Option ${o} is correct`} />
                  <small className="muted">correct</small>
                </span>
                <input required value={editing[optKey(o)]} onChange={(e) => setEditing({ ...editing, [optKey(o)]: e.target.value })} />
                <input lang="te" placeholder="Telugu (optional)" aria-label={`Option ${o} in Telugu`} value={editing[teKey(o)] ?? ""}
                  onChange={(e) => setEditing({ ...editing, [teKey(o)]: e.target.value })} />
              </label>
            ))}
          </div>
          <div className="grid-2">
            <label className="field">Category
              <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })}>
                {cats.map((c) => <option key={c} value={c}>{catLabel(c)}</option>)}
              </select>
            </label>
            <label className="field">Explanation / reference (optional)
              <input value={editing.explanation ?? ""} onChange={(e) => setEditing({ ...editing, explanation: e.target.value })} />
              <input lang="te" placeholder="Telugu (optional)" aria-label="Explanation in Telugu" value={editing.explanation_te ?? ""}
                onChange={(e) => setEditing({ ...editing, explanation_te: e.target.value })} />
            </label>
          </div>
          {error && <p className="error">{error}</p>}
          <div className="row">
            <button className="btn">Save</button>
            <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}

      <ul className="bank">
        {questions
          .filter((q) => !search || q.question_text.toLowerCase().includes(search.toLowerCase()))
          .map((q) => (
            <li key={q.id} className={q.active ? undefined : "off"}>
              <span className="tag">{catLabel(q.category)}</span>
              <div>
                <p className="q">{q.question_text}</p>
                {q.question_text_te && <p className="te" lang="te">{q.question_text_te}</p>}
                <p className="muted small">
                  {OPTIONS.map((o) => (
                    <span key={o} className={o === q.correct_option ? "right" : undefined}>{o}. {q[optKey(o)]} </span>
                  ))}
                </p>
              </div>
              <div className="row">
                <button className="btn ghost small" onClick={() => setEditing({ ...q })}>Edit</button>
                <button className="btn ghost small" onClick={() => act(supabase.from("question_bank").update({ active: !q.active }).eq("id", q.id))}>
                  {q.active ? "Deactivate" : "Activate"}
                </button>
                <button className="btn ghost small danger"
                  onClick={() => confirm("Delete this question permanently?") && act(supabase.from("question_bank").delete().eq("id", q.id))}>
                  Delete
                </button>
              </div>
            </li>
          ))}
      </ul>
    </div>
  );
}
