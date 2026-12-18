import type { Metadata, Viewport } from "next";
import { Inter, Oswald } from "next/font/google";
import "./globals.css";

export const viewport: Viewport = {
  themeColor: "#070709",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
};

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const oswald = Oswald({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-oswald",
});

const SITE_URL = "https://lorak-barbearia.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Lorak Barbearia | Corte, Fade & Barba no Centro de Fortaleza - CE",
    template: "%s | Lorak Barbearia",
  },
  description:
    "Lorak Barbearia na Av. Heráclito Graça, 718 — Centro, Fortaleza/CE. Especialistas em corte clássico, Fade e barba na navalha. Agende online sem login pelo telefone.",
  keywords: [
    "Lorak Barbearia",
    "barbearia Fortaleza",
    "barbearia Centro Fortaleza",
    "corte fade Fortaleza",
    "barba na navalha Fortaleza",
    "agendamento barbearia Fortaleza",
    "Avenida Heráclito Graça 718",
  ],
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: SITE_URL,
    siteName: "Lorak Barbearia",
    title: "Lorak Barbearia | Corte, Fade & Barba — Fortaleza/CE",
    description:
      "Especialistas em corte e barba, do clássico ao moderno (Fade). Agende seu horário online em segundos apenas com seu telefone.",
    images: [
      {
        url: "/logo-lorak.jpg",
        width: 800,
        height: 800,
        alt: "Logo Lorak Barbearia — Fortaleza CE",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Lorak Barbearia | Agendamento Online — Fortaleza/CE",
    description:
      "Especialistas em corte clássico, Fade e barba na navalha no Centro de Fortaleza. Agende sem login.",
    images: ["/logo-lorak.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  verification: {
    google: "NGO8Cjb9-ToG-D8x1lbZ62apwltrFxUvLhIq8btBRMo",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Lorak Admin",
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icon-512.png",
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
