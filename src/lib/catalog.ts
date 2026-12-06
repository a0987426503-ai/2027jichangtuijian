import brandsRaw from "../data/brands.json";
import clientsRaw from "../data/clients.json";
import plansRaw from "../data/plans.json";
import postsRaw from "../data/posts.json";
import siteRaw from "../data/site.json";
import tutorialsRaw from "../data/tutorials.json";
import {
  PRIMARY_FEATURED_SLUG,
  buildLeaderboards,
  computeSiteSummary,
  evaluateAllBrands,
  generateComparisonPairs,
  pinPrimaryFeaturedFirst,
} from "./metrics.ts";
import type {
  Brand,
  BrandMetrics,
  ClientApp,
  ComparisonPair,
  Leaderboard,
  Plan,
  Post,
  RiskLevel,
  SiteConfig,
  SiteSummaryStats,
  Tutorial,
} from "../types/seo.ts";

export const SITE: SiteConfig = siteRaw as SiteConfig;
export const BRANDS: Brand[] = brandsRaw as Brand[];
export const PLANS: Plan[] = plansRaw as Plan[];
export const CLIENTS: ClientApp[] = clientsRaw as ClientApp[];
export const POSTS: Post[] = postsRaw as Post[];
export const TUTORIALS: Tutorial[] = tutorialsRaw as Tutorial[];

export const BRAND_METRICS: BrandMetrics[] = evaluateAllBrands(BRANDS, PLANS, SITE);
export const LEADERBOARDS: Leaderboard[] = buildLeaderboards(BRAND_METRICS);
export const COMPARISON_PAIRS: ComparisonPair[] = generateComparisonPairs(BRAND_METRICS, 3);
export const SITE_SUMMARY: SiteSummaryStats = computeSiteSummary(BRAND_METRICS, PLANS);

export type TopicSlug =
  | "budget"
  | "annual"
  | "non-expiring"
  | "iepl"
  | "high-traffic"
  | "trojan"
  | "veteran"
  | "backup";

export interface RecommendTopic {
  slug: TopicSlug;
  title: string;
  shortTitle: string;
  description: string;
  targetKeyword: string;
  coveredKeywords: string[];
  filterCriteriaText: string;
  eliminationCriteriaText: string;
  realDemandSummary: string;
}

