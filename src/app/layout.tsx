import type { Metadata, Viewport } from "next";
import {
  Plus_Jakarta_Sans,
  Newsreader,
  Frank_Ruhl_Libre,
  Geist_Mono,
} from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  variable: "--font-sans-ui",
  subsets: ["latin"],
});

const newsreader = Newsreader({
  variable: "--font-serif-en",
  subsets: ["latin"],
});

const frankRuhl = Frank_Ruhl_Libre({
  variable: "--font-serif-he",
  subsets: ["hebrew", "latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-mono-ui",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://maishiv.net"),
  title: "Maishiv — Talmudic Study Assistant",
  description:
    "Modern, AI-powered Talmud study interface with Sefaria texts, commentaries, interactive Tzuras HaDaf, and streaming insights.",
  openGraph: {
    title: "Maishiv — Talmudic Study Assistant",
    description:
      "Study the Daf deeper with interactive Tzuras HaDaf, visual Sugya flowcharts, commentary comparisons, and streaming AI insights.",
    url: "https://maishiv.net",
    siteName: "Maishiv",
    type: "website",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="parchment"
      className={`${plusJakarta.variable} ${newsreader.variable} ${frankRuhl.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full h-full flex flex-col font-sans selection:bg-amber-200/70 selection:text-amber-950">
        {children}
      </body>
    </html>
  );
}
