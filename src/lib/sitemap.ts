import { SITE } from "./catalog.ts";

export interface SitemapUrlEntry {
  path: string;
  lastmod?: string;
  changefreq?: "daily" | "weekly" | "monthly";
  priority?: string;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function absoluteSiteUrl(routePath: string): string {
  const base = SITE.domain.replace(/\/$/, "");
  const normalized = routePath.startsWith("/") ? routePath : `/${routePath}`;
  return `${base}${normalized}`;
}

export function renderUrlSetXml(entries: readonly SitemapUrlEntry[]): string {
  const rows = entries
    .map((entry) => {
      const loc = escapeXml(absoluteSiteUrl(entry.path));
      const lastmod = escapeXml(entry.lastmod ?? SITE.data_updated_at);
      const changefreq = entry.changefreq ?? "weekly";
      const priority = entry.priority ?? "0.7";
      return [
        "  <url>",
        `    <loc>${loc}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        `    <changefreq>${changefreq}</changefreq>`,
        `    <priority>${priority}</priority>`,
        "  </url>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    rows,
    "</urlset>",
    "",
  ].join("\n");
}

export function renderSitemapIndexXml(subPaths: readonly string[]): string {
  const lastmod = escapeXml(SITE.data_updated_at);
  const rows = subPaths
    .map((subPath) => {
      const loc = escapeXml(absoluteSiteUrl(subPath));
      return [
        "  <sitemap>",
        `    <loc>${loc}</loc>`,
        `    <lastmod>${lastmod}</lastmod>`,
        "  </sitemap>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    rows,
    "</sitemapindex>",
    "",
  ].join("\n");
}

export function xmlResponse(body: string): Response {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
    },
  });
}