export const RECOMMEND_TOPICS: RecommendTopic[] = [
  {
    slug: "budget",
    title: "2027 年 20 元以内便宜机场推荐：低门槛月付试错精算清单",
    shortTitle: "20元内便宜月付",
    description: "筛选最低月付起价 ≤ ¥20 的品牌，用于首月低成本试错与小额日常轻量需求。",
    targetKeyword: "便宜机场推荐",
    coveredKeywords: ["便宜机场推荐", "低价机场推荐", "便宜梯子推荐", "15元左右月付机场推荐"],
    filterCriteriaText: "disclosure_status !== 'undisclosed' 且 min_monthly_price ≤ 20 元（按月付起价升序）",
    eliminationCriteriaText: "剔除月付起价 > 20 元及未公开定价标的；区间流量按保守下限 30GB 入账。",
    realDemandSummary: "核心诉求是在不提前锁定年费的前提下，用 ¥9.9～¥20 完成本地宽带晚高峰连通性与客户端兼容性验证。",
  },
  {
    slug: "annual",
    title: "2027 年付高性价比机场推荐：≤ 120 元年付锁仓账单对比",
    shortTitle: "≤120元年付性价比",
    description: "筛选包含年付套餐且年价 ≤ ¥120 的品牌，重点区分按月重置（per_month）与整年总量（per_year）。",
    targetKeyword: "年付机场推荐",
    coveredKeywords: ["年付机场推荐", "高性价比机场推荐", "96元年付机场划算吗 2027", "年付梯子"],
    filterCriteriaText: "含 billing_cycle === 'yearly' 且 price ≤ 120 元的品牌（优先按月重置 per_month）",
    eliminationCriteriaText: "剔除无年付档位或年付高于 ¥120 标的；明确标注 per_year 整年总量以免误判为月配额。",
    realDemandSummary: "适合已经完成首月试错、每月稳定消耗 45GB～80GB 并希望将月均成本压低至 ¥7.42～¥10/月的长期持仓用户。",
  },
  {
    slug: "non-expiring",
    title: "2027 一次性不限时流量包机场推荐：按量计费备灾清单",
    shortTitle: "不限时按量流量包",
    description: "自动命中包含 non_expiring 一次性不限时流量包的全部品牌，严格按 per_gb 排序且不计算 monthly_equiv。",
    targetKeyword: "不限时机场推荐",
    coveredKeywords: ["按量计费机场", "不限时机场推荐", "流量包机场推荐", "不限时梯子"],
    filterCriteriaText: "has_non_expiring === true（含 non_expiring=true 流量包，按流量包 per_gb 升序）",
    eliminationCriteriaText: "剔除仅提供月付或年付到期清零套餐的品牌；不限时包 monthly_equiv 严格保留 null。",
    realDemandSummary: "面向低频刚需、差旅备用或主用线路故障时的容灾切换需求，核心指标是总包起购金额与每 GB 储备单价。",
  },
  {
    slug: "iepl",
    title: "2027 IEPL / IPLC 专线机场推荐：跨境专线与高规范架构清单",
    shortTitle: "IEPL/IPLC 专线推荐",
    description: "自动汇总明确披露 IEPL 或 IPLC 专线传输标识的品牌，按参数指数与低风险等级排序。",
    targetKeyword: "专线机场推荐",
    coveredKeywords: ["专线机场推荐", "高速机场推荐", "低延迟机场推荐", "IEPL 专线机场推荐 2027"],
    filterCriteriaText: "line_type 包含 'IEPL' 或 'IPLC'（按低风险优先与 parameter_index 降序）",
    eliminationCriteriaText: "剔除暂未明确标示专线或仅披露普通中转接入的品牌。",
    realDemandSummary: "跨境专线用户看重晚高峰抗抖动与合规线路透明度；推荐优先选已标示专线且稳健运营 ≥2 年的标的配合首月实测。",
  },
  {
    slug: "high-traffic",
    title: "2027 大流量机场套餐推荐：≥ 300GB/月 高配档位单价榜",
    shortTitle: "≥300GB/月大流量",
    description: "自动命中提供单月 ≥ 300GB 配额档位的品牌，按高配档位每 GB 边际成本排序。",
    targetKeyword: "大流量机场",
    coveredKeywords: ["大流量机场", "高配套餐", "流媒体解锁机场选购参考 2027", "高速机场推荐"],
    filterCriteriaText: "至少包含 1 档 data_period === 'per_month' 且 data_gb ≥ 300 的月付套餐",
    eliminationCriteriaText: "剔除最高月配额不足 300GB 的轻量品牌，确保 4K 流媒体与大型镜像拉取不会中途断流。",
    realDemandSummary: "4K 流媒体（约 7.2GB/h）与高频开发者每月流量常突破 200GB，需关注大流量档的边际单 GB 降至 ¥0.13～¥0.18 的品牌。",
  },
  {
    slug: "trojan",
    title: "2027 支持 Trojan 协议机场推荐：双协议与传统内核兼容清单",
    shortTitle: "Trojan 协议兼容",
    description: "自动命中 protocols 包含 Trojan 的品牌，覆盖纯 Trojan 与 VLESS/Trojan 双协议栈选型。",
    targetKeyword: "Trojan 专线机场推荐",
    coveredKeywords: ["Trojan 专线机场推荐", "Clash 推荐 2027", "v2rayN 机场推荐 2027"],
    filterCriteriaText: "brand.protocols.includes('Trojan')（按 parameter_index 降序）",
    eliminationCriteriaText: "剔除仅支持单一 VLESS 或协议未公开的品牌，方便老版本代理工具或企业受限网络环境兼容。",
    realDemandSummary: "部分旧款路由器固件、精简版客户端或特定 TLS 伪装环境下仍依赖 Trojan 协议，具备 VLESS/Trojan 双协议更稳妥。",
  },
  {
    slug: "veteran",
    title: "2027 老牌稳定机场推荐：成立 ≥ 2 年运营存续标的审计",
    shortTitle: "老牌稳定（≥2年）",
    description: "筛选在 2027 年已运营满 2 年及以上（成立年份 ≤ 2025）且参数公开的品牌，规避新站早期波动。",
    targetKeyword: "老牌机场推荐",
    coveredKeywords: ["稳定机场推荐", "老牌机场推荐", "靠谱机场推荐", "2027 机场推荐"],
    filterCriteriaText: "established_year !== null 且 (2027 - established_year) >= 2（按存续年限与参数指数排序）",
    eliminationCriteriaText: "剔除 2027 年新设站点（存续不足 1 年）及成立年份未公开的高风险标的。",
    realDemandSummary: "长期持仓最怕运营存续过短带来的沉没风险，优先挑选 2022～2024 年设站、风险分 0～1 分的低风险序列。",
  },
  {
    slug: "backup",
    title: "2027 备用机场搭配方案：主力年付 + 低门槛/不限时容灾组合",
    shortTitle: "备用搭配与试错",
    description: "自动筛选满足低月付试错（≤ ¥18）或自带一次性不限时流量包的品牌，给出“主备双持”仓位方案。",
    targetKeyword: "备用梯子推荐",
    coveredKeywords: ["备用梯子推荐", "便宜机场推荐", "不限时梯子", "机场推荐 2027"],
    filterCriteriaText: "has_non_expiring === true 或 (min_monthly_price !== null && min_monthly_price <= 18)",
    eliminationCriteriaText: "剔除既无低门槛试错、又无不限时包的高门槛纯月付/未知品牌。",
    realDemandSummary: "任何单一机场均存在临时维护或地区波动概率，用 1 家低风险主力年付搭配 1 份不限时包或 ¥9.9～¥15 备用卡是最稳妥的持仓结构。",
  },
];

