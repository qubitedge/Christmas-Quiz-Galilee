"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Desk } from "@/components/Desk";
import { SUBJECTS } from "@/lib/game";
import { EDU } from "@/lib/site";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const ready = code.trim().length === 6;
  const form = (
    <form
      id="join" className="stack"
      onSubmit={(e) => { e.preventDefault(); if (ready) router.push(`/play/${code.trim().toUpperCase()}`); }}
    >
      <label htmlFor="code" className="sr-only">Game code</label>
      <input
        id="code" className="code-input" placeholder="GAME CODE" autoComplete="off" autoCapitalize="characters"
        maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())}
      />
      <button className="btn red big" disabled={!ready}>Join the game</button>
    </form>
  );

  if (!EDU) {
    return (
      <div className="card center">
        <p className="eyebrow">A live Christmas quiz</p>
        <h1 className="title">Christmas Bible<br />Quiz Arena</h1>
        <p className="muted">10 questions · 15 seconds each · fastest correct answers win</p>
        {form}
      </div>
    );
  }

  return (
    <Desk
      eyebrow="Live classroom quiz"
      title={<>Quiz<br />Arena</>}
      note="No sign-up. Type the code on the big screen ✎"
      banner="Join a game"
      pads={[{ k: "A", small: "ENTER", big: "JOIN", form: "join" }]}
      copy={<>
        <p>Ten questions, fifteen seconds each, and the fastest correct answers climb the leaderboard. Your teacher shows a six-letter code on the big screen: type it here and you are in.</p>
        <p>Move the lens slowly across the left page to reveal the notes the pencil alone will never show.</p>
      </>}
    >
      <p className="sheet-head">Got a game code?</p>
      {form}
      <ul className="subject-strip" aria-label="Subjects">
        {SUBJECTS.map(([name, icon]) => <li key={name}><span aria-hidden>{icon}</span> {name}</li>)}
      </ul>
    </Desk>
  );
}
