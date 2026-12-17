import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";
import "./documents.css";
import "./simulations.css";

const sans = localFont({
  src: [
    { path: "./fonts/inter-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/inter-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/inter-latin-600-normal.woff2", weight: "600" },
    { path: "./fonts/inter-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-sans",
  display: "swap",
});

const display = localFont({
  src: [
    { path: "./fonts/libre-caslon-text-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/libre-caslon-text-latin-400-italic.woff2", weight: "400", style: "italic" },
    { path: "./fonts/libre-caslon-text-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-display",
  display: "swap",
});

/* Period faces used only inside evidence documents, never in application chrome. */
const typewriter = localFont({
  src: [
    { path: "./fonts/courier-prime-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/courier-prime-latin-700-normal.woff2", weight: "700" },
  ],
  variable: "--font-typewriter",
  display: "swap",
});
const fell = localFont({
  src: [
    { path: "./fonts/im-fell-english-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/im-fell-english-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-fell",
  display: "swap",
});
/* Handwriting (kitchen book, ledgers, ink entries) and signatures, used only inside evidence documents. */
const script = localFont({ src: "./fonts/cedarville-cursive-latin-400-normal.woff2", variable: "--font-script", display: "swap" });
const signature = localFont({ src: "./fonts/mrs-saint-delafield-latin-400-normal.woff2", variable: "--font-signature", display: "swap" });
/* Three private hands for the Batch 03 letters, one per writer (Eleanor, Whitlock, Ashford). */
const handEleanor = localFont({ src: "./fonts/la-belle-aurore-latin-400-normal.woff2", variable: "--font-hand-eleanor", display: "swap" });
const handWhitlock = localFont({ src: "./fonts/homemade-apple-latin-400-normal.woff2", variable: "--font-hand-whitlock", display: "swap" });
const handAshford = localFont({ src: "./fonts/petit-formal-script-latin-400-normal.woff2", variable: "--font-hand-ashford", display: "swap" });
const deco = localFont({ src: "./fonts/poiret-one-latin-400-normal.woff2", variable: "--font-deco", display: "swap" });
const bodoni = localFont({ src: "./fonts/bodoni-moda-display-600.ttf", variable: "--font-bodoni", display: "swap" });

export const metadata: Metadata = {
  title: { default: "The Black Veil — Fidelity LEAP Investigative Initiative", template: "%s — The Black Veil" },
  description: "The Black Veil: the Fidelity LEAP Investigative Initiative.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${display.variable} ${typewriter.variable} ${fell.variable} ${deco.variable} ${bodoni.variable} ${script.variable} ${signature.variable} ${handEleanor.variable} ${handWhitlock.variable} ${handAshford.variable}`}
    >
      <body>
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
