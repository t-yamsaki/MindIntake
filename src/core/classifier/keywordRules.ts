import type { CategoryScores, SiteType } from "../../shared/types";

export type KeywordRule = {
  keyword: string;
  weight: number;
  reasonCode: string;
  siteWeights?: Partial<Record<SiteType, number>>;
};

export const keywordRules: Record<keyof CategoryScores, KeywordRule[]> = {
  outrage: [
    {
      keyword: "炎上",
      weight: 22,
      reasonCode: "outrage_fire_ja",
      siteWeights: { x: 1.35, news: 1.1 }
    },
    { keyword: "怒り", weight: 14, reasonCode: "outrage_anger_ja", siteWeights: { x: 1.2 } },
    { keyword: "批判殺到", weight: 18, reasonCode: "outrage_criticism_ja", siteWeights: { x: 1.3 } },
    { keyword: "対立", weight: 10, reasonCode: "outrage_conflict_ja", siteWeights: { news: 1.1 } },
    {
      keyword: "outrage",
      weight: 18,
      reasonCode: "outrage_fire",
      siteWeights: { x: 1.3 }
    },
    { keyword: "angry", weight: 13, reasonCode: "outrage_anger", siteWeights: { x: 1.2 } },
    {
      keyword: "backlash",
      weight: 16,
      reasonCode: "outrage_backlash",
      siteWeights: { x: 1.3, news: 1.1 }
    }
  ],
  comparison: [
    { keyword: "比較", weight: 10, reasonCode: "comparison_compare_ja" },
    { keyword: "ランキング", weight: 10, reasonCode: "comparison_ranking_ja", siteWeights: { x: 1.15 } },
    { keyword: "他人より", weight: 14, reasonCode: "comparison_others_ja", siteWeights: { x: 1.2 } },
    { keyword: "年収", weight: 14, reasonCode: "comparison_income_ja", siteWeights: { x: 1.2 } },
    { keyword: "成功者", weight: 12, reasonCode: "comparison_success_ja", siteWeights: { x: 1.15 } },
    { keyword: "フォロワー数", weight: 14, reasonCode: "comparison_followers_ja", siteWeights: { x: 1.3 } },
    { keyword: "compare", weight: 9, reasonCode: "comparison_compare" },
    { keyword: "benchmark", weight: 9, reasonCode: "comparison_benchmark" },
    { keyword: "ranking", weight: 9, reasonCode: "comparison_ranking", siteWeights: { x: 1.15 } },
    { keyword: "followers", weight: 12, reasonCode: "comparison_followers", siteWeights: { x: 1.25 } }
  ],
  anxiety: [
    { keyword: "不安", weight: 15, reasonCode: "anxiety_worry_ja" },
    { keyword: "リスク", weight: 11, reasonCode: "anxiety_risk_ja", siteWeights: { news: 1.2 } },
    { keyword: "締切", weight: 9, reasonCode: "anxiety_deadline_ja", siteWeights: { ai: 1.1 } },
    { keyword: "エラー", weight: 8, reasonCode: "anxiety_error_ja", siteWeights: { ai: 0.85 } },
    { keyword: "危機", weight: 14, reasonCode: "anxiety_crisis_ja", siteWeights: { news: 1.3 } },
    { keyword: "将来が不安", weight: 18, reasonCode: "anxiety_future_ja" },
    { keyword: "worried", weight: 11, reasonCode: "anxiety_worried" },
    { keyword: "risk", weight: 9, reasonCode: "anxiety_risk", siteWeights: { news: 1.25 } },
    { keyword: "deadline", weight: 9, reasonCode: "anxiety_deadline" },
    { keyword: "error", weight: 7, reasonCode: "anxiety_error", siteWeights: { ai: 0.8 } },
    { keyword: "crisis", weight: 14, reasonCode: "anxiety_crisis", siteWeights: { news: 1.3 } }
  ],
  learning: [
    { keyword: "解説", weight: 13, reasonCode: "learning_explain_ja", siteWeights: { youtube: 1.2 } },
    { keyword: "要約", weight: 11, reasonCode: "learning_summary_ja", siteWeights: { ai: 1.2 } },
    { keyword: "学習", weight: 13, reasonCode: "learning_study_ja", siteWeights: { youtube: 1.2 } },
    { keyword: "調査", weight: 12, reasonCode: "learning_research_ja", siteWeights: { ai: 1.25 } },
    { keyword: "入門", weight: 14, reasonCode: "learning_intro_ja", siteWeights: { youtube: 1.25 } },
    {
      keyword: "チュートリアル",
      weight: 16,
      reasonCode: "learning_tutorial_ja",
      siteWeights: { youtube: 1.3 }
    },
    { keyword: "実装", weight: 10, reasonCode: "learning_implementation_ja", siteWeights: { ai: 1.1 } },
    { keyword: "explain", weight: 12, reasonCode: "learning_explain", siteWeights: { ai: 1.15 } },
    { keyword: "learn", weight: 12, reasonCode: "learning_learn", siteWeights: { youtube: 1.2 } },
    {
      keyword: "tutorial",
      weight: 15,
      reasonCode: "learning_tutorial",
      siteWeights: { youtube: 1.3 }
    },
    { keyword: "summarize", weight: 11, reasonCode: "learning_summarize", siteWeights: { ai: 1.2 } },
    { keyword: "research", weight: 11, reasonCode: "learning_research", siteWeights: { ai: 1.25 } },
    { keyword: "how to", weight: 11, reasonCode: "learning_how_to", siteWeights: { youtube: 1.2 } }
  ],
  creativity: [
    { keyword: "下書き", weight: 11, reasonCode: "creativity_draft_ja", siteWeights: { ai: 1.2 } },
    { keyword: "ブレスト", weight: 16, reasonCode: "creativity_brainstorm_ja", siteWeights: { ai: 1.3 } },
    { keyword: "書き直し", weight: 12, reasonCode: "creativity_rewrite_ja", siteWeights: { ai: 1.2 } },
    { keyword: "アイデア", weight: 12, reasonCode: "creativity_idea_ja", siteWeights: { ai: 1.2 } },
    { keyword: "プロトタイプ", weight: 14, reasonCode: "creativity_prototype_ja", siteWeights: { ai: 1.25 } },
    { keyword: "創作", weight: 14, reasonCode: "creativity_making_ja", siteWeights: { ai: 1.25 } },
    { keyword: "draft", weight: 11, reasonCode: "creativity_draft", siteWeights: { ai: 1.2 } },
    {
      keyword: "brainstorm",
      weight: 16,
      reasonCode: "creativity_brainstorm",
      siteWeights: { ai: 1.3 }
    },
    { keyword: "rewrite", weight: 12, reasonCode: "creativity_rewrite", siteWeights: { ai: 1.2 } },
    {
      keyword: "prototype",
      weight: 14,
      reasonCode: "creativity_prototype",
      siteWeights: { ai: 1.25 }
    },
    { keyword: "story idea", weight: 13, reasonCode: "creativity_story_idea", siteWeights: { ai: 1.25 } },
    { keyword: "design concept", weight: 12, reasonCode: "creativity_design", siteWeights: { ai: 1.15 } }
  ],
  serendipity: [
    { keyword: "偶然", weight: 10, reasonCode: "serendipity_chance_ja" },
    { keyword: "意外な視点", weight: 14, reasonCode: "serendipity_unusual_ja" },
    { keyword: "発見", weight: 9, reasonCode: "serendipity_discovery_ja" },
    { keyword: "unexpected perspective", weight: 13, reasonCode: "serendipity_unexpected" },
    { keyword: "new discovery", weight: 10, reasonCode: "serendipity_discovery" }
  ]
};
