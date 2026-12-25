import type { MetadataRoute } from "next";
import { sitemapFor } from "@/shared/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapFor();
}
