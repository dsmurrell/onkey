import type { MetadataRoute } from "next";
import { DEFAULT_LOCALE, TRANSLATED_PAGES } from "@/lib/languages";
import { otherLocales } from "@/lib/i18n";
import { SITE_URL } from "@/lib/site";

// Built into out/sitemap.xml for search engines (Google Search Console has singonkey.app as a domain property).
// Every translated page in English and in each shipped language, each listing its other languages, the same
// pairs as the pages' own hreflang links (lib/i18n.tsx alternates). /c/ is left out: it's noindex.
export const dynamic = "force-static";

const ORIGIN = (SITE_URL ?? "https://singonkey.app").replace(/\/$/, "");

export default function sitemap(): MetadataRoute.Sitemap {
  const others = otherLocales();
  const url = (locale: string, path: string) => `${ORIGIN}${locale === DEFAULT_LOCALE ? "" : `/${locale}`}${path}`;
  const languages = (path: string) =>
    others.length ? { [DEFAULT_LOCALE]: url(DEFAULT_LOCALE, path), ...Object.fromEntries(others.map((l) => [l, url(l, path)])), "x-default": url(DEFAULT_LOCALE, path) } : undefined;

  return TRANSLATED_PAGES.flatMap((path) =>
    [DEFAULT_LOCALE, ...others].map((locale) => ({
      url: url(locale, path),
      priority: path === "/" ? 1 : 0.6,
      alternates: languages(path) ? { languages: languages(path) } : undefined,
    })),
  );
}
