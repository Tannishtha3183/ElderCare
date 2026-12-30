import type { Metadata } from "next";
import { Lora, Nunito_Sans } from "next/font/google";
import { LanguageProvider } from "@/components/LanguageContext";
import "./globals.css";

const nunitoSans = Nunito_Sans({
  subsets: ["latin"],
  variable: "--font-nunito-sans",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ElderCare — Warm, Simple Daily Care for Families",
  description:
    "Rooted in the warmth of home. Simple daily routine updates that help families stay close while older adults live with comfort and independence.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${nunitoSans.variable} ${lora.variable}`}>
      <body className="min-h-screen bg-ec-bg text-ec-ink font-sans antialiased">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
