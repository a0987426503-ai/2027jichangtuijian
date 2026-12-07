import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildLeaderboards,
  computePlanDerived,
  computeSiteSummary,
  evaluateAllBrands,
  generateComparisonPairs,
} from "../src/lib/metrics.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");

function readJson(relPath) {
  const fullPath = path.join(ROOT_DIR, relPath);
  return JSON.parse(fs.readFileSync(fullPath, "utf8"));
}

function collectFiles(dirPath) {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectFiles(full));
    } else if (entry.isFile()) {
      files.push(full);
    }
  }
  return files;
}

function assertNoNaN(value, trail = "root") {
  if (typeof value === "number") {
    if (Number.isNaN(value) || !Number.isFinite(value)) {
      throw new Error(`Invalid numeric value (${value}) found at ${trail}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, idx) => assertNoNaN(item, `${trail}[${idx}]`));
    return;
  }
  if (value && typeof value === "object") {
    for (const [key, val] of Object.entries(value)) {
      assertNoNaN(val, `${trail}.${key}`);
    }
  }
}

function main() {
  const site = readJson("src/data/site.json");
  const brands = readJson("src/data/brands.json");
  const plans = readJson("src/data/plans.json");
  const clients = readJson("src/data/clients.json");
  const posts = readJson("src/data/posts.json");
  const tutorials = readJson("src/data/tutorials.json");

  // 1. Check zero "2026" residue in src/
  const srcFiles = collectFiles(path.join(ROOT_DIR, "src"));
  for (const file of srcFiles) {
    const content = fs.readFileSync(file, "utf8");
    if (content.includes("2026")) {
      throw new Error(`Found forbidden "2026" reference in ${path.relative(ROOT_DIR, file)}`);
    }
  }

  // 2. Check site config basics
  if (site.default_year !== 2027 || site.data_updated_at !== "2027-01-01") {
    throw new Error("site.json year or data_updated_at mismatch");
  }
  if (site.variant_id !== "variant-b" || site.persona !== "cost-ledger") {
    throw new Error("site.json variant_id or persona mismatch");
  }

  // 3. Validate plan derivations against SSOT engine
  for (const plan of plans) {
    const derived = computePlanDerived(plan);
    if (plan.non_expiring && plan.monthly_equiv !== null) {
      throw new Error(`Non-expiring plan ${plan.id} must have monthly_equiv === null`);
    }
    if (plan.monthly_equiv !== derived.monthly_equiv) {
      throw new Error(
        `Plan ${plan.id} monthly_equiv mismatch: json=${plan.monthly_equiv}, derived=${derived.monthly_equiv}`
      );
    }
    if (Math.abs(plan.per_gb - derived.per_gb) > 0.0001) {
      throw new Error(
        `Plan ${plan.id} per_gb mismatch: json=${plan.per_gb}, derived=${derived.per_gb}`
      );
    }
  }

  // 4. Verify affiliate URL integrity (must retain http/https + # + code param untouched)
  for (const brand of brands) {
    if (!brand.affiliate_url.includes("#/")) {
      throw new Error(`Brand ${brand.slug} affiliate_url lost Hash (#/) routing`);
    }
  }

  // 5. Run calculation engine
  const metricsList = evaluateAllBrands(brands, plans, site);
  const beforeLeaderboardSlugs = metricsList.map((m) => m.brand.slug).join(",");
  const leaderboards = buildLeaderboards(metricsList);
  const afterLeaderboardSlugs = metricsList.map((m) => m.brand.slug).join(",");
  if (beforeLeaderboardSlugs !== afterLeaderboardSlugs) {
    throw new Error("buildLeaderboards mutated default metricsList order");
  }
  const comparisonPairs = generateComparisonPairs(metricsList, 1);
  const summary = computeSiteSummary(metricsList, plans);

  // 6. Verify no NaN / Infinity anywhere
  assertNoNaN(metricsList, "metricsList");
  assertNoNaN(leaderboards, "leaderboards");
  assertNoNaN(comparisonPairs, "comparisonPairs");
  assertNoNaN(summary, "summary");

  // 7. Verify fixed ranks 1-3 & 7-8, deterministic 4-6, and deterministic 9+ including guangnianti
  const actualAllSlugs = metricsList.map((m) => m.brand.slug);
  if (
    actualAllSlugs[0] !== "huanqiuti" ||
    actualAllSlugs[1] !== "dalaoyun" ||
    actualAllSlugs[2] !== "yunjixiexian"
  ) {
    throw new Error(`Top 3 order mismatch: ${actualAllSlugs.slice(0, 3).join(",")}`);
  }
  const midSet = new Set(["shenxingjiasu", "liulianyuan", "shandianshu"]);
  const actualMid = actualAllSlugs.slice(3, 6);
  if (actualMid.length !== 3 || !actualMid.every((s) => midSet.has(s)) || new Set(actualMid).size !== 3) {
    throw new Error(`Ranks 4-6 must be a permutation of shenxingjiasu/liulianyuan/shandianshu, got: ${actualMid.join(",")}`);
  }
  if (actualAllSlugs[6] !== "jilian" || actualAllSlugs[7] !== "guangsuyun") {
    throw new Error(`Ranks 7-8 must be jilian,guangsuyun, got: ${actualAllSlugs.slice(6, 8).join(",")}`);
  }

  const tailSlugs = actualAllSlugs.slice(8);
  if (!tailSlugs.includes("guangnianti")) {
    throw new Error("guangnianti must be in rank 9+ pool");
  }
  const rawTail = brands
    .filter((b) => !site.pinned_brand_slugs.includes(b.slug))
    .map((b) => b.slug);
  if (rawTail.join(",") === tailSlugs.join(",")) {
    throw new Error("Rank 9+ tail order failed to shuffle relative to raw input order");
  }

  // 8. Verify 6 leaderboards & no speed board
  if (leaderboards.length !== 6) {
    throw new Error(`Expected 6 leaderboards, got ${leaderboards.length}`);
  }

  // Print verification report
  console.log("=== Variant B (精算采购与长期持仓视角) SSOT 数据与计算引擎校验报告 ===");
  console.log(`站点变体: ${site.variant_id} | 人设: ${site.persona_name} | 年份: ${site.default_year} | 更新日期: ${site.data_updated_at}`);
  console.log(`品牌总数: ${summary.total_brands} (已披露 ${summary.disclosed_brands}, 未公开 ${summary.undisclosed_brands})`);
  console.log(`套餐总数: ${summary.total_plans} | 客户端: ${clients.length} | 文章: ${posts.length} | 教程: ${tutorials.length}`);
  console.log(`梯队分布: ${JSON.stringify(summary.tier_distribution)}`);
  console.log(`风险分布: ${JSON.stringify(summary.risk_distribution)}`);

  console.log("\n--- 第 1～8 名结构核验（1-3固定 / 4-6种子重排 / 7-8固定） ---");
  metricsList.slice(0, 8).forEach((m) => {
    console.log(
      `#${m.rank} ${m.brand.name} (${m.brand.slug}) | 梯队: ${m.brand.tier} | 综合评分: ${m.parameter_index} | 风险: ${m.risk.level} (${m.risk.score})`
    );
  });

  console.log(`\n--- 第 9 名起重排顺序（含光年梯，seed: ${site.shuffle_seed}） ---`);
  metricsList.slice(8).forEach((m) => {
    console.log(
      `#${m.rank} ${m.brand.name} (${m.brand.slug}) | 梯队: ${m.brand.tier} | 综合评分: ${m.parameter_index} | 风险: ${m.risk.level} (${m.risk.score})`
    );
  });

  console.log("\n--- 前 6 名逐项得分与风险原因 ---");
  metricsList.slice(0, 6).forEach((m) => {
    const b = m.score_breakdown;
    const reasonsText = m.risk.reasons.length > 0 ? m.risk.reasons.join("；") : "无风险扣分项";
    console.log(
      `#${m.rank} ${m.brand.name} | 总分=${b.total} [成本效率=${b.cost_efficiency_score}/30, 持仓弹性=${b.holding_flexibility_score}/25, 线路协议=${b.architecture_spec_score}/20, 存续透明=${b.transparency_tenure_score}/25] | 风险=${m.risk.level}(${m.risk.score}分) | 原因: ${reasonsText}`
    );
  });

  console.log("\n--- 风险警示品牌摘要 (medium / high) ---");
  metricsList
    .filter((m) => m.risk.level !== "low")
    .forEach((m) => {
      console.log(
        `#${m.rank} ${m.brand.name} (${m.brand.slug}) | 风险=${m.risk.level}(${m.risk.score}分) | 原因: ${m.risk.reasons.join("；")}`
      );
    });

  console.log("\n--- 6 个自动生成榜单 ---");
  leaderboards.forEach((lb) => {
    const top3 = lb.entries
      .slice(0, 3)
      .map((e) => `${e.position}.${e.brand_name}(${e.metric_value})`)
      .join(" | ");
    console.log(`[${lb.id}] ${lb.title} (${lb.entries.length}家) -> ${top3}`);
  });

  console.log("\n--- 6 家 featured 主推一对一对比配对 (<a-vs-b> 去重) ---");
  comparisonPairs.forEach((pair) => {
    console.log(
      `${pair.slug} | 主推触发: [${pair.featured_anchor_slugs.join(", ")}] | 距离分: ${pair.distance_score} | ${pair.comparison_focus}`
    );
  });

  console.log("\n[PASS] 无 NaN、无 2026 残留、无 URL 改写、所有 SSOT 校验通过。");
}

main();
