import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  title: "Volly Mahaputra Ende — Turnamen Voli Indoor & Live Score",
  description:
    "Platform resmi klub bola voli Maha Putra Ende (Kabupaten Ende, Flores, NTT): live score, klasemen 4 pool otomatis, starting line-up, dan peringkat MVP.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-screen bg-white text-[#0F172A]">{children}</body>
    </html>
  );
}
