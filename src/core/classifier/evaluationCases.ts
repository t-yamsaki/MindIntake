import type { IntakeCategory, SiteType } from "../../shared/types";

export type ClassificationEvaluationCase = {
  id: string;
  siteType: SiteType;
  title: string;
  textSnippet: string;
  expectedCategories: IntakeCategory[];
};

export const REPRESENTATIVE_CLASSIFICATION_CASES: ClassificationEvaluationCase[] = [
  {
    id: "x-outrage-ja",
    siteType: "x",
    title: "投稿が炎上",
    textSnippet: "批判殺到で怒りの返信が続いている",
    expectedCategories: ["outrage"]
  },
  {
    id: "x-comparison-ja",
    siteType: "x",
    title: "フォロワー数ランキング",
    textSnippet: "成功者の年収を他人より細かく比較する",
    expectedCategories: ["comparison"]
  },
  {
    id: "x-neutral",
    siteType: "x",
    title: "昼休みのメモ",
    textSnippet: "今日は公園を歩いた",
    expectedCategories: ["neutral"]
  },
  {
    id: "youtube-learning-ja",
    siteType: "youtube",
    title: "TypeScript入門チュートリアル",
    textSnippet: "実装手順を初心者向けに解説します",
    expectedCategories: ["learning"]
  },
  {
    id: "youtube-learning-en",
    siteType: "youtube",
    title: "React tutorial",
    textSnippet: "Learn implementation patterns step by step",
    expectedCategories: ["learning"]
  },
  {
    id: "youtube-neutral-entertainment",
    siteType: "youtube",
    title: "Weekend travel vlog",
    textSnippet: "A quiet walk through the city",
    expectedCategories: ["neutral"]
  },
  {
    id: "news-anxiety-ja",
    siteType: "news",
    title: "市場危機のリスク",
    textSnippet: "将来が不安になる危機の見通しを報道",
    expectedCategories: ["anxiety"]
  },
  {
    id: "news-outrage",
    siteType: "news",
    title: "Public backlash grows",
    textSnippet: "The conflict prompted angry criticism",
    expectedCategories: ["outrage"]
  },
  {
    id: "news-neutral",
    siteType: "news",
    title: "Local library opens",
    textSnippet: "The new building opened on Monday",
    expectedCategories: ["neutral"]
  },
  {
    id: "ai-learning-ja",
    siteType: "ai",
    title: "Gemini調査",
    textSnippet: "この技術を調査して要約し、仕組みを解説してください",
    expectedCategories: ["learning"]
  },
  {
    id: "ai-creativity-ja",
    siteType: "ai",
    title: "ChatGPT創作",
    textSnippet: "短編のアイデアをブレストして下書きを書き直す",
    expectedCategories: ["creativity"]
  },
  {
    id: "ai-learning-en",
    siteType: "ai",
    title: "Research session",
    textSnippet: "Research this topic, summarize it, and explain the tradeoffs",
    expectedCategories: ["learning"]
  },
  {
    id: "ai-creativity-en",
    siteType: "ai",
    title: "Writing session",
    textSnippet: "Brainstorm a story idea and rewrite the draft",
    expectedCategories: ["creativity"]
  },
  {
    id: "ai-anxiety",
    siteType: "ai",
    title: "Deadline planning",
    textSnippet: "I am worried about the deadline and project risk",
    expectedCategories: ["anxiety"]
  },
  {
    id: "ai-neutral",
    siteType: "ai",
    title: "Chat",
    textSnippet: "Please format this date as YYYY-MM-DD",
    expectedCategories: ["neutral"]
  },
  {
    id: "serendipity-ja",
    siteType: "news",
    title: "偶然の発見",
    textSnippet: "意外な視点から新しい発見につながった",
    expectedCategories: ["serendipity"]
  }
];
