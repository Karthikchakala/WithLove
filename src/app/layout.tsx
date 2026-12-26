import type { Metadata, Viewport } from "next";
import { Abril_Fatface, Figtree, Shadows_Into_Light } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const display = Abril_Fatface({ weight: "400", subsets: ["latin"], variable: "--font-display" });
const script = Shadows_Into_Light({ weight: "400", subsets: ["latin"], variable: "--font-script" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "Something for you",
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
    <html lang="en" className={`${display.variable} ${script.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
