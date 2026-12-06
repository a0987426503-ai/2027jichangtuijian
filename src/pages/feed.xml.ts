import type { APIRoute } from "astro";
import { POSTS, SITE, TUTORIALS, getArticleUrl } from "../lib/catalog.ts";
import { absoluteSiteUrl, escapeXml, xmlResponse } from "../lib/sitemap.ts";

export const prerender = true;

function toRfc822(dateStr: string): string {
  const date = new Date(`${dateStr}T08:00:00Z`);
  return date.toUTCString();
}

export const GET: APIRoute = () => {
  const items = [
    ...POSTS.map((post) => ({
      title: post.title,
      link: absoluteSiteUrl(getArticleUrl(post)),
      description: post.summary,
      pubDate: toRfc822(post.published_at),
      category: post.category,
    })),
    ...TUTORIALS.map((tutorial) => ({
      title: tutorial.title,
      link: absoluteSiteUrl(getArticleUrl(tutorial)),
      description: tutorial.summary,
      pubDate: toRfc822(tutorial.updated_at),
      category: tutorial.channel === "clients" ? "客户端绑定指南" : "客户端配置教程",
    })),
  ];

  const itemsXml = items
    .map((item) =>
      [
        "    <item>",
        `      <title>${escapeXml(item.title)}</title>`,
        `      <link>${escapeXml(item.link)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(item.link)}</guid>`,
        `      <description>${escapeXml(item.description)}</description>`,
        `      <category>${escapeXml(item.category)}</category>`,
        `      <pubDate>${escapeXml(item.pubDate)}</pubDate>`,
        "    </item>",
      ].join("\n")
    )
    .join("\n");

  const rssXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    <title>${escapeXml(SITE.site_name)} - ${escapeXml(SITE.persona_name)}</title>`,
    `    <link>${escapeXml(absoluteSiteUrl("/"))}</link>`,
    `    <atom:link href="${escapeXml(absoluteSiteUrl("/feed.xml"))}" rel="self" type="application/rss+xml" />`,
    `    <description>${escapeXml(SITE.persona_summary)}</description>`,
    "    <language>zh-cn</language>",
    `    <copyright>Copyright ${SITE.default_year} ${escapeXml(SITE.site_name)}</copyright>`,
    `    <lastBuildDate>${escapeXml(toRfc822(SITE.data_updated_at))}</lastBuildDate>`,
    itemsXml,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");

  return xmlResponse(rssXml);
};