export function getTopicBySlug(slug: string): RecommendTopic | undefined {
  return RECOMMEND_TOPICS.find((t) => t.slug === slug);
}

export function getTopicFilteredBrands(slug: TopicSlug): BrandMetrics[] {
  const disclosed = BRAND_METRICS.filter((m) => m.brand.disclosure_status !== "undisclosed");

  const sortFiltered = (): BrandMetrics[] => {
    switch (slug) {
      case "budget":
        return disclosed
          .filter((m) => m.brand.min_monthly_price !== null && m.brand.min_monthly_price <= 20)
          .sort((a, b) => (a.brand.min_monthly_price ?? 99) - (b.brand.min_monthly_price ?? 99));

      case "annual":
        return disclosed
          .filter((m) => m.plans.some((p) => p.billing_cycle === "yearly" && p.price <= 120))
          .sort((a, b) => {
            const aPerMonth = a.best_yearly_plan?.data_period === "per_month" ? 0 : 1;
            const bPerMonth = b.best_yearly_plan?.data_period === "per_month" ? 0 : 1;
            if (aPerMonth !== bPerMonth) return aPerMonth - bPerMonth;
            return (a.yearly_monthly_equiv ?? 99) - (b.yearly_monthly_equiv ?? 99);
          });

      case "non-expiring":
        return disclosed
          .filter((m) => m.has_non_expiring)
          .sort((a, b) => (a.best_non_expiring_per_gb ?? 99) - (b.best_non_expiring_per_gb ?? 99));

      case "iepl":
        return disclosed
          .filter((m) => m.brand.line_type.includes("IEPL") || m.brand.line_type.includes("IPLC"))
          .sort((a, b) => {
            if (a.risk.score !== b.risk.score) return a.risk.score - b.risk.score;
            return b.parameter_index - a.parameter_index;
          });

      case "high-traffic":
        return disclosed
          .filter((m) => m.plans.some((p) => p.data_period === "per_month" && p.data_gb >= 300))
          .sort((a, b) => {
            const aMax = Math.max(...a.plans.filter((p) => p.data_period === "per_month").map((p) => p.data_gb));
            const bMax = Math.max(...b.plans.filter((p) => p.data_period === "per_month").map((p) => p.data_gb));
            return bMax - aMax;
          });

      case "trojan":
        return disclosed
          .filter((m) => m.brand.protocols.includes("Trojan"))
          .sort((a, b) => b.parameter_index - a.parameter_index);

      case "veteran":
        return disclosed
          .filter((m) => m.tenure_years !== null && m.tenure_years >= 2)
          .sort((a, b) => {
            if ((b.tenure_years ?? 0) !== (a.tenure_years ?? 0)) {
              return (b.tenure_years ?? 0) - (a.tenure_years ?? 0);
            }
            return b.parameter_index - a.parameter_index;
          });

      case "backup":
        return disclosed
          .filter(
            (m) =>
              m.has_non_expiring ||
              (m.brand.min_monthly_price !== null && m.brand.min_monthly_price <= 18)
          )
          .sort((a, b) => {
            if (a.has_non_expiring !== b.has_non_expiring) {
              return a.has_non_expiring ? -1 : 1;
            }
            return (a.brand.min_monthly_price ?? 99) - (b.brand.min_monthly_price ?? 99);
          });
    }
  };

  return pinPrimaryFeaturedFirst(sortFiltered(), (m) => m.brand.slug || PRIMARY_FEATURED_SLUG);
}

