import type { APIRoute } from "astro";
import {
  BRAND_METRICS,
  CLIENTS,
  CLIENT_TUTORIALS,
  COMPARISON_PAIRS,
  GUIDE_ROUTES,
  ISSUE_POSTS,
  ISSUE_TOPICS,
  RECOMMEND_TOPICS,
  SITE,
} from "../lib/catalog.ts";
import { renderUrlSetXml, xmlResponse, type SitemapUrlEntry } from "../lib/sitemap.ts";

export const prerender = true;

export const GET: APIRoute = () => {
  const mainEntries: SitemapUrlEntry[] = [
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

  const reviewEntries: SitemapUrlEntry[] = BRAND_METRICS.map((m) => ({
    path: `/reviews/${m.brand.slug}/`,
    lastmod: SITE.data_updated_at,
    changefreq: "weekly",
    priority: m.brand.tier === "featured" ? "0.9" : "0.7",
  }));

  const compareEntries: SitemapUrlEntry[] = COMPARISON_PAIRS.map((pair) => ({
    path: `/compare/${pair.slug}/`,
    lastmod: SITE.data_updated_at,
    changefreq: "weekly",
    priority: "0.8",
  }));

  const topicEntries: SitemapUrlEntry[] = RECOMMEND_TOPICS.map((topic) => ({
    path: `/recommend/${topic.slug}/`,
    lastmod: SITE.data_updated_at,
    changefreq: "weekly",
    priority: "0.8",
  }));

  const guideEntries: SitemapUrlEntry[] = GUIDE_ROUTES.map((item) => ({
    path: `/guides/${item.slug}/`,
    lastmod: item.updatedAt,
    changefreq: "monthly",
    priority: "0.7",
  }));

  const clientProfileEntries: SitemapUrlEntry[] = CLIENTS.map((client) => ({
    path: `/clients/${client.slug}/`,
    lastmod: SITE.data_updated_at,
    changefreq: "monthly",
    priority: "0.7",
  }));

  const clientGuideEntries: SitemapUrlEntry[] = CLIENT_TUTORIALS.map((tut) => ({
    path: `/clients/${tut.slug}/`,
    lastmod: tut.updated_at,
    changefreq: "monthly",
    priority: "0.7",
  }));

  const issueTopicEntries: SitemapUrlEntry[] = ISSUE_TOPICS.map((issue) => ({
    path: `/issues/${issue.slug}/`,
    lastmod: issue.updatedAt,
    changefreq: "monthly",
    priority: "0.6",
  }));

  const issuePostEntries: SitemapUrlEntry[] = ISSUE_POSTS.map((post) => ({
    path: `/issues/${post.slug}/`,
    lastmod: post.updated_at,
    changefreq: "monthly",
    priority: "0.7",
  }));

  const allEntries = [
    ...mainEntries,
    ...reviewEntries,
    ...compareEntries,
    ...topicEntries,
    ...guideEntries,
    ...clientProfileEntries,
    ...clientGuideEntries,
    ...issueTopicEntries,
    ...issuePostEntries,
  ];

  return xmlResponse(renderUrlSetXml(allEntries));
};
