import type { Metadata, Viewport } from "next";
import { Fraunces, Nunito } from "next/font/google";
import { Sky } from "@/components/Sky";
import { SoundToggle } from "@/components/SoundToggle";
import "./globals.css";

const display = Fraunces({ subsets: ["latin"], variable: "--font-display" });
const body = Nunito({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Christmas Bible Quiz Arena",
  description: "A live Christmas and Bible quiz — join with a code and race to the top of the leaderboard.",
};
export const viewport: Viewport = { themeColor: "#143C30", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <Sky />
        <main className="stage">
          <img src="/images/galilee-logo.png" alt="Galilee Prayer Fellowship, Visakhapatnam" className="logo" width={150} height={134} />
          <p className="brand">Galilee Prayer Fellowship</p>
          {children}
        </main>
        <SoundToggle />
      </body>
    </html>
  );
}
