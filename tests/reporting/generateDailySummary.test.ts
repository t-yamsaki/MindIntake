import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BrowsingSession, ClassificationFeedback, ClassificationResult, DailySummary } from "../../src/shared/types";
import { EMPTY_CATEGORY_SCORES } from "../../src/shared/constants";
import { getLocalDayRange } from "../../src/core/time/localDate";

const store = vi.hoisted(() => ({
  sessions: [] as BrowsingSession[],
  classifications: [] as ClassificationResult[],
  feedback: [] as ClassificationFeedback[],
  summaries: new Map<string, DailySummary>()
}));

vi.mock("../../src/core/storage/repositories", () => ({
  getBrowsingSessionsByStartedAtRange: vi.fn(async (start: string, end: string) =>
    store.sessions.filter(item => item.startedAt >= start && item.startedAt < end)),
  getClassificationsByCreatedAtRange: vi.fn(async (start: string, end: string) =>
    store.classifications.filter(item => item.createdAt >= start && item.createdAt < end)),
  getClassificationFeedbackBySessionIds: vi.fn(async (ids: string[]) =>
    store.feedback.filter(item => ids.includes(item.sessionId))),
  getDailySummary: vi.fn(async (key: string) => store.summaries.get(key)),
  saveDailySummary: vi.fn(async (summary: DailySummary) => { store.summaries.set(summary.date, summary); })
}));

import { getOrGenerateDailySummary, toLocalDateKey } from "../../src/core/reporting/generateDailySummary";

const date = new Date(2026, 10, 15, 12);
const addSession = (id: string, seconds: number, startedAt = date.toISOString()) => {
  store.sessions.push({
    id, url: `mind-intake://youtube/${id}`, domain: "www.youtube.com", siteType: "youtube", pageTitle: "",
    startedAt, endedAt: new Date(Date.parse(startedAt) + seconds * 1000).toISOString(),
    activeSeconds: seconds, idleSeconds: 0, createdAt: startedAt, updatedAt: startedAt
  });
};

beforeEach(() => {
  store.sessions = [];
  store.classifications = [];
  store.feedback = [];
  store.summaries.clear();
});

describe("daily summary freshness", () => {
  it("refreshes an empty saved report after completed sessions arrive", async () => {
    expect((await getOrGenerateDailySummary(date))?.totalActiveSeconds).toBe(0);
    addSession("first", 60);
    const summary = await getOrGenerateDailySummary(date);
    expect(summary?.totalActiveSeconds).toBe(60);
    expect(summary?.siteBreakdown.youtube).toBe(1);
    expect(store.summaries.get(toLocalDateKey(date))).toEqual(summary);
  });

  it("refreshes nonempty historical reports, classifications and feedback within the requested local day", async () => {
    const { startIso, endIso } = getLocalDayRange(date);
    addSession("first", 60, startIso);
    const first = await getOrGenerateDailySummary(date);
    expect(first?.totalActiveSeconds).toBe(60);
    addSession("second", 120);
    addSession("previous-day", 999, new Date(Date.parse(startIso) - 1000).toISOString());
    addSession("next-day", 999, endIso);
    store.classifications.push({
      id: "classification", sessionId: "second", categories: ["learning"],
      scores: { ...EMPTY_CATEGORY_SCORES, learning: 80 }, confidence: 0.9,
      reasonCodes: [], classifierVersion: "test", createdAt: date.toISOString()
    });
    const classified = await getOrGenerateDailySummary(date);
    expect(classified?.date).toBe(toLocalDateKey(date));
    expect(classified?.totalActiveSeconds).toBe(180);
    expect(classified?.siteBreakdown.youtube).toBe(3);
    expect(classified?.categoryScores.learning).toBe(80);
    expect(classified!.totalMindCalorie).toBeGreaterThan(first!.totalMindCalorie);
    store.feedback.push({
      id: "correction", sessionId: "second", originalCategories: ["learning"],
      correctedCategories: ["anxiety"], createdAt: date.toISOString()
    });
    const corrected = await getOrGenerateDailySummary(date);
    expect(corrected?.totalActiveSeconds).toBe(180);
    expect(corrected?.topNegativeDrivers).toContain("anxiety");
    expect(corrected?.categoryScores).not.toEqual(classified?.categoryScores);
  });
});
