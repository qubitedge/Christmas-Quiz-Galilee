import type { Row } from "@/lib/game";

export function Leaderboard({ rows, meId, limit }: { rows: Row[]; meId?: string; limit?: number }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  const mine = rows.find((r) => r.id === meId);
  const list = mine && !shown.includes(mine) ? [...shown, mine] : shown;
  if (!rows.length) return <p className="muted">No players yet.</p>;
  return (
    <ol className="board">
      {list.map((r) => {
        const move = r.prev_rank - r.rank;
        return (
          <li key={r.id} className={r.id === meId ? "me" : undefined}>
            <span className="rank">{r.rank}</span>
            <span className="name">{r.name}{r.id === meId && " (you)"}</span>
            <span className="gain">{r.last_points > 0 ? `+${r.last_points}` : ""}</span>
            <span className={move > 0 ? "move up" : move < 0 ? "move down" : "move"}>
              {move > 0 ? `▲${move}` : move < 0 ? `▼${-move}` : ""}
            </span>
            <span className="pts">{r.points}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Podium({ rows }: { rows: Row[] }) {
  const place = ["1st", "2nd", "3rd"];
  return (
    <div className="podium">
      {rows.slice(0, 3).map((r, i) => (
        <div key={r.id} className={`p${i + 1}`}>
          <div className="place">{place[i]}</div>
          <strong>{r.name}</strong>
          <small>{r.points} pts</small>
        </div>
      ))}
    </div>
  );
}

export function Rules() {
  return (
    <details className="rules">
      <summary>How scoring works</summary>
      <p>10 questions · 15 seconds each · one answer per question.</p>
      <p>Correct answers score by how fast they <em>reach the server</em>:
        1st 100 · 2nd 90 · 3rd 80 · 4th 70 · 5th 60 · 6–10th 50 · 11–20th 40 · 21–30th 30 · 31–40th 20 · 41–50th 10.
        Wrong or no answer: 0.</p>
      <p className="muted">Ties: most points, then most correct, then fastest total time. Internet speed can differ between phones.</p>
    </details>
  );
}
