import type { Metadata, Viewport } from "next";
import { Caveat, Fraunces, Nunito } from "next/font/google";
import { Sky } from "@/components/Sky";
import { SoundToggle } from "@/components/SoundToggle";
import { EDU } from "@/lib/site";
import { bgUrl } from "@/lib/supabase";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const body = Nunito({ subsets: ["latin"], variable: "--font-body" });
const hand = Caveat({ subsets: ["latin"], weight: "700", variable: "--font-hand" });

export const metadata: Metadata = EDU
  ? { title: "Education Quiz Arena", description: "Live quizzes on AI, Machine Learning, Python, Data Science and more — join with a code." }
  : { title: "Christmas Bible Quiz Arena", description: "A live Christmas and Bible quiz — join with a code and race to the top of the leaderboard." };
export const viewport: Viewport = { themeColor: EDU ? "#101d1b" : "#143C30", width: "device-width", initialScale: 1 };

// Chalk scribbles on the Education backdrop: [left %, top %, tilt °, size rem, text]. Edges only, the card covers the middle.
// Notes past 60% are anchored by their right edge so they never run off a narrow screen.
const CHALK: [number, number, number, number, string][] = [
  [30, 30, -6, 2.2, "E = mc²"], [24, 3, 4, 1.6, "a² + b² = c²"], [70, 5, -3, 1.7, "∫ x dx = x²⁄2 + C"], [88, 14, 8, 2.4, "π"],
  [22, 64, 3, 1.5, "for i in range(n):"], [83, 30, -5, 1.6, "σ(z) = 1 ⁄ (1 + e⁻ᶻ)"], [2, 40, -8, 2.6, "Σ"], [90, 46, 5, 1.8, "H₂O"],
  [30, 76, 5, 1.6, "P(A | B)"], [80, 62, -4, 1.5, "SELECT * FROM quiz"], [3, 74, -3, 1.7, "f(x) = wx + b"], [86, 78, 6, 2.2, "√2"],
  [18, 88, 4, 1.5, "λ = h ⁄ p"], [44, 92, -2, 1.4, "01001011"], [64, 88, 3, 1.6, "Δy ⁄ Δx"], [36, 8, -4, 1.4, "<div> ✓ </div>"],
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${hand.variable}`}>
      <body>
        {EDU ? (
          <>
            {/* Admin-uploaded background for every subject; a subject's own upload (set by useTheme) sits on top. */}
            <style>{`:root { --default-bg: url("${bgUrl("default")}"); }`}</style>
            <div className="scene edu-scene" aria-hidden>
              {CHALK.map(([x, y, r, s, t], i) => (
                <span key={t} className="chalk" style={{ ...(x > 60 ? { right: `${Math.max(2, 92 - x)}%` } : { left: `${x}%` }), top: `${y}%`, fontSize: `${s}rem`, rotate: `${r}deg`, animationDelay: `${-i * 1.7}s` }}>{t}</span>
              ))}
            </div>
            <main className="stage">{children}</main>
          </>
        ) : (
          <>
            <Sky />
            <main className="stage">
              <img src="/images/galilee-logo.png" alt="Galilee Prayer Fellowship, Visakhapatnam" className="logo" width={150} height={134} />
              <p className="brand">Galilee Prayer Fellowship</p>
              {children}
            </main>
            <SoundToggle />
          </>
        )}
      </body>
    </html>
  );
}
