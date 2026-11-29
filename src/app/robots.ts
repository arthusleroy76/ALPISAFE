import type { MetadataRoute } from "next";
import { robotsFor } from "@/seo/site";

export default function robots(): MetadataRoute.Robots {
  return robotsFor();
}
