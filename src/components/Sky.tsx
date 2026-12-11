import type { CSSProperties } from "react";

// Seeded random so server and browser render identical positions (no hydration mismatch).
function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** Fixed backdrop: illustration, twinkling + glowing stars, shooting stars with tails, three layers of snow. */
export function Sky() {
  const r = seeded(11);
  const stars = Array.from({ length: 48 }, () => ({
    left: r() * 100, top: r() * 58, size: 2 + r() * 3.5, delay: r() * 5, dur: 2.2 + r() * 3,
  }));
  const glows = Array.from({ length: 7 }, () => ({ left: 8 + r() * 84, top: 4 + r() * 40, size: 26 + r() * 22, delay: r() * 4, dur: 3 + r() * 2 }));
  const shooting = Array.from({ length: 9 }, (_, i) => ({
    left: r() * 70, top: r() * 45, delay: 1 + i * 1.7 + r() * 2, dur: 7 + r() * 6, angle: 10 + r() * 28, tail: 120 + r() * 170,
  }));
  // far = small & slow, near = big ❄ & fast — gives the snow depth.
  const flake = (kind: "far" | "mid" | "near") => {
    const [min, span, durMin, durSpan] = { far: [2, 1.5, 16, 8], mid: [4, 2.5, 10, 5], near: [14, 10, 7, 4] }[kind];
    return { kind, left: r() * 100, size: min + r() * span, delay: -r() * 20, dur: durMin + r() * durSpan, drift: r() * 80 - 40 };
  };
  const flakes = [
    ...Array.from({ length: 26 }, () => flake("far")),
    ...Array.from({ length: 18 }, () => flake("mid")),
    ...Array.from({ length: 8 }, () => flake("near")),
  ];

  return (
    <div className="scene" aria-hidden>
      {stars.map((s, i) => (
        <span key={i} className="star"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s` }} />
      ))}
      {glows.map((g, i) => (
        <span key={i} className="glow"
          style={{ left: `${g.left}%`, top: `${g.top}%`, width: g.size, height: g.size, animationDelay: `${g.delay}s`, animationDuration: `${g.dur}s` }} />
      ))}
      {shooting.map((s, i) => (
        <span key={i} className="shoot"
          style={{
            left: `${s.left}%`, top: `${s.top}%`, animationDelay: `${s.delay}s`, animationDuration: `${s.dur}s`,
            ["--angle" as string]: `${s.angle}deg`, ["--tail" as string]: `${s.tail}px`,
          } as CSSProperties} />
      ))}
      <div className="snow">
        {flakes.map((f, i) => (
          <span key={i} className={`flake ${f.kind}`}
            style={{
              left: `${f.left}%`, animationDelay: `${f.delay}s`, animationDuration: `${f.dur}s`, ["--drift" as string]: `${f.drift}px`,
              ...(f.kind === "near" ? { fontSize: f.size } : { width: f.size, height: f.size }),
            } as CSSProperties}>
            {f.kind === "near" ? "❄" : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
