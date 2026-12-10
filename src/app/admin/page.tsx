"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { OPTIONS, type Option } from "@/lib/game";
import { supabase } from "@/lib/supabase";

type Category = "BIBLE" | "CHRISTMAS";
type Question = {
  id: string; question_text: string; category: Category; option_a: string; option_b: string; option_c: string;
  option_d: string; correct_option: Option; explanation: string | null; active: boolean;
  question_text_te: string | null; option_a_te: string | null; option_b_te: string | null;
  option_c_te: string | null; option_d_te: string | null; explanation_te: string | null;
};
type Game = { id: string; join_code: string; status: string; created_at: string; current_question: number; total_questions: number };
const optKey = (o: Option) => `option_${o.toLowerCase()}` as "option_a" | "option_b" | "option_c" | "option_d";
const teKey = (o: Option) => `${optKey(o)}_te` as "option_a_te" | "option_b_te" | "option_c_te" | "option_d_te";
const CATS: Category[] = ["BIBLE", "CHRISTMAS"];

function shuffle<T>(a: T[]) {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; }
  return b;
}

export default function AdminPage() {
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
    <form
      className="card center stack"
      onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setError("");
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) setError(error.message);
        setBusy(false);
      }}
    >
      <p className="eyebrow">Host</p>
      <h1>Admin sign in</h1>
      <label className="field">Email<input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label className="field">Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn big" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
      <Link href="/" className="link small">← Back to home</Link>
    </form>
  );
}

function Dashboard({ email }: { email: string }) {
  const [tab, setTab] = useState<"games" | "bank">("games");
  const [questions, setQuestions] = useState<Question[]>([]);
  const load = async () => {
    const { data } = await supabase.from("question_bank").select("*").order("category").order("created_at");
    setQuestions((data as Question[]) ?? []);
  };
  useEffect(() => { load(); }, []);

  return (
    <div className="card wide">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Christmas Bible Quiz Arena</p>
          <h1>Host dashboard</h1>
        </div>
        <div className="row">
          <span className="muted small">{email}</span>
          <button className="btn ghost small" onClick={() => supabase.auth.signOut()}>Sign out</button>
        </div>
      </header>
      <nav className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === "games"} onClick={() => setTab("games")}>Competitions</button>
        <button role="tab" aria-selected={tab === "bank"} onClick={() => setTab("bank")}>Question bank ({questions.length})</button>
      </nav>
      {tab === "games" ? <Games questions={questions} /> : <Bank questions={questions} reload={load} />}
    </div>
  );
}

function Games({ questions }: { questions: Question[] }) {
  const router = useRouter();
  const [games, setGames] = useState<Game[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [filter, setFilter] = useState<"ALL" | Category>("ALL");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const active = questions.filter((q) => q.active);
  const byId = new Map(questions.map((q) => [q.id, q]));

  useEffect(() => {
    supabase.from("quiz_sessions").select("id,join_code,status,created_at,current_question,total_questions")
      .order("created_at", { ascending: false }).limit(20)
      .then(({ data }) => setGames((data as Game[]) ?? []));
  }, []);

  // Random = empty selection topped up to 5 + 5. Hybrid = keep manual picks, top up the rest.
  function fill(keep: string[]) {
    const chosen = [...keep];
    const pool = shuffle(active.filter((q) => !chosen.includes(q.id)));
    for (const cat of CATS) {
      const have = chosen.filter((id) => byId.get(id)?.category === cat).length;
      pool.filter((q) => q.category === cat).slice(0, Math.max(0, 5 - have)).forEach((q) => chosen.length < 10 && chosen.push(q.id));
    }
    pool.forEach((q) => chosen.length < 10 && !chosen.includes(q.id) && chosen.push(q.id));
    setPicked(keep.length ? chosen : shuffle(chosen));
  }

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 10 ? [...p, id] : p));

  async function create() {
    setBusy(true); setError("");
    const { data, error } = await supabase.rpc("admin_create_session", { p_question_ids: picked });
    setBusy(false);
    if (error) return setError(error.message);
    router.push(`/admin/live/${data.id}`);
  }

  return (
    <div className="grid-2">
      <section>
        <h3>New competition</h3>
        <p className="muted small">Pick 10 questions by hand, generate them randomly (5 Bible + 5 Christmas), or pick a few and fill the rest.</p>
        <div className="row wrap">
          <button className="btn gold small" onClick={() => fill([])}>Random 10</button>
          <button className="btn ghost small" onClick={() => fill(picked)} disabled={picked.length >= 10}>Fill the rest randomly</button>
          <button className="btn ghost small" onClick={() => setPicked([])} disabled={!picked.length}>Clear</button>
        </div>
        <ol className="picked">
          {picked.map((id) => (
            <li key={id}>
              <span className="tag">{byId.get(id)?.category === "BIBLE" ? "Bible" : "Christmas"}</span>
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
          <select value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} aria-label="Filter category" className="narrow">
            <option value="ALL">All</option><option value="BIBLE">Bible</option><option value="CHRISTMAS">Christmas</option>
          </select>
        </div>
        <ul className="qpick">
          {active.filter((q) => filter === "ALL" || q.category === filter).map((q) => {
            const n = picked.indexOf(q.id);
            return (
              <li key={q.id}>
                <label className={n >= 0 ? "on" : undefined}>
                  <input type="checkbox" checked={n >= 0} disabled={n < 0 && picked.length >= 10} onChange={() => toggle(q.id)} />
                  <span className="tag">{q.category === "BIBLE" ? "Bible" : "Christmas"}</span>
                  <span>{q.question_text}</span>
                  {n >= 0 && <b className="order">{n + 1}</b>}
                </label>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

const EMPTY: Omit<Question, "id"> = {
  question_text: "", category: "BIBLE", option_a: "", option_b: "", option_c: "", option_d: "",
  correct_option: "A", explanation: "", active: true,
  question_text_te: "", option_a_te: "", option_b_te: "", option_c_te: "", option_d_te: "", explanation_te: "",
};

function Bank({ questions, reload }: { questions: Question[]; reload: () => Promise<void> }) {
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
        <p className="muted">Active: <b>{count("BIBLE")}</b> Bible · <b>{count("CHRISTMAS")}</b> Christmas</p>
        <div className="row">
          <input placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} className="narrow" aria-label="Search questions" />
          <button className="btn small" onClick={() => setEditing({ ...EMPTY })}>+ Add question</button>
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
              <select value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value as Category })}>
                <option value="BIBLE">Bible</option><option value="CHRISTMAS">Christmas</option>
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
              <span className="tag">{q.category === "BIBLE" ? "Bible" : "Christmas"}</span>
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
