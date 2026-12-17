import type { Metadata } from "next";
import { Inter, Oswald } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-oswald",
});

export const metadata: Metadata = {
  title: "Lorak Barbearia | Agendamento Online — Fortaleza/CE",
  description:
    "Somos especialistas em corte e barba, do clássico ao moderno (Fade). Agende seu horário pelo telefone em segundos na Lorak Barbearia, Centro, Fortaleza - CE.",
  icons: {
    icon: "/logo-lorak.jpg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${inter.variable} ${oswald.variable} dark`}>
      <body className="min-h-screen bg-[#070709] text-zinc-100 font-sans antialiased selection:bg-orange-500/30 selection:text-orange-200">
        {children}
      </body>
    </html>
  );
}
