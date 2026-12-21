import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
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
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#1D4ED8",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="min-h-screen bg-white text-[#0F172A]">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
