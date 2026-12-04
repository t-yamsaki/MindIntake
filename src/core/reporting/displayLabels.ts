import type { CategoryScores, IntakeCategory, SiteType } from "../../shared/types";

export const CATEGORY_LABELS: Record<IntakeCategory, string> = {
  outrage: "炎上",
  comparison: "比較",
  anxiety: "不安",
  learning: "学習",
  creativity: "創造性",
  serendipity: "偶然性",
  neutral: "中立"
};

export const NEGATIVE_CATEGORY_KEYS: (keyof Pick<
  CategoryScores,
  "outrage" | "comparison" | "anxiety"
>)[] = ["outrage", "comparison", "anxiety"];

export const POSITIVE_CATEGORY_KEYS: (keyof Pick<
  CategoryScores,
  "learning" | "creativity" | "serendipity"
>)[] = ["learning", "creativity", "serendipity"];

export const SITE_ORDER: Exclude<SiteType, "other">[] = ["x", "youtube", "ai", "news"];

export const SITE_LABELS: Record<Exclude<SiteType, "other">, string> = {
  x: "X / Twitter",
  youtube: "YouTube",
  ai: "AI tools",
  news: "News"
};

export const labelCategory = (category: string): string =>
  CATEGORY_LABELS[category as IntakeCategory] ?? category;
