import type { Metadata } from "next";
import { DM_Mono, DM_Sans, Instrument_Serif } from "next/font/google";
import type { CSSProperties } from "react";
import { EASING_VARS } from "@/lib/motion";
import "./globals.css";

const serif = Instrument_Serif({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
});
const text = DM_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "700"],
  variable: "--font-dm-sans",
});
const mono = DM_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
});
// Caveat is self-hosted (public/fonts, @font-face in globals.css): Google serves it to
// next/font with a URL format Turbopack can't load.

export const metadata: Metadata = {
  title: "Redshift",
  description: "Rare answers travel farther.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="night"
      style={EASING_VARS as CSSProperties}
      className={`${serif.variable} ${text.variable} ${mono.variable}`}
    >
      <body className="bg-sky-0 font-text text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
