import type { MetadataRoute } from "next";
import { sitemapFor } from "@/seo/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return sitemapFor();
}
