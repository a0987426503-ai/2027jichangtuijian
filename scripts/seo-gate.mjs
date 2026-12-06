import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, relPath), "utf8"));
}

function walkDir(dirPath) {
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkDir(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function parseAttributes(tagStr) {
  const attrs = {};
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  for (const match of tagStr.matchAll(attrRegex)) {
    attrs[match[1].toLowerCase()] = match[2] ?? match[3] ?? "";
  }
  return attrs;
}

function fileToRoutePath(htmlFile) {
  const rel = path.relative(DIST_DIR, htmlFile).replace(/\\/g, "/");
  if (rel === "index.html") {
    return "/";
  }
  if (rel.endsWith("/index.html")) {
    return `/${rel.slice(0, -"index.html".length)}`;
  }
  return `/${rel}`;
}

function urlPathToDistFile(urlPath) {
  const clean = urlPath.split("#")[0].split("?")[0];
  if (/\.(xml|txt|css|js|svg|png|ico|json)$/i.test(clean)) {
    return path.join(DIST_DIR, clean.replace(/^\//, ""));
  }
  const trimmed = clean.replace(/^\//, "").replace(/\/$/, "");
  return trimmed
    ? path.join(DIST_DIR, trimmed, "index.html")
    : path.join(DIST_DIR, "index.html");
}

function checkNoAggregateRating(node, trail, errors) {
  if (Array.isArray(node)) {
    node.forEach((item, idx) => checkNoAggregateRating(item, `${trail}[${idx}]`, errors));
    return;
  }
  if (node && typeof node === "object") {
    for (const [key, val] of Object.entries(node)) {
      if (key.toLowerCase() === "aggregaterating") {
        errors.push(`JSON-LD contains forbidden key "${key}" at ${trail}`);
      }
      if (key === "@type" && String(val).toLowerCase() === "aggregaterating") {
        errors.push(`JSON-LD contains forbidden @type "AggregateRating" at ${trail}`);
      }
      checkNoAggregateRating(val, `${trail}.${key}`, errors);
    }
  }
}

function checkJsonLdDates(node, pageRoute, errors) {
  if (Array.isArray(node)) {
    node.forEach((item) => checkJsonLdDates(item, pageRoute, errors));
    return;
  }
  if (node && typeof node === "object") {
    const pub = node.datePublished;
    const mod = node.dateModified;
    if (typeof pub === "string" && typeof mod === "string") {
      if (Date.parse(mod) < Date.parse(pub)) {
        errors.push(`[${pageRoute}] dateModified (${mod}) is earlier than datePublished (${pub})`);
      }
    }
    for (const val of Object.values(node)) {
      checkJsonLdDates(val, pageRoute, errors);
    }
  }
}

function main() {
  if (!fs.existsSync(DIST_DIR)) {
    console.error("[SEO-GATE FAIL] dist/ directory does not exist. Run astro build first.");
    process.exit(1);
  }

  const site = readJson("src/data/site.json");
  const brands = readJson("src/data/brands.json");
  const domain = site.domain.replace(/\/$/, "");
  const brandBySlug = new Map(brands.map((b) => [b.slug, b]));
  const validAffiliateUrls = new Set(brands.map((b) => b.affiliate_url));
  const validCoupons = new Set(brands.map((b) => b.coupon_code).filter(Boolean));

  const errors = [];
  const allDistFiles = walkDir(DIST_DIR);
  const htmlFiles = allDistFiles.filter((f) => f.endsWith(".html"));
  const xmlFiles = allDistFiles.filter((f) => f.endsWith(".xml"));

  // Global 2026 residue check across all dist HTML & XML files
  for (const file of [...htmlFiles, ...xmlFiles]) {
    const content = fs.readFileSync(file, "utf8");
    if (content.includes("2026")) {
      errors.push(`Forbidden year "2026" residue found in ${path.relative(ROOT_DIR, file)}`);
    }
  }

  // Sitemap extraction (single sitemap.xml only, no sub-sitemaps or sitemap-index)
  const sitemapXmlFiles = xmlFiles.filter((f) => path.basename(f).startsWith("sitemap"));
  const extraSitemaps = sitemapXmlFiles.filter((f) => path.basename(f) !== "sitemap.xml");
  if (extraSitemaps.length > 0) {
    errors.push(
      `Sub-sitemaps / sitemap-index are forbidden; found: ${extraSitemaps.map((f) => path.basename(f)).join(", ")}`
    );
  }

  const singleSitemapFile = path.join(DIST_DIR, "sitemap.xml");
  const sitemapRoutes = new Set();
  if (!fs.existsSync(singleSitemapFile)) {
    errors.push("Missing dist/sitemap.xml");
  } else {
    const xml = fs.readFileSync(singleSitemapFile, "utf8");
    if (/<sitemapindex[\s>]/i.test(xml)) {
      errors.push("dist/sitemap.xml must be a <urlset>, not a <sitemapindex>");
    }
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    for (const loc of locs) {
      if (!loc.startsWith(domain)) {
        errors.push(`Sitemap sitemap.xml URL domain mismatch: ${loc}`);
        continue;
      }
      const route = loc.slice(domain.length) || "/";
      if (sitemapRoutes.has(route)) {
        errors.push(`Duplicate route in sitemap.xml: ${route}`);
      }
      sitemapRoutes.add(route);
      const target = urlPathToDistFile(route);
      if (!fs.existsSync(target)) {
        errors.push(`Sitemap sitemap.xml points to missing file: ${route}`);
      }
    }
  }

  const robotsFile = path.join(DIST_DIR, "robots.txt");
  if (!fs.existsSync(robotsFile)) {
    errors.push("Missing dist/robots.txt");
  } else {
    const robotsTxt = fs.readFileSync(robotsFile, "utf8");
    const expectedSitemapLine = `Sitemap: ${domain}/sitemap.xml`;
    if (!robotsTxt.includes(expectedSitemapLine)) {
      errors.push(`dist/robots.txt must contain "${expectedSitemapLine}"`);
    }
  }

  // Track duplicates & graph edges
  const seenTitles = new Map();
  const seenCanonicals = new Map();
  const indexableRoutes = new Set();
  const adjacency = new Map();
  const comparePairs = new Set();

  let checkedAffiliateLinks = 0;
  let checkedJsonLdBlocks = 0;

  for (const htmlFile of htmlFiles) {
    const html = fs.readFileSync(htmlFile, "utf8");
    const route = fileToRoutePath(htmlFile);
    const expectedCanonical = `${domain}${route}`;

    // Check noindex
    const metaTags = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => parseAttributes(m[0]));
    const robotsMeta = metaTags.find((m) => (m.name || "").toLowerCase() === "robots");
    const isNoIndex = robotsMeta ? robotsMeta.content.toLowerCase().includes("noindex") : false;

    // 1. Basic SEO tags
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : "";
    const descMeta = metaTags.find((m) => (m.name || "").toLowerCase() === "description");
    const description = descMeta ? descMeta.content.trim() : "";
    const linkTags = [...html.matchAll(/<link\b[^>]*>/gi)].map((m) => parseAttributes(m[0]));
    const canonicalTag = linkTags.find((l) => (l.rel || "").toLowerCase() === "canonical");
    const canonical = canonicalTag ? canonicalTag.href.trim() : "";

    if (!title) {
      errors.push(`[${route}] Missing <title>`);
    }
    if (!description) {
      errors.push(`[${route}] Missing <meta name="description">`);
    }
    if (!canonical) {
      errors.push(`[${route}] Missing <link rel="canonical">`);
    } else if (canonical !== expectedCanonical) {
      errors.push(`[${route}] Canonical mismatch: got "${canonical}", expected "${expectedCanonical}"`);
    }

    if (!isNoIndex) {
      indexableRoutes.add(route);
      if (title) {
        if (seenTitles.has(title)) {
          errors.push(`[${route}] Duplicate <title> "${title}" (already used on ${seenTitles.get(title)})`);
        } else {
          seenTitles.set(title, route);
        }
      }
      if (canonical) {
        if (seenCanonicals.has(canonical)) {
          errors.push(`[${route}] Duplicate canonical "${canonical}" (already used on ${seenCanonicals.get(canonical)})`);
        } else {
          seenCanonicals.set(canonical, route);
        }
      }

      // 2. Sitemap completeness for indexable pages
      if (!sitemapRoutes.has(route)) {
        errors.push(`[${route}] Indexable page missing from dist/sitemap.xml`);
      }
    } else if (sitemapRoutes.has(route)) {
      errors.push(`[${route}] Page marked noindex must not be listed in dist/sitemap.xml`);
    }

    // Compare pair symmetry tracking
    if (route.startsWith("/compare/") && route !== "/compare/") {
      const pairSlug = route.replace(/^\/compare\//, "").replace(/\/$/, "");
      const parts = pairSlug.split("-vs-");
      if (parts.length !== 2) {
        errors.push(`[${route}] Invalid compare slug format: ${pairSlug}`);
      } else {
        if (parts[0] >= parts[1]) {
          errors.push(`[${route}] Compare slug not in strict alphabetical <a-vs-b> order: ${pairSlug}`);
        }
        const reverseSlug = `${parts[1]}-vs-${parts[0]}`;
        if (comparePairs.has(reverseSlug)) {
          errors.push(`[${route}] Reverse duplicate compare page detected: ${pairSlug} & ${reverseSlug}`);
        }
        comparePairs.add(pairSlug);
      }
    }

    // 3. Links inspection (affiliate links, /go/ ban, internal links)
    const anchorMatches = [...html.matchAll(/<a\b([^>]*)>/gi)];
    const internalTargets = new Set();
    let hasAffiliateOnPage = false;

    for (const match of anchorMatches) {
      const attrs = parseAttributes(match[0]);
      const href = attrs.href ?? "";
      if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:")) {
        continue;
      }

      if (/\/go\//i.test(href)) {
        errors.push(`[${route}] Forbidden /go/ redirect link found: ${href}`);
      }

      if (href.startsWith("http://") || href.startsWith("https://")) {
        if (!href.startsWith(domain)) {
          hasAffiliateOnPage = true;
          checkedAffiliateLinks += 1;

          const slugAttr = attrs["data-brand-slug"];
          if (slugAttr) {
            const brand = brandBySlug.get(slugAttr);
            if (!brand) {
              errors.push(`[${route}] Unknown data-brand-slug "${slugAttr}" on external link ${href}`);
            } else if (href !== brand.affiliate_url) {
              errors.push(
                `[${route}] Affiliate URL mismatch for ${slugAttr}: got "${href}", expected "${brand.affiliate_url}"`
              );
            }
          } else if (!validAffiliateUrls.has(href)) {
            errors.push(`[${route}] Unverified external affiliate link: ${href}`);
          }

          if (attrs.target !== "_blank") {
            errors.push(`[${route}] External affiliate link missing target="_blank": ${href}`);
          }

          const relTokens = new Set((attrs.rel ?? "").split(/\s+/).filter(Boolean));
          for (const requiredRel of ["nofollow", "sponsored", "noopener", "noreferrer"]) {
            if (!relTokens.has(requiredRel)) {
              errors.push(`[${route}] External affiliate link missing rel="${requiredRel}": ${href}`);
            }
          }
        }
      } else if (href.startsWith("/")) {
        const cleanInternal = href.split("#")[0].split("?")[0];
        const targetFile = urlPathToDistFile(cleanInternal);
        if (!fs.existsSync(targetFile)) {
          errors.push(`[${route}] Broken internal link: ${href}`);
        } else if (!/\.(xml|txt|css|js|svg|png|ico|json)$/i.test(cleanInternal)) {
          internalTargets.add(cleanInternal.endsWith("/") ? cleanInternal : `${cleanInternal}/`);
        }
      }
    }

    // Check asset <link href="/..."> (excluding canonical/feed already handled)
    for (const l of linkTags) {
      const href = l.href ?? "";
      if (href.startsWith("/")) {
        const targetFile = urlPathToDistFile(href);
        if (!fs.existsSync(targetFile)) {
          errors.push(`[${route}] Broken internal <link> asset: ${href}`);
        }
      }
    }

    adjacency.set(route, [...internalTargets]);

    // 4. Coupon SSOT verification & date freshness
    const copyCoupons = [...html.matchAll(/data-copy-coupon="([^"]+)"/g)].map((m) => m[1]);
    for (const code of copyCoupons) {
      if (!validCoupons.has(code)) {
        errors.push(`[${route}] Rendered coupon "${code}" does not exist in src/data/brands.json`);
      }
    }

    // 5. JSON-LD validation
    const ldScripts = [
      ...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
    ];
    if (ldScripts.length === 0) {
      errors.push(`[${route}] Missing <script type="application/ld+json">`);
    }
    for (const ldMatch of ldScripts) {
      checkedJsonLdBlocks += 1;
      try {
        const parsed = JSON.parse(ldMatch[1]);
        checkNoAggregateRating(parsed, route, errors);
        checkJsonLdDates(parsed, route, errors);
      } catch (err) {
        errors.push(`[${route}] Invalid JSON-LD syntax: ${err.message}`);
      }
    }

    // 6. Conversion & Disclosure checks
    const isContentDetail =
      (route.startsWith("/guides/") && route !== "/guides/") ||
      (route.startsWith("/clients/") && route !== "/clients/") ||
      (route.startsWith("/issues/") && route !== "/issues/");
    if (isContentDetail && !html.includes('aria-label="继续选型与对比入口"')) {
      errors.push(`[${route}] Article detail page missing ConversionBox conversion module`);
    }
    if (hasAffiliateOnPage && !html.includes('aria-label="中立性与数据口径披露"')) {
      errors.push(`[${route}] Page contains affiliate links but lacks DisclosureNotice disclosure`);
    }
  }

  // SSOT plan_data_date staleness check (>180 days from reference year baseline 2027-01-01)
  const refDateMs = Date.parse(`${site.default_year}-01-01T00:00:00Z`);
  const updatedMs = Date.parse(`${site.data_updated_at}T00:00:00Z`);
  if (Number.isNaN(updatedMs)) {
    errors.push(`Invalid site.data_updated_at: ${site.data_updated_at}`);
  } else {
    const diffDays = Math.abs(refDateMs - updatedMs) / (1000 * 60 * 60 * 24);
    if (diffDays > 180) {
      errors.push(`site.data_updated_at (${site.data_updated_at}) is > 180 days stale from ${site.default_year}-01-01`);
    }
  }

  // 7. BFS click depth <= 3 from /
  const depthMap = new Map([["/", 0]]);
  const queue = ["/"];
  while (queue.length > 0) {
    const cur = queue.shift();
    const curDepth = depthMap.get(cur);
    for (const next of adjacency.get(cur) ?? []) {
      if (!depthMap.has(next)) {
        depthMap.set(next, curDepth + 1);
        queue.push(next);
      }
    }
  }

  let maxDepth = 0;
  for (const route of indexableRoutes) {
    const d = depthMap.get(route);
    if (d === undefined) {
      errors.push(`[${route}] Orphan indexable page unreachable from "/"`);
    } else {
      if (d > 3) {
        errors.push(`[${route}] Click depth from "/" is ${d} (> 3 clicks limit)`);
      }
      if (d > maxDepth) {
        maxDepth = d;
      }
    }
  }

  if (errors.length > 0) {
    console.error(`\n[SEO-GATE FAIL] Detected ${errors.length} error(s):\n`);
    errors.forEach((err, i) => console.error(`  ${i + 1}. ${err}`));
    process.exit(1);
  }

  console.log("=== Variant B SEO Gate 质检通过报告 ===");
  console.log(`站点域名: ${domain} | 默认年份: ${site.default_year} | 数据日期: ${site.data_updated_at}`);
  console.log(`HTML 总页数: ${htmlFiles.length} (可索引: ${indexableRoutes.size}, noindex: ${htmlFiles.length - indexableRoutes.size})`);
  console.log(`Sitemap 数量: 1 个 (sitemap.xml) | Sitemap 收录 URL: ${sitemapRoutes.size} 条 (100% 覆盖可索引页)`);
  console.log(`推广外链核验: ${checkedAffiliateLinks} 处 (逐字符匹配 affiliate_url + target="_blank" + rel 4属性 + 0个 /go/)`);
  console.log(`JSON-LD 校验: ${checkedJsonLdBlocks} 块 (全部可解析 + 0个 AggregateRating + dateModified >= datePublished)`);
  console.log(`对比页去重: ${comparePairs.size} 组 (<a-vs-b> 字母序且无反向重复)`);
  console.log(`可达性与年份: 最大点击深度 ${maxDepth} 跳 (<= 3) | 全量扫描 0 处 "2026" 残留`);
  console.log("[PASS] SEO-GATE ALL CHECKS PASSED (exit 0).");
}

main();
