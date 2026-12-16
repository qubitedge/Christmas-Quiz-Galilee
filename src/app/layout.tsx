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
export const viewport: Viewport = { themeColor: EDU ? "#0d1330" : "#143C30", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${hand.variable}`}>
      <body>
        {EDU ? (
          <>
            {/* Admin-uploaded background for every subject; a subject's own upload (set by useTheme) sits on top. */}
            <style>{`:root { --default-bg: url("${bgUrl("default")}"); }`}</style>
            <div className="scene edu-scene" aria-hidden />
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
