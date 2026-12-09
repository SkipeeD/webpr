import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { EASING_VARS } from "@/lib/motion";
import "./globals.css";

// All four fonts are self-hosted (public/fonts, @font-face in globals.css), so a build never
// has to reach Google Fonts: that download failed on Vercel.
const PRELOAD = [
  "instrument-serif-normal-latin",
  "instrument-serif-italic-latin",
  "dm-sans-normal-latin",
  "dm-mono-normal-latin-400",
];

export const metadata: Metadata = {
  title: "Redshift",
  description: "Rare answers travel farther.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-theme="night" style={EASING_VARS as CSSProperties}>
      <head>
        {PRELOAD.map((name) => (
          <link
            key={name}
            rel="preload"
            href={`/fonts/${name}.woff2`}
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        ))}
      </head>
      <body className="bg-sky-0 font-text text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
