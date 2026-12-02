import type { Metadata } from "next";
import { EB_Garamond, DM_Sans } from "next/font/google";
import "./globals.css";

const ebGaramond = EB_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-serif",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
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
      className={`h-full antialiased ${ebGaramond.variable} ${dmSans.variable} font-sans`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