export interface TextSegment {
  text: string;
  brandSlug?: string;
}

/**
 * Split plain text so the FIRST occurrence of any known brand name
 * becomes an internal link segment to `/reviews/<slug>/`.
 */
export function linkifyFirstBrandMentions(
  text: string,
  seenSlugs: Set<string> = new Set()
): TextSegment[] {
  const sortedNames = [...BRANDS].sort((a, b) => b.name.length - a.name.length);
  const pattern = new RegExp(
    `(${sortedNames.map((b) => b.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`,
    "g"
  );

  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(pattern)) {
    const idx = match.index ?? 0;
    const matchedName = match[0];
    const matchedBrand = sortedNames.find((b) => b.name === matchedName);

    if (idx > lastIndex) {
      segments.push({ text: text.slice(lastIndex, idx) });
    }

    if (matchedBrand && !seenSlugs.has(matchedBrand.slug)) {
      seenSlugs.add(matchedBrand.slug);
      segments.push({ text: matchedName, brandSlug: matchedBrand.slug });
    } else {
      segments.push({ text: matchedName });
    }

    lastIndex = idx + matchedName.length;
  }

  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex) });
  }

  return segments;
}

export interface IssueTopic {
  slug: string;
  title: string;
  summary: string;
  updatedAt: string;
}

export const ISSUE_TOPICS: IssueTopic[] = [
  {
    slug: "per-year-vs-per-month-quota",
    title: "年付套餐显示 70GB/年 与 60GB/月 如何区分避免误判",
    summary: "核对整年总量（per_year）与按月重置（per_month）的配额重置周期差异。",
    updatedAt: SITE.data_updated_at,
  },
  {
    slug: "subscription-import-failed",
    title: "2027 客户端导入订阅提示格式不支持或缺少 VLESS 节点排查",
    summary: "检查内核是否升级至 Mihomo / Xray-core / sing-box 以支持 VLESS 与 Trojan 订阅。",
    updatedAt: SITE.data_updated_at,
  },
  {
    slug: "non-expiring-traffic-drain",
    title: "一次性不限时流量包在客户端后台自动耗流排查",
    summary: "通过调整测速间隔与分离默认规则组，防止备用不限时流量包被后台探测消耗。",
    updatedAt: SITE.data_updated_at,
  },
  {
    slug: "coupon-and-hash-url-check",
    title: "官方带 Hash（#）推广链接跳转异常与优惠码大小写核对",
    summary: "确认浏览器未拦截 SPA Hash 路由参数，并在结算前核验区分大小写的公开优惠码。",
    updatedAt: SITE.data_updated_at,
  },
];

export interface GuideRouteItem {
  slug: string;
  title: string;
  kind: "post" | "tutorial";
  updatedAt: string;
}

export const GUIDE_POSTS: Post[] = POSTS.filter((p) => (p.channel ?? "guides") === "guides");
export const ISSUE_POSTS: Post[] = POSTS.filter((p) => p.channel === "issues");
export const GUIDE_TUTORIALS: Tutorial[] = TUTORIALS.filter(
  (t) => (t.channel ?? "guides") === "guides"
);
export const CLIENT_TUTORIALS: Tutorial[] = TUTORIALS.filter((t) => t.channel === "clients");

export function getArticleUrl(item: { slug: string; channel?: "guides" | "clients" | "issues" }): string {
  const channel = item.channel ?? "guides";
  return `/${channel}/${item.slug}/`;
}

