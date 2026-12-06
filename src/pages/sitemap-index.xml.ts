import type { APIRoute } from "astro";
import { renderSitemapIndexXml, xmlResponse } from "../lib/sitemap.ts";

export const prerender = true;

export const GET: APIRoute = () => {
  const xml = renderSitemapIndexXml([
    "/sitemap-main.xml",
    "/sitemap-reviews.xml",
    "/sitemap-compare.xml",
    "/sitemap-topics.xml",
    "/sitemap-guides.xml",
  ]);
  return xmlResponse(xml);
};
