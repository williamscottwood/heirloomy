import type { Metadata } from "next";
import { Atkinson_Hyperlegible, Lora } from "next/font/google";
import "./globals.css";

import { SITE_NAME, TAGLINE } from "./album-header";

// Lora: a warm, classic serif for headings and captions.
const heading = Lora({
  variable: "--font-heading",
  subsets: ["latin"],
});

// Atkinson Hyperlegible: designed for readers with low vision, so letters
// like I, l and 1 are easy to tell apart. Used for all body text.
const body = Atkinson_Hyperlegible({
  variable: "--font-body",
  weight: ["400", "700"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: SITE_NAME,
  description: TAGLINE,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