export const GUIDE_ROUTES: GuideRouteItem[] = [
  ...GUIDE_POSTS.map((p) => ({
    slug: p.slug,
    title: p.title,
    kind: "post" as const,
    updatedAt: p.updated_at,
  })),
  ...GUIDE_TUTORIALS.map((t) => ({
    slug: t.slug,
    title: t.title,
    kind: "tutorial" as const,
    updatedAt: t.updated_at,
  })),
];

export function getBrandBySlug(slug: string): Brand | undefined {
  return BRANDS.find((b) => b.slug === slug);
}

export function getBrandMetricsBySlug(slug: string): BrandMetrics | undefined {
  return BRAND_METRICS.find((m) => m.brand.slug === slug);
}

export function getFeaturedBrandMetrics(): BrandMetrics[] {
  return BRAND_METRICS.filter((m) => m.brand.tier === "featured");
}

export function getRiskBadgeMeta(level: RiskLevel): {
  label: string;
  shortLabel: string;
  classes: string;
} {
  if (level === "low") {
    return {
      label: "低风险 (LOW)",
      shortLabel: "LOW",
      classes: "bg-emerald-50 text-emerald-800 border border-emerald-200",
    };
  }
  if (level === "medium") {
    return {
      label: "中风险 (MEDIUM)",
      shortLabel: "MEDIUM",
      classes: "bg-amber-50 text-amber-800 border border-amber-200",
    };
  }
  return {
    label: "高风险 (HIGH)",
    shortLabel: "HIGH",
    classes: "bg-rose-50 text-rose-800 border border-rose-200",
  };
}

export function formatCNY(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return "未公开";
  }
  return Number.isInteger(value) ? `¥${value}` : `¥${value.toFixed(2)}`;
}

export function formatPerGb(value: number | null): string {
  if (value === null || Number.isNaN(value)) {
    return "未公开";
  }
  return `¥${value.toFixed(2)}/GB`;
}

export function getBrandConflicts(brand: Brand, brandPlans: readonly Plan[]): string[] {
  const conflicts: string[] = [];

  const couponNotePlan = brandPlans.find((p) => p.note && p.note.includes("券后"));
  if (couponNotePlan) {
    conflicts.push(
      `公开年付标价为 ¥${couponNotePlan.price}/年（折合 ¥${couponNotePlan.monthly_equiv}/月），另有宣传口径提及“${couponNotePlan.note}”；本站 SSOT 账本统一按官网标价 ¥${couponNotePlan.price}/年入账，实际结算以结账页输入优惠码 ${brand.coupon_code ?? ""} 后为准。`
    );
  }

  const perYearPlan = brandPlans.find((p) => p.data_period === "per_year");
  if (perYearPlan) {
    conflicts.push(
      `年付档（¥${perYearPlan.price}/年）标注“${perYearPlan.data_gb}GB/年”，部分买方容易误读为“每月 ${perYearPlan.data_gb}GB”；按整年总量口径，真实单价为 ¥${perYearPlan.per_gb.toFixed(2)}/GB，绝不将总量除以 12 折算。`
    );
  }

  const rangePlan = brandPlans.find((p) => p.note && p.note.includes("30~50GB"));
  if (rangePlan) {
    conflicts.push(
      `公开套餐流量为“30~50GB”浮动区间（不同活动批次或地区策略存在差异）；本账本严格取保守下限 30GB 计算单 GB 成本，若实际到账 50GB，单位成本将低于表内保守值。`
    );
  }

  if (brand.disclosure_status === "undisclosed") {
    conflicts.push(
      `当前仅收录官方直达入口，成立年份、月付起价、线路类型与协议细节均未公开，因此无法形成交叉校验口径。`
    );
  }

  return conflicts;
}

export function getBrandLeaderboardPositions(slug: string): Array<{
  id: string;
  title: string;
  position: number | null;
  total: number;
  metricValue: string | null;
}> {
  return LEADERBOARDS.map((lb) => {
    const found = lb.entries.find((e) => e.brand_slug === slug);
    return {
      id: lb.id,
      title: lb.title,
      position: found ? found.position : null,
      total: lb.entries.length,
      metricValue: found ? found.metric_value : null,
    };
  });
}

