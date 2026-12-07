import type {
  Brand,
  BrandMetrics,
  BrandTier,
  ComparisonPair,
  Leaderboard,
  LeaderboardEntry,
  ParameterScoreBreakdown,
  Plan,
  RiskAssessment,
  RiskLevel,
  SiteConfig,
  SiteSummaryStats,
} from "../types/seo.ts";

export const PRIMARY_FEATURED_SLUG = "huanqiuti";

/**
 * Stably pin the primary featured brand (`huanqiuti`) to position #1
 * whenever it is present in a list, preserving relative order of all other items.
 */
export function pinPrimaryFeaturedFirst<T>(
  items: readonly T[],
  getSlug: (item: T) => string
): T[] {
  const primary: T[] = [];
  const others: T[] = [];
  for (const item of items) {
    if (getSlug(item) === PRIMARY_FEATURED_SLUG) {
      primary.push(item);
    } else {
      others.push(item);
    }
  }
  return [...primary, ...others];
}

function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hashSeedFnv1a(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createMulberry32(seedInt: number): () => number {
  let state = seedInt >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: readonly T[], seed: string): T[] {
  const result = [...items];
  const rng = createMulberry32(hashSeedFnv1a(seed));
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

/**
 * Dynamically derive monthly_equiv and per_gb strictly following Variant B ledger rules:
 * - non_expiring / one_time: monthly_equiv = null, per_gb = price / data_gb
 * - yearly + per_year: monthly_equiv = price / 12, per_gb = price / data_gb (never divide total GB by 12)
 * - yearly + per_month: monthly_equiv = price / 12, per_gb = price / (data_gb * 12)
 * - monthly + per_month: monthly_equiv = price, per_gb = price / data_gb
 */
export function computePlanDerived(plan: Plan): {
  monthly_equiv: number | null;
  per_gb: number;
} {
  if (plan.data_gb <= 0 || plan.price < 0) {
    return { monthly_equiv: null, per_gb: 0 };
  }

  if (plan.non_expiring || plan.billing_cycle === "one_time" || plan.data_period === "one_time") {
    return {
      monthly_equiv: null,
      per_gb: roundTo(plan.price / plan.data_gb, 4),
    };
  }

  if (plan.billing_cycle === "yearly") {
    const monthlyEquiv = roundTo(plan.price / 12, 2);
    const perGb =
      plan.data_period === "per_year"
        ? roundTo(plan.price / plan.data_gb, 4)
        : roundTo(plan.price / (plan.data_gb * 12), 4);
    return { monthly_equiv: monthlyEquiv, per_gb: perGb };
  }

  return {
    monthly_equiv: roundTo(plan.price, 2),
    per_gb: roundTo(plan.price / plan.data_gb, 4),
  };
}

function getLineArchitectureScore(lineType: string): number {
  const normalized = lineType.toUpperCase();
  if (!normalized || normalized === "UNKNOWN" || normalized === "未公开") {
    return 0;
  }
  if (normalized.includes("IPLC") && normalized.includes("IEPL")) {
    return 12;
  }
  if (normalized === "IEPL" || normalized === "IPLC") {
    return 11;
  }
  if (normalized.includes("IEPL") || normalized.includes("IPLC")) {
    return 10;
  }
  if (normalized.includes("BGP")) {
    return 8;
  }
  return 6;
}

function getProtocolStackScore(protocols: readonly string[]): number {
  if (protocols.length === 0) {
    return 0;
  }
  const hasVless = protocols.includes("VLESS");
  const hasTrojan = protocols.includes("Trojan");
  if (hasVless && hasTrojan) {
    return 8;
  }
  if (hasVless) {
    return 7;
  }
  if (hasTrojan) {
    return 6;
  }
  return 4;
}

export function computeRiskAssessment(
  brand: Brand,
  brandPlans: readonly Plan[],
  referenceYear: number
): RiskAssessment {
  let score = 0;
  const reasons: string[] = [];

  const tenureYears =
    brand.established_year !== null ? Math.max(0, referenceYear - brand.established_year) : null;
  const hasYearly = brandPlans.some((p) => p.billing_cycle === "yearly");
  const hasPerYearCap = brandPlans.some((p) => p.data_period === "per_year");
  const cyclicPerMonthPlans = brandPlans.filter(
    (p) => !p.non_expiring && p.data_period === "per_month"
  );
  const bestCyclicPerGb =
    cyclicPerMonthPlans.length > 0
      ? Math.min(...cyclicPerMonthPlans.map((p) => computePlanDerived(p).per_gb))
      : null;

  if (
    brand.disclosure_status === "undisclosed" ||
    brand.established_year === null ||
    brand.min_monthly_price === null ||
    brandPlans.length === 0
  ) {
    score += 2;
    reasons.push("核心定价、成立年份或套餐明细未公开");
  }

  if (brand.line_type === "unknown" || brand.protocols.length === 0) {
    score += 1;
    reasons.push("传输线路类型或代理协议未公开");
  }

  if (tenureYears !== null && tenureYears < 1) {
    score += 2;
    reasons.push(`${brand.established_year}年新设站点，运营存续期不足1年`);
  } else if (tenureYears !== null && tenureYears >= 1 && tenureYears <= 2) {
    score += 1;
    reasons.push(`运营存续期较短（${tenureYears}年），长期持仓需持续跟踪`);
  }

  if (brand.coupon_code === null) {
    score += 1;
    reasons.push("未公开可用优惠码，缺少折扣安全垫");
  }

  if (brandPlans.length > 0 && !hasYearly) {
    score += 1;
    reasons.push("未公开年付周期套餐，长期成本锁定灵活性受限");
  }

  if (hasPerYearCap) {
    score += 1;
    reasons.push("年付为整年固定总量口径，高频消耗易提前耗尽配额");
  }

  if (bestCyclicPerGb !== null && bestCyclicPerGb > 0.25) {
    score += 1;
    reasons.push(`循环套餐最低保守单GB成本偏高（${bestCyclicPerGb.toFixed(2)}元/GB）`);
  }

  let level: RiskLevel = "low";
  if (score >= 4) {
    level = "high";
  } else if (score >= 2) {
    level = "medium";
  }

  return { score, level, reasons };
}

export function computeParameterScore(
  brand: Brand,
  brandPlans: readonly Plan[],
  referenceYear: number
): ParameterScoreBreakdown {
  const derivedPlans = brandPlans.map((p) => ({
    plan: p,
    derived: computePlanDerived(p),
  }));

  const cyclicPerMonth = derivedPlans.filter(
    (item) => !item.plan.non_expiring && item.plan.data_period === "per_month"
  );
  const yearlyPerMonth = derivedPlans.filter(
    (item) => item.plan.billing_cycle === "yearly" && item.plan.data_period === "per_month"
  );
  const yearlyPerYear = derivedPlans.filter(
    (item) => item.plan.billing_cycle === "yearly" && item.plan.data_period === "per_year"
  );
  const hasMonthly = derivedPlans.some((item) => item.plan.billing_cycle === "monthly");
  const hasNonExpiring = derivedPlans.some((item) => item.plan.non_expiring);

  // 1. Cost efficiency score (0-30)
  let entryThresholdScore = 0;
  if (brand.min_monthly_price !== null) {
    entryThresholdScore = roundTo(
      clamp(10 - Math.max(0, brand.min_monthly_price - 15) * 0.25, 2, 10),
      1
    );
  }

  let unitCostScore = 0;
  if (cyclicPerMonth.length > 0) {
    const bestPerGb = Math.min(...cyclicPerMonth.map((item) => item.derived.per_gb));
    const bestNorm = clamp((0.4 - bestPerGb) / (0.4 - 0.1), 0, 1);

    const monthlyItems = derivedPlans.filter((item) => item.plan.billing_cycle === "monthly");
    const entryMonthly =
      monthlyItems.length > 0
        ? monthlyItems.reduce((minItem, cur) =>
            cur.plan.price < minItem.plan.price ? cur : minItem
          )
        : null;
    const entryPerGb = entryMonthly ? entryMonthly.derived.per_gb : bestPerGb;
    const entryNorm = clamp((0.4 - entryPerGb) / (0.4 - 0.13), 0, 1);

    unitCostScore = roundTo(bestNorm * 6 + entryNorm * 6, 1);
  }

  let yearlyLeverageScore = 0;
  if (yearlyPerMonth.length > 0) {
    const bestYearlyMonthly = Math.min(
      ...yearlyPerMonth.map((item) => item.derived.monthly_equiv ?? Infinity)
    );
    if (bestYearlyMonthly <= 8) {
      yearlyLeverageScore = 8;
    } else if (bestYearlyMonthly <= 10) {
      yearlyLeverageScore = 6;
    } else {
      yearlyLeverageScore = 4;
    }
  } else if (yearlyPerYear.length > 0) {
    yearlyLeverageScore = 3;
  } else if (brandPlans.length > 0) {
    yearlyLeverageScore = 1;
  }

  const costEfficiencyScore = roundTo(
    clamp(entryThresholdScore + unitCostScore + yearlyLeverageScore, 0, 30),
    1
  );

  // 2. Holding flexibility score (0-25)
  let holdingFlexibilityScore = 0;
  if (hasMonthly) {
    holdingFlexibilityScore += 9;
  }
  if (yearlyPerMonth.length > 0) {
    holdingFlexibilityScore += 9;
  } else if (yearlyPerYear.length > 0) {
    holdingFlexibilityScore += 6;
  }
  if (hasNonExpiring) {
    holdingFlexibilityScore += 2;
  }
  if (brandPlans.length >= 3) {
    holdingFlexibilityScore += 4;
  } else if (brandPlans.length === 2) {
    holdingFlexibilityScore += 3;
  } else if (brandPlans.length === 1) {
    holdingFlexibilityScore += 1;
  }
  holdingFlexibilityScore = roundTo(clamp(holdingFlexibilityScore, 0, 25), 1);

  // 3. Architecture spec score (0-20)
  const architectureSpecScore = roundTo(
    clamp(
      getLineArchitectureScore(brand.line_type) + getProtocolStackScore(brand.protocols),
      0,
      20
    ),
    1
  );

  // 4. Transparency & tenure score (0-25)
  const tenureYears =
    brand.established_year !== null ? Math.max(0, referenceYear - brand.established_year) : null;
  let tenureScore = 0;
  if (tenureYears !== null) {
    if (tenureYears >= 5) {
      tenureScore = 11;
    } else if (tenureYears >= 3) {
      tenureScore = 9;
    } else if (tenureYears >= 1) {
      tenureScore = 6;
    } else {
      tenureScore = 2;
    }
  }

  let disclosureScore = 0;
  if (brand.min_monthly_price !== null && brandPlans.length > 0) {
    disclosureScore += 5;
  }
  if (brand.coupon_code !== null) {
    disclosureScore += 4;
  }
  if (brand.line_type !== "unknown" && brand.protocols.length > 0) {
    disclosureScore += 2;
  }
  if (brand.tier === "featured") {
    disclosureScore += 3;
  } else if (brand.tier === "recommended") {
    disclosureScore += 1;
  }

  const transparencyTenureScore = roundTo(clamp(tenureScore + disclosureScore, 0, 25), 1);
  const total = roundTo(
    clamp(
      costEfficiencyScore +
        holdingFlexibilityScore +
        architectureSpecScore +
        transparencyTenureScore,
      0,
      100
    ),
    1
  );

  return {
    cost_efficiency_score: costEfficiencyScore,
    holding_flexibility_score: holdingFlexibilityScore,
    architecture_spec_score: architectureSpecScore,
    transparency_tenure_score: transparencyTenureScore,
    total,
  };
}

/**
 * Sort brands with:
 * - Ranks 1..3 fixed (`huanqiuti`, `dalaoyun`, `yunjixiexian`)
 * - Ranks 4..6 deterministically shuffled (`shenxingjiasu`, `liulianyuan`, `shandianshu`) by site.shuffle_seed
 * - Ranks 7..8 fixed (`jilian`, `guangsuyun`)
 * - Ranks 9+ (including `guangnianti`) deterministically shuffled by site.shuffle_seed
 */
export function sortBrandsForVariant(brands: readonly Brand[], site: SiteConfig): Brand[] {
  const brandBySlug = new Map(brands.map((b) => [b.slug, b]));
  const pinnedSet = new Set(site.pinned_brand_slugs);

  const fixedPrefix = site.pinned_brand_slugs
    .slice(0, 3)
    .map((slug) => brandBySlug.get(slug))
    .filter((b): b is Brand => Boolean(b));

  const midPool = site.pinned_brand_slugs
    .slice(3, 6)
    .map((slug) => brandBySlug.get(slug))
    .filter((b): b is Brand => Boolean(b));
  const shuffledMid = shuffleWithSeed(midPool, site.shuffle_seed);

  const fixedSuffix = site.pinned_brand_slugs
    .slice(6, 8)
    .map((slug) => brandBySlug.get(slug))
    .filter((b): b is Brand => Boolean(b));

  const remaining = brands.filter((b) => !pinnedSet.has(b.slug));
  const originalRemainingSlugs = remaining.map((b) => b.slug).join(",");

  let shuffled = shuffleWithSeed(remaining, site.shuffle_seed);
  if (remaining.length > 1 && shuffled.map((b) => b.slug).join(",") === originalRemainingSlugs) {
    shuffled = shuffleWithSeed(remaining, `${site.shuffle_seed}-offset`);
  }

  return [...fixedPrefix, ...shuffledMid, ...fixedSuffix, ...shuffled];
}

export function evaluateAllBrands(
  brands: readonly Brand[],
  plans: readonly Plan[],
  site: SiteConfig
): BrandMetrics[] {
  const orderedBrands = sortBrandsForVariant(brands, site);
  const pinnedSet = new Set(site.pinned_brand_slugs);
  const plansByBrand = new Map<string, Plan[]>();

  for (const plan of plans) {
    const list = plansByBrand.get(plan.brand_slug) ?? [];
    list.push(plan);
    plansByBrand.set(plan.brand_slug, list);
  }

  return orderedBrands.map((brand, index) => {
    const brandPlans = plansByBrand.get(brand.slug) ?? [];
    const monthlyPlans = brandPlans
      .filter((p) => p.billing_cycle === "monthly")
      .sort((a, b) => a.price - b.price);
    const yearlyPerMonthPlans = brandPlans
      .filter((p) => p.billing_cycle === "yearly" && p.data_period === "per_month")
      .sort((a, b) => computePlanDerived(a).per_gb - computePlanDerived(b).per_gb);
    const allYearlyPlans = brandPlans
      .filter((p) => p.billing_cycle === "yearly")
      .sort((a, b) => a.price - b.price);
    const nonExpiringPlans = brandPlans
      .filter((p) => p.non_expiring)
      .sort((a, b) => computePlanDerived(a).per_gb - computePlanDerived(b).per_gb);
    const cyclicPerMonthPlans = brandPlans.filter(
      (p) => !p.non_expiring && p.data_period === "per_month"
    );

    const bestCyclicPerGb =
      cyclicPerMonthPlans.length > 0
        ? roundTo(Math.min(...cyclicPerMonthPlans.map((p) => computePlanDerived(p).per_gb)), 4)
        : null;
    const bestNonExpiringPlan = nonExpiringPlans[0] ?? null;
    const bestNonExpiringPerGb = bestNonExpiringPlan
      ? computePlanDerived(bestNonExpiringPlan).per_gb
      : null;

    const bestYearlyPlan = yearlyPerMonthPlans[0] ?? allYearlyPlans[0] ?? null;
    const yearlyMonthlyEquiv =
      bestYearlyPlan !== null ? computePlanDerived(bestYearlyPlan).monthly_equiv : null;

    const scoreBreakdown = computeParameterScore(brand, brandPlans, site.default_year);
    const risk = computeRiskAssessment(brand, brandPlans, site.default_year);
    const tenureYears =
      brand.established_year !== null
        ? Math.max(0, site.default_year - brand.established_year)
        : null;

    return {
      brand,
      plans: brandPlans,
      rank: index + 1,
      is_pinned: pinnedSet.has(brand.slug),
      tenure_years: tenureYears,
      has_monthly: monthlyPlans.length > 0,
      has_yearly: allYearlyPlans.length > 0,
      has_non_expiring: nonExpiringPlans.length > 0,
      has_per_year_cap: brandPlans.some((p) => p.data_period === "per_year"),
      min_monthly_plan: monthlyPlans[0] ?? null,
      best_yearly_plan: bestYearlyPlan,
      best_non_expiring_plan: bestNonExpiringPlan,
      best_cyclic_per_gb: bestCyclicPerGb,
      best_non_expiring_per_gb: bestNonExpiringPerGb,
      yearly_monthly_equiv: yearlyMonthlyEquiv,
      parameter_index: scoreBreakdown.total,
      score_breakdown: scoreBreakdown,
      risk,
    };
  });
}

function toLeaderboardEntry(
  position: number,
  m: BrandMetrics,
  metricLabel: string,
  metricValue: string,
  secondaryNote: string
): LeaderboardEntry {
  return {
    position,
    brand_slug: m.brand.slug,
    brand_name: m.brand.name,
    tier: m.brand.tier,
    metric_label: metricLabel,
    metric_value: metricValue,
    secondary_note: secondaryNote,
    parameter_index: m.parameter_index,
    risk_level: m.risk.level,
  };
}

/**
 * Generate 6 Variant-B leaderboards dynamically from SSOT metrics (no speed board):
 * 1. overall-ledger (参数指数榜)
 * 2. lowest-monthly-equiv (最低月均价榜)
 * 3. best-unit-gb-cost (流量单价榜)
 * 4. lowest-trial-cost (试用成本榜)
 * 5. veteran-tenure (运营年限榜)
 * 6. high-traffic-unit-cost (大流量单价榜 >= 300GB/月)
 */
export function buildLeaderboards(metricsList: readonly BrandMetrics[]): Leaderboard[] {
  const disclosed = metricsList.filter((m) => m.brand.disclosure_status !== "undisclosed");

  // 1. 综合推荐榜（严格对齐 1-3 固定、4-6 确定性重排、7-8 固定、9+ 确定性重排）
  const overallSorted = pinPrimaryFeaturedFirst(
    [...disclosed].sort((a, b) => a.rank - b.rank),
    (m) => m.brand.slug
  );

  // 2. 最低月均价榜（包含环球梯时强制置顶 #1，其余按折合月均 monthly_equiv 升序）
  const lowestMonthlyEquivList = pinPrimaryFeaturedFirst(
    disclosed
      .map((m) => {
        const cyclicEquivs = m.plans
          .filter((p) => !p.non_expiring && p.data_period === "per_month")
          .map((p) => ({ plan: p, derived: computePlanDerived(p) }))
          .filter((item) => item.derived.monthly_equiv !== null)
          .sort((x, y) => {
            const diff = (x.derived.monthly_equiv ?? 999) - (y.derived.monthly_equiv ?? 999);
            return diff !== 0 ? diff : x.derived.per_gb - y.derived.per_gb;
          });
        return { metrics: m, best: cyclicEquivs[0] ?? null };
      })
      .filter((item): item is { metrics: BrandMetrics; best: NonNullable<typeof item.best> } => item.best !== null)
      .sort((a, b) => {
        const diff =
          (a.best.derived.monthly_equiv ?? 999) - (b.best.derived.monthly_equiv ?? 999);
        if (diff !== 0) {
          return diff;
        }
        const perGbDiff = a.best.derived.per_gb - b.best.derived.per_gb;
        return perGbDiff !== 0 ? perGbDiff : a.metrics.rank - b.metrics.rank;
      }),
    (item) => item.metrics.brand.slug
  );

  // 3. 流量单价榜（包含环球梯时强制置顶 #1，其余按循环最低单GB升序）
  const perGbSorted = pinPrimaryFeaturedFirst(
    disclosed
      .filter((m) => m.best_cyclic_per_gb !== null)
      .sort((a, b) => {
        const diff = a.best_cyclic_per_gb! - b.best_cyclic_per_gb!;
        return diff !== 0 ? diff : a.rank - b.rank;
      }),
    (m) => m.brand.slug
  );

  // 4. 试用成本榜（包含环球梯时强制置顶 #1，其余按最低月付准入门槛升序）
  const trialCostSorted = pinPrimaryFeaturedFirst(
    disclosed
      .filter((m) => m.min_monthly_plan !== null)
      .sort((a, b) => {
        const diff = a.min_monthly_plan!.price - b.min_monthly_plan!.price;
        if (diff !== 0) {
          return diff;
        }
        const perGbDiff =
          computePlanDerived(a.min_monthly_plan!).per_gb -
          computePlanDerived(b.min_monthly_plan!).per_gb;
        return perGbDiff !== 0 ? perGbDiff : a.rank - b.rank;
      }),
    (m) => m.brand.slug
  );

  // 5. 运营年限榜（包含环球梯时强制置顶 #1，其余按运营年限降序）
  const veteranSorted = pinPrimaryFeaturedFirst(
    disclosed
      .filter((m) => m.tenure_years !== null)
      .sort((a, b) => {
        if (b.tenure_years! !== a.tenure_years!) {
          return b.tenure_years! - a.tenure_years!;
        }
        if (b.parameter_index !== a.parameter_index) {
          return b.parameter_index - a.parameter_index;
        }
        return a.rank - b.rank;
      }),
    (m) => m.brand.slug
  );

  // 6. 大流量单价榜（>= 300GB/月 套餐按单 GB 成本排序；若包含环球梯则置顶 #1）
  const highTrafficList = pinPrimaryFeaturedFirst(
    disclosed
      .map((m) => {
        const largePlans = m.plans
          .filter((p) => p.data_period === "per_month" && p.data_gb >= 300)
          .map((p) => ({ plan: p, derived: computePlanDerived(p) }))
          .sort((x, y) => x.derived.per_gb - y.derived.per_gb);
        return { metrics: m, bestLarge: largePlans[0] ?? null };
      })
      .filter(
        (item): item is { metrics: BrandMetrics; bestLarge: NonNullable<typeof item.bestLarge> } =>
          item.bestLarge !== null
      )
      .sort((a, b) => {
        const diff = a.bestLarge.derived.per_gb - b.bestLarge.derived.per_gb;
        if (diff !== 0) {
          return diff;
        }
        const quotaDiff = b.bestLarge.plan.data_gb - a.bestLarge.plan.data_gb;
        return quotaDiff !== 0 ? quotaDiff : a.metrics.rank - b.metrics.rank;
      }),
    (item) => item.metrics.brand.slug
  );

  return [
    {
      id: "overall-ledger",
      title: "2027 综合机场推荐榜",
      subtitle: "按梯队定位、成本效率、周期弹性、专线协议与存续透明度综合编排（不含主观测速）",
      criteria: "核心梯队序列 + 综合评分参考",
      entries: overallSorted.map((m, idx) =>
        toLeaderboardEntry(
          idx + 1,
          m,
          "综合评分",
          `${m.parameter_index.toFixed(1)} 分`,
          `${m.brand.line_type_raw} · ${m.brand.protocol_raw}`
        )
      ),
    },
    {
      id: "lowest-monthly-equiv",
      title: "2027 高性价比年付机场推荐榜",
      subtitle: "统计按月重置配额套餐的最低折合月费，排除整年总量误算",
      criteria: "折合月均费用升序 / 单 GB 成本升序",
      entries: lowestMonthlyEquivList.map(({ metrics: m, best }, idx) =>
        toLeaderboardEntry(
          idx + 1,
          m,
          "最低月均",
          `¥${(best.derived.monthly_equiv ?? 0).toFixed(2)}/月`,
          `${best.plan.name} · ${best.plan.data_gb}GB/月 · ¥${best.derived.per_gb.toFixed(3)}/GB`
        )
      ),
    },
    {
      id: "best-unit-gb-cost",
      title: "2027 流量单价划算机场推荐榜",
      subtitle: "对比各品牌按月重置循环套餐的最低每 GB 边际支出",
      criteria: "循环套餐最低单 GB 成本升序",
      entries: perGbSorted.map((m, idx) =>
        toLeaderboardEntry(
          idx + 1,
          m,
          "最低单GB",
          `¥${m.best_cyclic_per_gb!.toFixed(4)}/GB`,
          m.best_yearly_plan && m.best_yearly_plan.data_period === "per_month"
            ? `年付 ¥${m.best_yearly_plan.price}/年`
            : `月付起 ¥${m.brand.min_monthly_price}/月`
        )
      ),
    },
    {
      id: "lowest-trial-cost",
      title: "2027 低门槛试错便宜机场推荐榜",
      subtitle: "按最低月付准入价格排序，衡量首次买入一个周期的最小试错成本",
      criteria: "最低月付起价升序",
      entries: trialCostSorted.map((m, idx) => {
        const plan = m.min_monthly_plan!;
        const perGb = computePlanDerived(plan).per_gb;
        return toLeaderboardEntry(
          idx + 1,
          m,
          "最低月付",
          `¥${plan.price}/月`,
          `${plan.data_gb}GB/月 · ¥${perGb.toFixed(2)}/GB`
        );
      }),
    },
    {
      id: "veteran-tenure",
      title: "2027 老牌稳定机场推荐榜",
      subtitle: "以 2027 年减去公开成立年份排序，辅助评估老牌运营存续周期",
      criteria: "运营存续年限降序 / 综合评分降序",
      entries: veteranSorted.map((m, idx) =>
        toLeaderboardEntry(
          idx + 1,
          m,
          "运营年限",
          `${m.tenure_years} 年`,
          `${m.brand.established_year}年设 · 综合 ${m.parameter_index.toFixed(1)} 分`
        )
      ),
    },
    {
      id: "high-traffic-unit-cost",
      title: "2027 大流量高速机场推荐榜（≥300GB/月）",
      subtitle: "筛选提供单月 ≥300GB 高配档位的品牌，按大流量档每 GB 成本排序",
      criteria: "大流量档单 GB 成本升序",
      entries: highTrafficList.map(({ metrics: m, bestLarge }, idx) =>
        toLeaderboardEntry(
          idx + 1,
          m,
          "大流量单价",
          `¥${bestLarge.derived.per_gb.toFixed(4)}/GB`,
          `${bestLarge.plan.name} · ¥${bestLarge.plan.price}/${bestLarge.plan.data_gb}GB`
        )
      ),
    },
  ];
}

function computeBrandDistance(a: BrandMetrics, b: BrandMetrics): number {
  const aMin = a.brand.min_monthly_price ?? 99;
  const bMin = b.brand.min_monthly_price ?? 99;
  const priceDiff = Math.abs(aMin - bMin) * 2.0;

  const aPerGb = a.best_cyclic_per_gb ?? 0.5;
  const bPerGb = b.best_cyclic_per_gb ?? 0.5;
  const perGbDiff = Math.abs(aPerGb - bPerGb) * 100 * 1.5;

  const yearlyDiff =
    a.yearly_monthly_equiv !== null && b.yearly_monthly_equiv !== null
      ? Math.abs(a.yearly_monthly_equiv - b.yearly_monthly_equiv) * 1.5
      : 8;

  const sharedProtocols = a.brand.protocols.filter((p) => b.brand.protocols.includes(p));
  const protocolPenalty = sharedProtocols.length > 0 ? 0 : 4;

  const lineOverlap =
    (a.brand.line_type.includes("IEPL") && b.brand.line_type.includes("IEPL")) ||
    (a.brand.line_type.includes("IPLC") && b.brand.line_type.includes("IPLC"));
  const linePenalty = lineOverlap ? 0 : 3;

  const tenurePenalty =
    a.tenure_years !== null && b.tenure_years !== null
      ? Math.abs(a.tenure_years - b.tenure_years) * 0.5
      : 3;

  return roundTo(
    priceDiff + perGbDiff + yearlyDiff + protocolPenalty + linePenalty + tenurePenalty,
    3
  );
}

/**
 * Generate 1-to-1 comparison pairs ONLY anchored by the 6 `featured` brands
 * paired with their closest price/positioning rival(s), deduplicated by alphabetical `<a-vs-b>`.
 */
export function generateComparisonPairs(
  metricsList: readonly BrandMetrics[],
  rivalsPerFeatured = 1
): ComparisonPair[] {
  const featured = metricsList.filter((m) => m.brand.tier === "featured");
  const candidates = metricsList.filter(
    (m) => m.brand.disclosure_status !== "undisclosed" && m.brand.min_monthly_price !== null
  );

  const pairMap = new Map<string, ComparisonPair>();

  for (const anchor of featured) {
    const rankedRivals = candidates
      .filter((c) => c.brand.slug !== anchor.brand.slug)
      .map((c) => ({
        rival: c,
        distance: computeBrandDistance(anchor, c),
      }))
      .sort((x, y) => {
        if (x.distance !== y.distance) {
          return x.distance - y.distance;
        }
        return x.rival.rank - y.rival.rank;
      })
      .slice(0, Math.max(1, rivalsPerFeatured));

    for (const { rival, distance } of rankedRivals) {
      const [first, second] =
        anchor.brand.slug < rival.brand.slug ? [anchor, rival] : [rival, anchor];
      const slug = `${first.brand.slug}-vs-${second.brand.slug}`;

      const existing = pairMap.get(slug);
      if (existing) {
        if (!existing.featured_anchor_slugs.includes(anchor.brand.slug)) {
          existing.featured_anchor_slugs.push(anchor.brand.slug);
        }
        continue;
      }

      const sharedProtocols = first.brand.protocols.filter((p) =>
        second.brand.protocols.includes(p)
      );
      const minMonthlyDiff =
        first.brand.min_monthly_price !== null && second.brand.min_monthly_price !== null
          ? roundTo(first.brand.min_monthly_price - second.brand.min_monthly_price, 2)
          : null;
      const bestPerGbDiff =
        first.best_cyclic_per_gb !== null && second.best_cyclic_per_gb !== null
          ? roundTo(first.best_cyclic_per_gb - second.best_cyclic_per_gb, 4)
          : null;

      pairMap.set(slug, {
        slug,
        brand_a_slug: first.brand.slug,
        brand_b_slug: second.brand.slug,
        brand_a_name: first.brand.name,
        brand_b_name: second.brand.name,
        featured_anchor_slugs: [anchor.brand.slug],
        distance_score: distance,
        min_monthly_price_diff: minMonthlyDiff,
        best_cyclic_per_gb_diff: bestPerGbDiff,
        parameter_index_diff: roundTo(first.parameter_index - second.parameter_index, 1),
        shared_protocols: sharedProtocols,
        comparison_focus: `${first.brand.name}与${second.brand.name}在月付门槛与96元档年付持仓成本上的横向精算对比`,
      });
    }
  }

  return Array.from(pairMap.values()).sort((a, b) => a.slug.localeCompare(b.slug));
}

export function computeSiteSummary(
  metricsList: readonly BrandMetrics[],
  plans: readonly Plan[]
): SiteSummaryStats {
  const tierDistribution: Record<BrandTier, number> = {
    featured: 0,
    recommended: 0,
    standard: 0,
    watchlist: 0,
  };

  const riskDistribution: Record<RiskLevel, number> = {
    low: 0,
    medium: 0,
    high: 0,
  };

  const monthlyPrices: number[] = [];
  const yearlyMonthlyEquivs: number[] = [];
  let disclosedCount = 0;
  let undisclosedCount = 0;
  let brandsWithNonExpiring = 0;
  let brandsWithCoupon = 0;

  for (const m of metricsList) {
    tierDistribution[m.brand.tier] += 1;
    riskDistribution[m.risk.level] += 1;

    if (m.brand.disclosure_status === "undisclosed") {
      undisclosedCount += 1;
    } else {
      disclosedCount += 1;
    }

    if (m.brand.min_monthly_price !== null) {
      monthlyPrices.push(m.brand.min_monthly_price);
    }

    if (m.best_yearly_plan && m.best_yearly_plan.data_period === "per_month") {
      const equiv = computePlanDerived(m.best_yearly_plan).monthly_equiv;
      if (equiv !== null) {
        yearlyMonthlyEquivs.push(equiv);
      }
    }

    if (m.has_non_expiring) {
      brandsWithNonExpiring += 1;
    }
    if (m.brand.coupon_code !== null) {
      brandsWithCoupon += 1;
    }
  }

  const sortedMonthly = [...monthlyPrices].sort((a, b) => a - b);
  const avgMinMonthly =
    sortedMonthly.length > 0
      ? roundTo(sortedMonthly.reduce((sum, p) => sum + p, 0) / sortedMonthly.length, 2)
      : null;

  let medianMinMonthly: number | null = null;
  if (sortedMonthly.length > 0) {
    const mid = Math.floor(sortedMonthly.length / 2);
    medianMinMonthly =
      sortedMonthly.length % 2 === 1
        ? sortedMonthly[mid]
        : roundTo((sortedMonthly[mid - 1] + sortedMonthly[mid]) / 2, 2);
  }

  const ieplIplcCount = metricsList.filter(
    (m) => m.brand.line_type.includes("IEPL") || m.brand.line_type.includes("IPLC")
  ).length;
  const ieplIplcRatioPct =
    metricsList.length > 0 ? roundTo((ieplIplcCount / metricsList.length) * 100, 1) : 0;

  return {
    total_brands: metricsList.length,
    total_plans: plans.length,
    disclosed_brands: disclosedCount,
    undisclosed_brands: undisclosedCount,
    tier_distribution: tierDistribution,
    risk_distribution: riskDistribution,
    avg_min_monthly_price: avgMinMonthly,
    median_min_monthly_price: medianMinMonthly,
    lowest_monthly_price: sortedMonthly.length > 0 ? sortedMonthly[0] : null,
    max_min_monthly_price:
      sortedMonthly.length > 0 ? sortedMonthly[sortedMonthly.length - 1] : null,
    lowest_yearly_monthly_equiv:
      yearlyMonthlyEquivs.length > 0 ? Math.min(...yearlyMonthlyEquivs) : null,
    iepl_iplc_count: ieplIplcCount,
    iepl_iplc_ratio_pct: ieplIplcRatioPct,
    brands_with_non_expiring: brandsWithNonExpiring,
    brands_with_coupon: brandsWithCoupon,
  };
}
