import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

function parseCliArgs(argv) {
  const result = {
    key: process.env.INDEXNOW_KEY || "",
    site: process.env.INDEXNOW_SITE || process.env.SITE_URL || "",
    dryRun: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") {
      result.dryRun = true;
    } else if (arg === "--key" && argv[i + 1]) {
      result.key = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--key=")) {
      result.key = arg.slice("--key=".length);
    } else if (arg === "--site" && argv[i + 1]) {
      result.site = argv[i + 1];
      i += 1;
    } else if (arg.startsWith("--site=")) {
      result.site = arg.slice("--site=".length);
    }
  }
  return result;
}

function readSiteDomain() {
  const siteConfig = JSON.parse(
    fs.readFileSync(path.join(ROOT_DIR, "src", "data", "site.json"), "utf8")
  );
  return String(siteConfig.domain || "").replace(/\/$/, "");
}

function detectStaticKey() {
  for (const dir of [PUBLIC_DIR, DIST_DIR]) {
    if (!fs.existsSync(dir)) continue;
    const candidates = fs
      .readdirSync(dir)
      .filter((name) => /^[a-f0-9]{32}\.txt$/i.test(name))
      .sort();
    for (const fileName of candidates) {
      const expectedKey = fileName.slice(0, -".txt".length);
      const content = fs.readFileSync(path.join(dir, fileName), "utf8").trim();
      if (content === expectedKey) {
        return content;
      }
    }
  }
  return "";
}

function extractUrlsFromSitemapFile(filePath, visited, urlSet, targetOrigin, defaultOrigin) {
  const normalizedPath = path.resolve(filePath);
  if (visited.has(normalizedPath) || !fs.existsSync(normalizedPath)) {
    return;
  }
  visited.add(normalizedPath);

  const xml = fs.readFileSync(normalizedPath, "utf8");
  const isSitemapIndex = /<sitemapindex[\s>]/i.test(xml);

  const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());
  if (isSitemapIndex) {
    for (const loc of locs) {
      try {
        const parsed = new URL(loc);
        const childName = path.basename(parsed.pathname);
        if (childName) {
          extractUrlsFromSitemapFile(
            path.join(DIST_DIR, childName),
            visited,
            urlSet,
            targetOrigin,
            defaultOrigin
          );
        }
      } catch {
        // Ignore malformed sitemap index entry
      }
    }
    return;
  }

  for (const loc of locs) {
    if (targetOrigin && defaultOrigin && loc.startsWith(defaultOrigin)) {
      urlSet.add(`${targetOrigin}${loc.slice(defaultOrigin.length)}`);
    } else {
      urlSet.add(loc);
    }
  }
}

function collectSitemapUrls(targetOrigin) {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error("dist/ directory not found. Run `npm run build` before pushing IndexNow.");
  }

  const defaultOrigin = readSiteDomain();
  const normalizedTarget = targetOrigin.replace(/\/$/, "");
  const visited = new Set();
  const urlSet = new Set();

  for (const rootSitemap of ["sitemap.xml", "sitemap-index.xml"]) {
    const candidate = path.join(DIST_DIR, rootSitemap);
    if (fs.existsSync(candidate)) {
      extractUrlsFromSitemapFile(candidate, visited, urlSet, normalizedTarget, defaultOrigin);
    }
  }

  const subSitemaps = fs
    .readdirSync(DIST_DIR)
    .filter((name) => name.startsWith("sitemap-") && name.endsWith(".xml") && name !== "sitemap-index.xml")
    .sort();

  for (const fileName of subSitemaps) {
    extractUrlsFromSitemapFile(
      path.join(DIST_DIR, fileName),
      visited,
      urlSet,
      normalizedTarget,
      defaultOrigin
    );
  }

  return Array.from(urlSet);
}

function ensureVerificationKeyFile(key) {
  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
    throw new Error(
      "INDEXNOW_KEY must be 8-128 alphanumeric or hyphen characters per IndexNow specification."
    );
  }
  const fileName = `${key}.txt`;
  if (!fs.existsSync(PUBLIC_DIR)) {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  }
  const publicFile = path.join(PUBLIC_DIR, fileName);
  if (!fs.existsSync(publicFile) || fs.readFileSync(publicFile, "utf8").trim() !== key) {
    fs.writeFileSync(publicFile, key, "utf8");
  }
  if (fs.existsSync(DIST_DIR)) {
    const distFile = path.join(DIST_DIR, fileName);
    if (!fs.existsSync(distFile) || fs.readFileSync(distFile, "utf8").trim() !== key) {
      fs.writeFileSync(distFile, key, "utf8");
    }
  }
  return fileName;
}

async function submitBatch(payload) {
  const response = await fetch(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`IndexNow API returned HTTP ${response.status}: ${text || response.statusText}`);
  }
  return { status: response.status, body: text };
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2));
  const resolvedKey = args.key || detectStaticKey();
  const targetSite = (args.site || readSiteDomain()).replace(/\/$/, "");
  if (!targetSite.startsWith("http://") && !targetSite.startsWith("https://")) {
    throw new Error(`Invalid site URL: ${targetSite}`);
  }

  const host = new URL(targetSite).host;
  const urlList = collectSitemapUrls(targetSite);

  if (urlList.length === 0) {
    throw new Error("No URLs found in dist/sitemap.xml or dist/sitemap-*.xml");
  }

  if (!resolvedKey) {
    if (args.dryRun) {
      console.log(`[IndexNow DRY-RUN] Site: ${targetSite} | Host: ${host} | Extracted URLs: ${urlList.length}`);
      console.log(`Sample URLs: ${urlList.slice(0, 5).join(", ")}`);
      return;
    }
    console.error(
      "[IndexNow] Missing INDEXNOW_KEY and no public/<32-hex>.txt file found. Pass `--key <key>` or set `INDEXNOW_KEY` env var."
    );
    process.exit(1);
  }

  const keyFileName = ensureVerificationKeyFile(resolvedKey);
  const keyLocation = `${targetSite}/${keyFileName}`;

  const chunkSize = 10000;
  for (let i = 0; i < urlList.length; i += chunkSize) {
    const chunk = urlList.slice(i, i + chunkSize);
    const payload = {
      host,
      key: resolvedKey,
      keyLocation,
      urlList: chunk,
    };

    if (args.dryRun) {
      console.log(
        `[IndexNow DRY-RUN] Key file: ${keyFileName} | Key location: ${keyLocation} | Batch URLs: ${chunk.length}`
      );
      console.log(`Sample URLs: ${chunk.slice(0, 5).join(", ")}`);
      continue;
    }

    const res = await submitBatch(payload);
    console.log(
      `[IndexNow PUSH OK] Endpoint: ${INDEXNOW_ENDPOINT} | HTTP ${res.status} | Host: ${host} | URLs submitted: ${chunk.length}`
    );
  }
}

main().catch((err) => {
  console.error(`[IndexNow ERROR] ${err.message}`);
  process.exit(1);
});
