import type { APIRoute } from "astro";
import { COMPARISON_PAIRS, SITE } from "../lib/catalog.ts";
import { renderUrlSetXml, xmlResponse } from "../lib/sitemap.ts";

export const prerender = true;

export const GET: APIRoute = () => {
  const entries = COMPARISON_PAIRS.map((pair) => ({
    path: `/compare/${pair.slug}/`,
    lastmod: SITE.data_updated_at,
    changefreq: "weekly" as const,
    priority: "0.8",
  }));

  return xmlResponse(renderUrlSetXml(entries));
};
