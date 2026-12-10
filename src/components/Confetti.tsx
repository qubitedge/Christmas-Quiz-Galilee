"use client";
import { useEffect, useRef } from "react";

const COLORS = ["#A62932", "#143C30", "#D8B96A", "#F8F5EA", "#4F8F88", "#C9473F", "#E9CF8A"];
type Piece = {
  x: number; y: number; vx: number; vy: number; w: number; h: number;
  rot: number; vr: number; flip: number; vf: number; color: string; kind: "paper" | "ribbon" | "snow";
};

/** Winner celebration: two confetti cannons, then paper + snow drifting down. Canvas, no library. */
export function Confetti({ duration = 7000 }: { duration?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current!;
    const g = canvas.getContext("2d")!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener("resize", resize);

    const pieces: Piece[] = [];
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const make = (x: number, y: number, angle: number, speed: number, kind?: Piece["kind"]): Piece => {
      const k = kind ?? (Math.random() < 0.2 ? "ribbon" : "paper");
      return {
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        w: k === "ribbon" ? rnd(3, 5) : k === "snow" ? rnd(2, 4) : rnd(6, 11),
        h: k === "ribbon" ? rnd(14, 22) : rnd(8, 14),
        rot: rnd(0, Math.PI * 2), vr: rnd(-0.2, 0.2), flip: rnd(0, Math.PI * 2), vf: rnd(0.08, 0.2),
        color: k === "snow" ? "#FFFFFF" : COLORS[Math.floor(Math.random() * COLORS.length)], kind: k,
      };
    };
    const cannon = (x: number, angle: number, n: number) => {
      for (let i = 0; i < n; i++) pieces.push(make(x, innerHeight + 10, angle + rnd(-0.35, 0.35), rnd(11, 19) * Math.min(1.2, innerHeight / 700)));
    };
    cannon(0, -Math.PI / 3, 110);              // bottom-left, up and to the right
    cannon(innerWidth, (-2 * Math.PI) / 3, 110); // bottom-right, up and to the left
    setTimeout(() => { cannon(innerWidth * 0.3, -Math.PI / 2.4, 50); cannon(innerWidth * 0.7, -Math.PI / 1.7, 50); }, 700);

    const start = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const elapsed = now - start;
      if (elapsed < duration) { // gentle rain of paper and snow from the top
        for (let i = 0; i < 3; i++) pieces.push(make(rnd(0, innerWidth), -20, Math.PI / 2, rnd(1, 3), Math.random() < 0.4 ? "snow" : undefined));
      }
      g.clearRect(0, 0, innerWidth, innerHeight);
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        p.vy = Math.min(p.vy + 0.28, p.kind === "snow" ? 1.6 : 3.2); // gravity with flutter-speed cap
        p.vx *= 0.985;
        p.x += p.vx + Math.sin(p.flip) * 0.8;
        p.y += p.vy;
        p.rot += p.vr;
        p.flip += p.vf;
        if (p.y > innerHeight + 40) { pieces.splice(i, 1); continue; }
        g.save();
        g.translate(p.x, p.y);
        g.fillStyle = p.color;
        if (p.kind === "snow") {
          g.globalAlpha = 0.9;
          g.beginPath();
          g.arc(0, 0, p.w, 0, Math.PI * 2);
          g.fill();
        } else {
          g.rotate(p.rot);
          g.scale(1, Math.cos(p.flip)); // paper turning over in the air
          g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        g.restore();
      }
      if (elapsed < duration || pieces.length) raf = requestAnimationFrame(frame);
      else g.clearRect(0, 0, innerWidth, innerHeight);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); };
  }, [duration]);

  return <canvas ref={ref} className="confetti" aria-hidden />;
}
