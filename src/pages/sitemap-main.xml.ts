import type { APIRoute } from "astro";
import { SITE } from "../lib/catalog.ts";
import { renderUrlSetXml, xmlResponse, type SitemapUrlEntry } from "../lib/sitemap.ts";

export const prerender = true;

export const GET: APIRoute = () => {
  const mainPages: SitemapUrlEntry[] = [
    { path: "/", lastmod: SITE.data_updated_at, changefreq: "daily", priority: "1.0" },
    { path: "/ranking/", lastmod: SITE.data_updated_at, changefreq: "weekly", priority: "0.9" },
    { path: "/tier-list/", lastmod: SITE.data_updated_at, changefreq: "weekly", priority: "0.8" },
    { path: "/providers/", lastmod: SITE.data_updated_at, changefreq: "weekly", priority: "0.9" },
    { path: "/database/", lastmod: SITE.data_updated_at, changefreq: "weekly", priority: "0.8" },
    { path: "/compare/", lastmod: SITE.data_updated_at, changefreq: "weekly", priority: "0.8" },
    { path: "/recommend/", lastmod: SITE.data_updated_at, changefreq: "weekly", priority: "0.8" },
    { path: "/guides/", lastmod: SITE.data_updated_at, changefreq: "weekly", priority: "0.8" },
    { path: "/clients/", lastmod: SITE.data_updated_at, changefreq: "monthly", priority: "0.7" },
    { path: "/issues/", lastmod: SITE.data_updated_at, changefreq: "monthly", priority: "0.7" },
    { path: "/methodology/", lastmod: SITE.data_updated_at, changefreq: "monthly", priority: "0.6" },
    { path: "/about/", lastmod: SITE.data_updated_at, changefreq: "monthly", priority: "0.5" },
    { path: "/disclaimer/", lastmod: SITE.data_updated_at, changefreq: "monthly", priority: "0.5" },
    { path: "/changelog/", lastmod: SITE.data_updated_at, changefreq: "weekly", priority: "0.6" },
  ];

  return xmlResponse(renderUrlSetXml(mainPages));
};
