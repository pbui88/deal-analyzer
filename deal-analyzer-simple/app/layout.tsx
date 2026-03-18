import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Deal Analyzer Pro",
  description: "Wholesale real estate deal analyzer — live ARV, comps, MAO",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
