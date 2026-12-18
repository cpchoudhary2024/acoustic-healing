import type { MetadataRoute } from "next";
import { wellness } from "@/domain/registry";

const SITE = process.env.SITE_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/library", "/mix", "/pricing", "/goals/prepare-for-sleep", "/goals/focus", "/goals/settle-down", "/conditions", "/safety", "/about", "/about/methodology", "/legal/credits"];
  return [
    ...pages.map((p) => ({ url: `${SITE}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...wellness.map((w) => ({ url: `${SITE}/session/${w.id}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
