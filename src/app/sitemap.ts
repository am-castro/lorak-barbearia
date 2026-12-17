import type { MetadataRoute } from "next";

const SITE_URL = "https://lorak-barbearia.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    {
      url: SITE_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}/agendar`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];
}
