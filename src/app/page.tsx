"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SUBJECTS } from "@/lib/game";
import { EDU } from "@/lib/site";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  return (
    <div className="card center">
      <p className="eyebrow">{EDU ? "Live classroom quiz" : "A live Christmas quiz"}</p>
      <h1 className="title">{EDU ? <>Education<br />Quiz Arena</> : <>Christmas Bible<br />Quiz Arena</>}</h1>
      <p className="muted">10 questions · 15 seconds each · fastest correct answers win</p>
      <form
        className="stack"
        onSubmit={(e) => { e.preventDefault(); if (code.trim()) router.push(`/play/${code.trim().toUpperCase()}`); }}
      >
        <label htmlFor="code" className="sr-only">Game code</label>
        <input
          id="code" className="code-input" placeholder="GAME CODE" autoComplete="off" autoCapitalize="characters"
          maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
        />
        <button className="btn red big" disabled={code.trim().length < 6}>Join the game</button>
      </form>
      {EDU && (
        <ul className="subject-strip" aria-label="Subjects">
          {SUBJECTS.map(([name, icon]) => <li key={name}><span aria-hidden>{icon}</span> {name}</li>)}
        </ul>
      )}
      <Link href="/admin" className="link small">Host login</Link>
    </div>
  );
}
