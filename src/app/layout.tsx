import type { Metadata } from "next";
import { Libre_Baskerville, Manrope } from "next/font/google";
import "./globals.css";

const libreBaskerville = Libre_Baskerville({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-serif",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "AURELMONT HOUSE | Domaine d'Aurelmont",
    template: "%s | AURELMONT HOUSE",
  },
  description:
    "AURELMONT HOUSE — Domaine d'Aurelmont, Est. 1886 (Fictional Heritage). Dignitas in Hospitio. Aristocratic European heritage combined with contemporary quiet luxury.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`h-full antialiased ${libreBaskerville.variable} ${manrope.variable} font-sans`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
