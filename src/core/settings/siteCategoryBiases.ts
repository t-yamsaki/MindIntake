import type { CategoryScores, SiteCategoryBias, SiteType, UserSettings } from "../../shared/types";

export const SITE_BIAS_SITE_TYPES: Exclude<SiteType, "other">[] = ["x", "youtube", "ai", "news"];
export const SITE_BIAS_DELTAS = [-10, 0, 10] as const;

export const createSiteCategoryBiasId = (
  siteType: Exclude<SiteType, "other">,
  category: keyof CategoryScores
): string => `${siteType}-${category}`;

export const upsertSiteCategoryBias = (
  settings: UserSettings,
  siteType: Exclude<SiteType, "other">,
  category: keyof CategoryScores,
  scoreDelta: number,
  updatedAt: string
): UserSettings => {
  const bias: SiteCategoryBias = {
    id: createSiteCategoryBiasId(siteType, category),
    siteType,
    category,
    scoreDelta,
    enabled: scoreDelta !== 0,
    updatedAt
  };
  const remainingBiases = (settings.siteCategoryBiases ?? []).filter(
    (entry) => !(entry.siteType === siteType && entry.category === category)
  );

  return {
    ...settings,
    siteCategoryBiases: bias.enabled ? [...remainingBiases, bias] : remainingBiases,
    updatedAt
  };
};
