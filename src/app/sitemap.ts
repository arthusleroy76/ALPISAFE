import type { MetadataRoute } from "next";
import { webcamsConfigured } from "@/features/webcams/donnees/webcams-server";
import { sitemapFor } from "@/shared/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapFor(undefined, undefined, undefined, undefined, undefined, undefined, webcamsConfigured);
}
