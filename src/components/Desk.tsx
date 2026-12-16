"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { EDU } from "@/lib/site";

const ZOOM = 1.7; // lens magnification
export type Pad = { k: "A" | "B"; small: string; big: string; href?: string; form?: string };

// Book units: one page is 45 × 60 u, where u = --u (scales with the stage width).
const at = (x: number, y: number, s?: number): CSSProperties => ({
  left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})`, ...(s && { fontSize: `calc(var(--u) * ${s})` }),
});
type Mark = [x: number, y: number, size: number, text: string];

// Pencil notes on the left page, and the "invisible ink" the lens reveals.
const ART: { pencil: Mark[]; ink: Mark[]; ring: [number, number, number, number]; pins: [number, number][] } = EDU
  ? {
    pencil: [[21, 4, 3.6, "Today's lesson"], [22, 11, 3.2, "E = mc²"], [22, 20, 2.4, "def learn(x):"], [24.5, 23.3, 2.4, "return x * 2"], [22, 31, 2.9, "Σ xᵢ / n = ?"]],
    ink: [[32.5, 11.6, 2.4, "→ Science"], [30, 26.6, 2.3, "🐍 Python, 14"], [3, 33.4, 2.3, "hidden layer ✓"], [17.5, 40, 2.3, "Data ↗"], [34.5, 31.2, 2.5, "mean!"], [4, 49.5, 2.4, "★ fastest correct answer wins"]],
    ring: [20.5, 10, 12, 5.5], pins: [[10, 26], [26, 13.5], [33, 33]],
  }
  : {
    pencil: [[22, 4, 3.6, "Bethlehem"], [22, 11, 3.2, "Luke 2 : 11"], [21, 20, 2.3, "gold · frankincense"], [24, 23.3, 2.3, "· myrrh"], [22, 31, 2.9, "12 days?"]],
    ink: [[34.5, 11.6, 2.2, "a Saviour!"], [31, 26.6, 2.3, "3 gifts ✓"], [3, 33.4, 2.3, "follow the star"], [17.5, 40, 2.3, "O Tannenbaum"], [32.5, 31.2, 2.5, "Answer: B"], [4, 49.5, 2.4, "★ fastest correct answer wins"]],
    ring: [20.5, 10, 14, 5.5], pins: [[10, 26], [27, 13.5], [30, 33]],
  };

function Sketch({ x, y }: { x: number; y: number }) {
  // EDU: a small neural network. Christmas: the star.
  const nodes = [[1, [3, 6, 9]], [7, [1.5, 4.5, 7.5, 10.5]], [13, [4, 8]]] as const;
  return (
    <svg className="d sketch" style={at(x, y)} viewBox="0 0 14 12" aria-hidden>
      {EDU ? (
        <>
          {nodes.slice(1).flatMap(([nx, ys], l) => ys.flatMap((ny) => nodes[l][1].map((py) => (
            <line key={`${l}${ny}${py}`} x1={nodes[l][0]} y1={py} x2={nx} y2={ny} />
          ))))}
          {nodes.flatMap(([nx, ys]) => ys.map((ny) => <circle key={`${nx}${ny}`} cx={nx} cy={ny} r=".9" />))}
        </>
      ) : <polygon points="7,.5 8.7,4.6 13.2,4.8 9.7,7.6 10.9,11.8 7,9.4 3.1,11.8 4.3,7.6 .8,4.8 5.3,4.6" />}
    </svg>
  );
}

function Chart({ x, y }: { x: number; y: number }) {
  return (
    <svg className="d sketch" style={at(x, y)} viewBox="0 0 14 10" aria-hidden>
      {EDU
        ? <>{[3, 6, 4.5, 8, 9.5].map((h, i) => <rect key={i} x={1 + i * 2.6} y={9.5 - h} width="1.8" height={h} />)}<line x1=".3" y1="9.6" x2="13.8" y2="9.6" /></>
        : <><polygon points="7,.5 12,5 9.5,5 13,9 1,9 4.5,5 2,5" /><line x1="7" y1="9" x2="7" y2="10" /></>}
    </svg>
  );
}

function Art({ reveal }: { reveal?: boolean }) {
  const [rx, ry, rw, rh] = ART.ring;
  return (
    <div className={reveal ? "art reveal" : "art"} aria-hidden>
      {ART.pencil.map(([x, y, s, t]) => <p key={t} className="d" style={at(x, y, s)}>{t}</p>)}
      <Sketch x={4} y={20} />
      <Chart x={4} y={38} />
      {reveal && <>
        {ART.ink.map(([x, y, s, t]) => <p key={t} className="d ink" style={at(x, y, s)}>{t}</p>)}
        <span className="ink ring" style={{ ...at(rx, ry), width: `calc(var(--u) * ${rw})`, height: `calc(var(--u) * ${rh})` }} />
      </>}
    </div>
  );
}

/**
 * Game-menu hero: big title, copy and gamepad-style controls on the left; a 3D notebook on the right
 * that opens on load, tilts toward the pointer and has a magnifier revealing hidden ink.
 * Whatever is passed as children is written on the right-hand page.
 */
export function Desk({ eyebrow, title, copy, note, banner, pads, children }: {
  eyebrow: string; title: ReactNode; copy: ReactNode; note: string; banner: string; pads: Pad[]; children: ReactNode;
}) {
  const router = useRouter();
  const book = useRef<HTMLDivElement>(null);
  const hit = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const zoomed = useRef<HTMLDivElement>(null);
  const back = pads.find((p) => p.href)?.href;

  useEffect(() => {
    const b = book.current!, h = hit.current!, l = lens.current!, z = zoomed.current!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const narrow = matchMedia("(max-width: 980px)");
    let tx = 0, ty = 0, vx = 0, vy = 0, gx = 0, gy = 0; // tilt (deg), velocity, goal
    let lx = -1, ly = 0, ax = 0, ay = 0, inside = false, left = 0; // lens position, aim
    let last = performance.now(), raf = 0;

    const tilt = (e: PointerEvent) => {
      gx = -(e.clientY / innerHeight - 0.5) * 8;
      gy = (e.clientX / innerWidth - 0.5) * 10;
    };
    const aim = (e: PointerEvent) => { inside = true; ax = e.offsetX; ay = e.offsetY; }; // page-local, through the 3D transform
    const leave = () => { inside = false; left = performance.now(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape" && back) router.push(back); };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!still && !narrow.matches) { // spring toward the pointer tilt
        vx += ((gx - tx) * 40 - vx * 11) * dt; tx += vx * dt;
        vy += ((gy - ty) * 40 - vy * 11) * dt; ty += vy * dt;
        b.style.setProperty("--tx", `${tx.toFixed(3)}deg`);
        b.style.setProperty("--ty", `${ty.toFixed(3)}deg`);
      }
      const W = h.offsetWidth, H = h.offsetHeight, R = l.offsetWidth / 2;
      const [px, py] = inside || now - left < 700 ? [ax, ay] : [W * 0.78, H * 0.535]; // rest over the "mean!" ink, 0.7 s after leaving
      const k = lx < 0 || still ? 1 : 1 - Math.exp(-dt * 12);
      lx += (px - lx) * k; ly += (py - ly) * k;
      l.style.translate = `${lx - R}px ${ly - R}px`;
      z.style.translate = `${R - lx * ZOOM}px ${R - ly * ZOOM}px`;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    addEventListener("pointermove", tilt);
    addEventListener("keydown", esc);
    h.addEventListener("pointermove", aim);
    h.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", tilt);
      removeEventListener("keydown", esc);
      h.removeEventListener("pointermove", aim);
      h.removeEventListener("pointerleave", leave);
    };
  }, [back, router]);

  const pts = ART.pins.map(([x, y]) => `${x},${y}`).join(" ");
  return (
    <section className="desk">
      <header className="desk-title">
        <p className="desk-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </header>

      <div className="desk-stage">
        <div className="book" ref={book}>
          <div className="pg l">
            <i className="sh" />
            <Art />
            <svg className="it string" viewBox="0 0 45 60" aria-hidden>
              <polygon points={pts} pathLength={1} />
              {ART.pins.map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r=".75" />)}
            </svg>
            <p className="it note" style={{ "--i": 0 } as CSSProperties}>{note}</p>
            <figure className="it photo" style={{ "--i": 1 } as CSSProperties} aria-hidden><span /><figcaption>fig. 1</figcaption></figure>
            <p className="it ribbon" style={{ "--i": 2 } as CSSProperties}><span>— {banner} —</span></p>
            <div className="hit" ref={hit} />
            <div className="lens" ref={lens} aria-hidden>
              <div className="glass"><div className="zoomed" ref={zoomed}><Art reveal /></div></div>
            </div>
          </div>

          <div className="pg r">
            <i className="sh" />
            <svg className="it clip" viewBox="0 0 20 52" style={{ "--i": 3 } as CSSProperties} aria-hidden>
              <path d="M6 44V10a4 4 0 0 1 8 0v34a7 7 0 0 1-14 0V6a6 6 0 0 1 12 0" />
            </svg>
            <div className="sheet">{children}</div>
          </div>

          <div className="cover" aria-hidden>
            <b className="front"><span>{EDU ? "QUIZ ARENA" : "BIBLE QUIZ"}</span></b>
            <b className="back" />
          </div>
        </div>
      </div>

      <div className="desk-copy" aria-live="polite">{copy}</div>

      <nav className="pads" aria-label="Controls">
        {pads.map((p) => {
          const inner = <>
            <span className="pad-key" data-k={p.k} aria-hidden>{p.k}</span>
            <span className="pad-label"><small>{p.small}</small><b>{p.big}</b></span>
          </>;
          return p.href
            ? <Link key={p.big} className="pad" href={p.href}>{inner}</Link>
            : <button key={p.big} className="pad" type="submit" form={p.form}>{inner}</button>;
        })}
      </nav>
    </section>
  );
}
