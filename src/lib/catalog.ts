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
    title: "2027 便宜机场推荐：20 元以内高性价比入门月付精选清单",
    shortTitle: "20元内便宜月付",
    description: "筛选最低月付起价 ≤ ¥20 的稳定机场，适合首月低门槛试错与轻量日常需求。",
    targetKeyword: "便宜机场推荐",
    coveredKeywords: ["便宜机场推荐", "低价机场推荐", "便宜梯子推荐", "2027 机场推荐"],
    filterCriteriaText: "信息披露完整且最低月付起价 ≤ 20 元（按月付门槛升序排列）",
    eliminationCriteriaText: "剔除月付起价高于 20 元及暂未公开定价的站点；区间流量按保守下限核算。",
    realDemandSummary: "核心诉求是在不提前锁定年费的前提下，用较低首月门槛完成本地宽带晚高峰连通性与客户端兼容性验证。",
  },
  {
    slug: "annual",
    title: "2027 年付机场推荐：120 元以内高性价比长期持仓优选",
    shortTitle: "≤120元年付性价比",
    description: "筛选年付 ≤ ¥120 的高性价比专线机场，严格区分按月重置与整年固定总量。",
    targetKeyword: "年付机场推荐",
    coveredKeywords: ["年付机场推荐", "高性价比机场推荐", "稳定机场推荐", "2027 机场推荐"],
    filterCriteriaText: "提供年付周期套餐且年价 ≤ 120 元（优先展示按月重置配额方案）",
    eliminationCriteriaText: "剔除无年付档位或年付高于 ¥120 标的；明确区分整年总量方案以免误判为月配额。",
    realDemandSummary: "适合已经完成首月试错、每月稳定用网并希望将月均持仓成本压低至 ¥10 以内的长期用户。",
  },
  {
    slug: "non-expiring",
    title: "2027 不限时机场推荐：一次性按量流量包备用精选方案",
    shortTitle: "不限时按量流量包",
    description: "汇总支持一次性不限时流量包的靠谱机场，按每 GB 单价排序，适合低频与备灾场景。",
    targetKeyword: "不限时机场推荐",
    coveredKeywords: ["按量计费机场", "不限时机场推荐", "流量包机场推荐", "备用机场推荐"],
    filterCriteriaText: "提供一次性不限时流量包（严格按流量包单 GB 成本升序排列）",
    eliminationCriteriaText: "剔除仅提供按月或按年到期清零套餐的品牌；不限时包不按月均摊。",
    realDemandSummary: "面向低频刚需、差旅备用或主用线路维护时的容灾切换需求，核心指标是总包起购门槛与每 GB 储备单价。",
  },
  {
    slug: "iepl",
    title: "2027 专线机场推荐：IEPL / IPLC 高速稳定跨境专线精选",
    shortTitle: "IEPL/IPLC 专线推荐",
    description: "精选明确采用 IEPL 或 IPLC 跨境专线传输的稳定高速机场，按综合评分与低风险排序。",
    targetKeyword: "专线机场推荐",
    coveredKeywords: ["专线机场推荐", "高速机场推荐", "稳定机场推荐", "IEPL 专线机场推荐 2027"],
    filterCriteriaText: "传输架构明确采用 IEPL 或 IPLC 专线（低风险优先并按综合评分降序）",
    eliminationCriteriaText: "剔除暂未明确标示专线或仅使用普通中转接入的品牌。",
    realDemandSummary: "跨境专线用户看重晚高峰抗抖动与线路透明度；推荐优先选已标示专线且稳健运营 2 年以上的品牌并先月付实测。",
  },
  {
    slug: "high-traffic",
    title: "2027 大流量高速机场推荐：月配额 ≥300GB 高效单价榜",
    shortTitle: "≥300GB/月大流量",
    description: "汇总提供单月 ≥300GB 大流量档位的高速机场，按高配档位每 GB 边际成本排序。",
    targetKeyword: "高速机场推荐",
    coveredKeywords: ["大流量机场", "高速机场推荐", "高配套餐", "流媒体解锁机场推荐"],
    filterCriteriaText: "至少包含 1 档按月重置且月流量 ≥ 300GB 的套餐方案",
    eliminationCriteriaText: "剔除最高月配额不足 300GB 的轻量品牌，确保 4K 流媒体与大型镜像拉取不断流。",
    realDemandSummary: "4K 流媒体与高频开发者每月消耗常突破 200GB，需重点关注大流量高配档的边际单 GB 成本。",
  },
  {
    slug: "trojan",
    title: "2027 Trojan 机场推荐：双协议稳定兼容与老设备适配清单",
    shortTitle: "Trojan 协议兼容",
    description: "汇总原生支持 Trojan 协议的靠谱机场，覆盖纯 Trojan 与 VLESS/Trojan 双协议栈选型。",
    targetKeyword: "好用机场推荐",
    coveredKeywords: ["Trojan 专线机场推荐", "好用机场推荐", "Clash 机场推荐 2027", "v2rayN 机场推荐 2027"],
    filterCriteriaText: "公开协议栈明确支持 Trojan（按综合评分降序排列）",
    eliminationCriteriaText: "剔除仅支持单一协议或暂未公开协议细节的品牌，方便老版本代理工具或路由器环境兼容。",
    realDemandSummary: "部分路由器固件、精简客户端或特定 TLS 伪装环境下仍依赖 Trojan 协议，具备 VLESS/Trojan 双协议更稳妥。",
  },
  {
    slug: "veteran",
    title: "2027 老牌机场推荐：成立 ≥2 年稳定运营机场评测榜单",
    shortTitle: "老牌稳定（≥2年）",
    description: "筛选至 2027 年已稳健运营满 2 年及以上（成立年份 ≤ 2025）且定价透明的靠谱老牌机场。",
    targetKeyword: "老牌机场推荐",
    coveredKeywords: ["稳定机场推荐", "老牌机场推荐", "靠谱机场推荐", "2027 机场推荐"],
    filterCriteriaText: "成立年份已明确披露且至 2027 年稳健运营满 2 年及以上（按存续年限与综合评分排序）",
    eliminationCriteriaText: "剔除 2027 年新设站点（存续不足 1 年）及成立年份未公开的观察站点。",
    realDemandSummary: "长期持仓最怕运营周期过短带来的沉没风险，优先挑选 2022～2024 年设站、风控评级为低风险的老牌队列。",
  },
  {
    slug: "backup",
    title: "2027 备用机场推荐：主力专线 + 低门槛或按量容灾双持方案",
    shortTitle: "备用搭配与试错",
    description: "筛选支持低门槛月付（≤ ¥18）或自带一次性不限时流量包的机场，构建高可用主备双持组合。",
    targetKeyword: "备用梯子推荐",
    coveredKeywords: ["备用梯子推荐", "备用机场推荐", "便宜机场推荐", "不限时梯子"],
    filterCriteriaText: "支持一次性不限时流量包，或最低月付试错门槛 ≤ 18 元",
    eliminationCriteriaText: "剔除既无低门槛试错、又无不限时流量包的较高门槛纯周期方案。",
    realDemandSummary: "任何单一线路均可能出现临时维护或局部波动，用 1 家低风险主力年付搭配 1 份不限时包或低价备用卡是最稳妥的架构。",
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
    title: "年付套餐显示整年总量与按月重置如何区分避免误判",
    summary: "核对整年固定总量与按月重置周期的配额差异，避免提前耗尽全年流量。",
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
    title: "官方带 Hash（#）链接跳转异常与优惠码大小写核对",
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
      `公开年付标价为 ¥${couponNotePlan.price}/年（折合 ¥${couponNotePlan.monthly_equiv}/月），另有宣传口径提及“${couponNotePlan.note}”；本站统一按官网标价 ¥${couponNotePlan.price}/年核算，实际结算以结账页输入优惠码 ${brand.coupon_code ?? ""} 后为准。`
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
      `公开套餐流量为“30~50GB”浮动区间（不同活动批次或地区策略存在差异）；本模型严格取保守下限 30GB 计算单 GB 成本，若实际到账 50GB，单位成本将低于表内保守值。`
    );
  }

  if (brand.disclosure_status === "undisclosed") {
    conflicts.push(
      `当前仅收录官方直达入口，成立年份、月付起价、线路类型与协议细节均以官网实时页面为准。`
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

