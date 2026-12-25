import type { MetadataRoute } from "next";
import { robotsFor } from "@/shared/seo/site";

export default function robots(): MetadataRoute.Robots {
  return robotsFor();
}
