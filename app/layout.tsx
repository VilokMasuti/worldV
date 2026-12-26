import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Krishna",
  description:
    "The black face of Krishna, his golden wheel and the ten avatars of Vishnu, moved by your scroll.",
  robots: { index: false }, // only for people who have the link, until the site is finished
};

export const viewport: Viewport = { themeColor: "#000000" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
