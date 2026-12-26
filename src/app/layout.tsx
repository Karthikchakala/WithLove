import type { Metadata, Viewport } from "next";
import { Abril_Fatface, Figtree, Shadows_Into_Light } from "next/font/google";
import type { ReactNode } from "react";
import { ThemeSync } from "@/components/ThemeSync";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

const display = Abril_Fatface({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const script = Shadows_Into_Light({ weight: "400", subsets: ["latin"], variable: "--font-script" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Something for you",
  description: "Open it when you have a quiet minute.",
  // Link previews need a full address for their picture. They never carry a name.
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  openGraph: { siteName: "WithLove", title: "Something for you", description: "Open it when you have a quiet minute." },
  twitter: { card: "summary_large_image" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#fbf0e6",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${script.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
