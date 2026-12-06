import type { APIRoute } from "astro";
import {
  CLIENTS,
  CLIENT_TUTORIALS,
  GUIDE_ROUTES,
  ISSUE_POSTS,
  ISSUE_TOPICS,
  SITE,
} from "../lib/catalog.ts";
import { renderUrlSetXml, xmlResponse, type SitemapUrlEntry } from "../lib/sitemap.ts";

export const prerender = true;

export const GET: APIRoute = () => {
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

  return xmlResponse(
    renderUrlSetXml([
      ...guideEntries,
      ...clientProfileEntries,
      ...clientGuideEntries,
      ...issueTopicEntries,
      ...issuePostEntries,
    ])
  );
};
