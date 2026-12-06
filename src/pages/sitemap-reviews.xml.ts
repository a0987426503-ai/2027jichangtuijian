import type { APIRoute } from "astro";
import { BRAND_METRICS, SITE } from "../lib/catalog.ts";
import { renderUrlSetXml, xmlResponse } from "../lib/sitemap.ts";

export const prerender = true;

export const GET: APIRoute = () => {
  const entries = BRAND_METRICS.map((m) => ({
    path: `/reviews/${m.brand.slug}/`,
    lastmod: SITE.data_updated_at,
    changefreq: "weekly" as const,
    priority: m.brand.tier === "featured" ? "0.9" : "0.7",
  }));

  return xmlResponse(renderUrlSetXml(entries));
};
