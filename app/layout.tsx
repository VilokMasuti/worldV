import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Krishna",
  description:
    "Krishna opens his eyes, and in them stand an endless temple, a universe and a tree. A film moved by your scroll.",
  robots: { index: false }, // only for people who have the link, until the site is finished
};

export const viewport: Viewport = { themeColor: "#000000", viewportFit: "cover" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
