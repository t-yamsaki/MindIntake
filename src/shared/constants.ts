import type { CategoryScores, SiteType } from "./types";

export const EMPTY_CATEGORY_SCORES: CategoryScores = {
  outrage: 0,
  comparison: 0,
  anxiety: 0,
  learning: 0,
  creativity: 0,
  serendipity: 0
};

export const SITE_WEIGHTS: Record<SiteType, number> = {
  x: 1.2,
  youtube: 1.1,
  news: 1.0,
  ai: 0.9,
  other: 0.8
};
