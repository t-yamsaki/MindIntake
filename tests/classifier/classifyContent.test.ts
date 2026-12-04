import { describe, expect, it } from "vitest";
import { classifyContent } from "../../src/core/classifier/classifyContent";
import type { CategoryScores, SiteType } from "../../src/shared/types";

type RepresentativeCase = {
  name: string;
  siteType: SiteType;
  title: string;
  textSnippet: string;
  expectedCategory: keyof CategoryScores;
  expectedReasonCode: string;
};

describe("classifyContent", () => {
  it("raises learning scores for learning keywords", () => {
    const result = classifyContent({
      title: "TypeScript入門",
      textSnippet: "実装チュートリアルと解説"
    });

    expect(result.categories).toContain("learning");
    expect(result.scores.learning).toBeGreaterThan(0);
  });

  it("classifies AI learning and creativity prompts", () => {
    const result = classifyContent({
      title: "ChatGPT",
      textSnippet: "この仕様を要約して、実装アイデアの草案を作ってください",
      siteType: "ai"
    });

    expect(result.categories).toContain("learning");
    expect(result.categories).toContain("creativity");
    expect(result.reasonCodes).toContain("site_ai_learning_weighted");
    expect(result.reasonCodes).toContain("site_ai_creativity_weighted");
  });

  it("classifies AI anxiety and comparison prompts", () => {
    const result = classifyContent({
      title: "Gemini",
      textSnippet: "他の人と比較して不安です。リスクとエラーの原因を調査して",
      siteType: "ai"
    });

    expect(result.categories).toContain("comparison");
    expect(result.categories).toContain("anxiety");
    expect(result.reasonCodes).toContain("site_ai_comparison_weighted");
    expect(result.reasonCodes).toContain("site_ai_anxiety_weighted");
  });

  it("applies site-specific weighting for X outrage content", () => {
    const neutralContext = classifyContent({
      title: "投稿",
      textSnippet: "炎上と批判"
    });
    const xContext = classifyContent({
      title: "投稿",
      textSnippet: "炎上と批判",
      siteType: "x"
    });

    expect(xContext.scores.outrage).toBeGreaterThan(neutralContext.scores.outrage);
    expect(xContext.reasonCodes).toContain("site_x_outrage_weighted");
  });

  it.each<RepresentativeCase>([
    {
      name: "X炎上",
      siteType: "x",
      title: "X post backlash",
      textSnippet: "This thread is full of outrage, angry replies, and backlash.",
      expectedCategory: "outrage",
      expectedReasonCode: "site_x_outrage_weighted"
    },
    {
      name: "YouTube学習",
      siteType: "youtube",
      title: "TypeScript tutorial",
      textSnippet: "A practical tutorial to learn implementation patterns step by step.",
      expectedCategory: "learning",
      expectedReasonCode: "site_youtube_learning_weighted"
    },
    {
      name: "ニュース不安",
      siteType: "news",
      title: "Market crisis and risk",
      textSnippet: "The article explains a crisis, risk, and future uncertainty.",
      expectedCategory: "anxiety",
      expectedReasonCode: "site_news_anxiety_weighted"
    },
    {
      name: "ChatGPT創作",
      siteType: "ai",
      title: "ChatGPT draft session",
      textSnippet: "Brainstorm a product idea and rewrite the draft into a prototype plan.",
      expectedCategory: "creativity",
      expectedReasonCode: "site_ai_creativity_weighted"
    },
    {
      name: "Gemini調査",
      siteType: "ai",
      title: "Gemini research session",
      textSnippet: "Research the topic, summarize the findings, and explain the tradeoffs.",
      expectedCategory: "learning",
      expectedReasonCode: "site_ai_learning_weighted"
    }
  ])("classifies representative case: $name", (testCase) => {
    const result = classifyContent({
      title: testCase.title,
      textSnippet: testCase.textSnippet,
      siteType: testCase.siteType
    });

    expect(result.categories).toContain(testCase.expectedCategory);
    expect(result.scores[testCase.expectedCategory]).toBeGreaterThan(0);
    expect(result.reasonCodes).toContain(testCase.expectedReasonCode);
  });

  it("returns neutral when no keyword matches", () => {
    const result = classifyContent({
      title: "今日のメモ",
      textSnippet: "静かな一日"
    });

    expect(result.categories).toEqual(["neutral"]);
  });

  it("applies custom user keywords to future classifications", () => {
    const result = classifyContent(
      {
        title: "Personal project",
        textSnippet: "This page mentions focus ritual without built-in keywords",
        siteType: "ai"
      },
      {
        customRules: [
          {
            id: "learning-ai-focus-1",
            category: "learning",
            keyword: "focus ritual",
            matchType: "contains",
            siteType: "ai",
            enabled: true,
            source: "manual",
            createdAt: "2026-05-30T00:00:00.000Z",
            updatedAt: "2026-05-30T00:00:00.000Z"
          }
        ]
      }
    );

    expect(result.categories).toContain("learning");
    expect(result.scores.learning).toBeGreaterThan(0);
    expect(result.reasonCodes).toContain("user_keyword_learning");
    expect(result.reasonCodes).toContain("site_ai_learning_weighted");
  });

  it("uses feedback suggestion reason codes for feedback-derived rules", () => {
    const result = classifyContent(
      {
        title: "Drafting",
        textSnippet: "This mentions story seed",
        siteType: "ai"
      },
      {
        customRules: [
          {
            id: "creativity-rule",
            category: "creativity",
            keyword: "story seed",
            matchType: "contains",
            enabled: true,
            source: "feedback_suggestion",
            createdAt: "2026-05-30T00:00:00.000Z",
            updatedAt: "2026-05-30T00:00:00.000Z"
          }
        ]
      }
    );

    expect(result.categories).toContain("creativity");
    expect(result.reasonCodes).toContain("user_feedback_rule_creativity");
  });

  it("applies user site category bias to category scores", () => {
    const result = classifyContent(
      {
        title: "News",
        textSnippet: "A plain update without known keywords",
        siteType: "news"
      },
      {
        siteCategoryBiases: [
          {
            id: "news-anxiety",
            siteType: "news",
            category: "anxiety",
            scoreDelta: 10,
            enabled: true,
            updatedAt: "2026-05-30T00:00:00.000Z"
          }
        ]
      }
    );

    expect(result.categories).toContain("anxiety");
    expect(result.scores.anxiety).toBe(10);
    expect(result.reasonCodes).toContain("user_site_bias_news_anxiety");
  });
});
