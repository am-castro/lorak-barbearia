import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Lorak Barbearia — Admin",
    short_name: "Lorak Admin",
    description:
      "Painel administrativo da Lorak Barbearia: agenda, parser WhatsApp, serviços, barbeiros, galeria e horários.",
    start_url: "/admin",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#070709",
    theme_color: "#070709",
    icons: [
      {
        src: "/logo-lorak.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "any",
      },
      {
        src: "/logo-lorak.jpg",
        sizes: "512x512",
        type: "image/jpeg",
        purpose: "maskable",
      },
    ],
  };
}
