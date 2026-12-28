import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/* Private pages are not listed here on purpose, because anyone can read
 * this file. They are kept out of Google in next.config.ts instead. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
