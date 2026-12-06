import type { APIRoute } from "astro";
import { RECOMMEND_TOPICS, SITE } from "../lib/catalog.ts";
import { renderUrlSetXml, xmlResponse } from "../lib/sitemap.ts";

export const prerender = true;

export const GET: APIRoute = () => {
  const entries = RECOMMEND_TOPICS.map((topic) => ({
    path: `/recommend/${topic.slug}/`,
    lastmod: SITE.data_updated_at,
    changefreq: "weekly" as const,
    priority: "0.8",
  }));

  return xmlResponse(renderUrlSetXml(entries));
};
