export type SiteVariantId = "variant-b";

export type SitePersona = "cost-ledger";

export type BrandTier = "featured" | "recommended" | "standard" | "watchlist";

export type DisclosureStatus = "complete" | "partial" | "undisclosed";

export type BillingCycle = "monthly" | "yearly" | "one_time";

export type DataPeriod = "per_month" | "per_year" | "one_time";

export type RiskLevel = "low" | "medium" | "high";

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export interface TocItem {
  id: string;
  text: string;
  depth?: number;
}

export type SpeedTestStatus = "not_tested";

export interface KeywordTaxonomy {
  tier1_core_airport: string[];
  tier2_ladder: string[];
  tier3_clients: string[];
  tier4_pricing_plans: string[];
  tier5_lines_ai_streaming: string[];
}

export interface SiteConfig {
  variant_id: SiteVariantId;
  persona: SitePersona;
  persona_name: string;
  persona_summary: string;
  shuffle_seed: string;
  theme_preset: string;
  site_name: string;
  domain: string;
  default_year: 2027;
  data_updated_at: string;
  pinned_brand_slugs: string[];
  methodology_notes: string[];
  keywords: KeywordTaxonomy;
}

export interface Brand {
  slug: string;
  name: string;
  tier: BrandTier;
  fixed_rank: number | null;
  affiliate_url: string;
  coupon_code: string | null;
  established_year: number | null;
  min_monthly_price: number | null;
  line_type: string;
  line_type_raw: string;
  protocols: string[];
  protocol_raw: string;
  disclosure_status: DisclosureStatus;
  raw_plan_summary: string;
  holding_positioning: string;
  speed_test_status: SpeedTestStatus;
  node_count: null;
  device_limit: null;
}

export interface Plan {
  id: string;
  brand_slug: string;
  name: string;
  billing_cycle: BillingCycle;
  price: number;
  currency: "CNY";
  data_gb: number;
  data_period: DataPeriod;
  non_expiring: boolean;
  monthly_equiv: number | null;
  per_gb: number;
  note: string | null;
}

export interface ClientApp {
  slug: string;
  name: string;
  platforms: string[];
  supported_protocols: string[];
  recommended_year: 2027;
  role_in_ledger: string;
  license: string;
  notes: string;
}

export type ArticleChannel = "guides" | "clients" | "issues";

export interface ArticleSection {
  heading: string;
  paragraphs: string[];
}

export interface ArticleFaq {
  q: string;
  a: string;
}

export interface ArticleLayerCheck {
  layer: string;
  check: string;
}

export interface Post {
  slug: string;
  title: string;
  year: 2027;
  published_at: string;
  updated_at: string;
  channel?: ArticleChannel;
  category: string;
  target_keywords: string[];
  summary: string;
  conclusion?: string;
  sections?: ArticleSection[];
  steps?: string[];
  layers?: ArticleLayerCheck[];
  pitfalls?: string[];
  faqs?: ArticleFaq[];
  related_topic_slugs?: string[];
  related_brand_slugs: string[];
  outline: string[];
}

export interface Tutorial {
  slug: string;
  title: string;
  year: 2027;
  updated_at: string;
  channel?: ArticleChannel;
  client_slug: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  estimated_minutes: number;
  target_keywords: string[];
  summary: string;
  conclusion?: string;
  sections?: ArticleSection[];
  steps: string[];
  layers?: ArticleLayerCheck[];
  pitfalls?: string[];
  faqs?: ArticleFaq[];
  related_topic_slugs?: string[];
  related_brand_slugs?: string[];
}

export interface ParameterScoreBreakdown {
  cost_efficiency_score: number;
  holding_flexibility_score: number;
  architecture_spec_score: number;
  transparency_tenure_score: number;
  total: number;
}

export interface RiskAssessment {
  score: number;
  level: RiskLevel;
  reasons: string[];
}

export interface BrandMetrics {
  brand: Brand;
  plans: Plan[];
  rank: number;
  is_pinned: boolean;
  tenure_years: number | null;
  has_monthly: boolean;
  has_yearly: boolean;
  has_non_expiring: boolean;
  has_per_year_cap: boolean;
  min_monthly_plan: Plan | null;
  best_yearly_plan: Plan | null;
  best_non_expiring_plan: Plan | null;
  best_cyclic_per_gb: number | null;
  best_non_expiring_per_gb: number | null;
  yearly_monthly_equiv: number | null;
  parameter_index: number;
  score_breakdown: ParameterScoreBreakdown;
  risk: RiskAssessment;
}

export type LeaderboardId =
  | "overall-ledger"
  | "lowest-monthly-equiv"
  | "best-unit-gb-cost"
  | "lowest-trial-cost"
  | "veteran-tenure"
  | "high-traffic-unit-cost";

export interface LeaderboardEntry {
  position: number;
  brand_slug: string;
  brand_name: string;
  tier: BrandTier;
  metric_label: string;
  metric_value: string;
  secondary_note: string;
  parameter_index: number;
  risk_level: RiskLevel;
}

export interface Leaderboard {
  id: LeaderboardId;
  title: string;
  subtitle: string;
  criteria: string;
  entries: LeaderboardEntry[];
}

export interface ComparisonPair {
  slug: string;
  brand_a_slug: string;
  brand_b_slug: string;
  brand_a_name: string;
  brand_b_name: string;
  featured_anchor_slugs: string[];
  distance_score: number;
  min_monthly_price_diff: number | null;
  best_cyclic_per_gb_diff: number | null;
  parameter_index_diff: number;
  shared_protocols: string[];
  comparison_focus: string;
}

export interface SiteSummaryStats {
  total_brands: number;
  total_plans: number;
  disclosed_brands: number;
  undisclosed_brands: number;
  tier_distribution: Record<BrandTier, number>;
  risk_distribution: Record<RiskLevel, number>;
  avg_min_monthly_price: number | null;
  median_min_monthly_price: number | null;
  lowest_monthly_price: number | null;
  max_min_monthly_price: number | null;
  lowest_yearly_monthly_equiv: number | null;
  iepl_iplc_count: number;
  iepl_iplc_ratio_pct: number;
  brands_with_non_expiring: number;
  brands_with_coupon: number;
}
