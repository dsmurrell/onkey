import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Built into out/robots.txt: everything may be crawled, and it points crawlers at the sitemap (app/sitemap.ts).
export const dynamic = "force-static";

const ORIGIN = (SITE_URL ?? "https://singonkey.app").replace(/\/$/, "");

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${ORIGIN}/sitemap.xml` };
}
