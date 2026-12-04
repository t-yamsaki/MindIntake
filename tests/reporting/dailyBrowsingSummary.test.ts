import { describe, expect, it } from "vitest";
import { formatDuration, summarizeBrowsingSessions } from "../../src/core/reporting/dailyBrowsingSummary";
import type { BrowsingSession } from "../../src/shared/types";

const makeSession = (overrides: Partial<BrowsingSession>): BrowsingSession => ({
  id: "session-1",
  url: "https://x.com/home",
  domain: "x.com",
  siteType: "x",
  pageTitle: "X",
  startedAt: "2026-05-26T00:00:00.000Z",
  endedAt: "2026-05-26T00:01:00.000Z",
  activeSeconds: 60,
  idleSeconds: 0,
  createdAt: "2026-05-26T00:00:00.000Z",
  updatedAt: "2026-05-26T00:01:00.000Z",
  ...overrides
});

describe("dailyBrowsingSummary", () => {
  it("summarizes total active seconds and site breakdown", () => {
    const summary = summarizeBrowsingSessions([
      makeSession({ id: "x-1", activeSeconds: 120, siteType: "x" }),
      makeSession({
        id: "youtube-1",
        activeSeconds: 180,
        siteType: "youtube",
        url: "https://www.youtube.com/watch?v=abc",
        domain: "www.youtube.com"
      })
    ]);

    expect(summary.totalActiveSeconds).toBe(300);
    expect(summary.sessionCount).toBe(2);
    expect(summary.siteBreakdownSeconds.x).toBe(120);
    expect(summary.siteBreakdownSeconds.youtube).toBe(180);
  });

  it("keeps completed sessions in display summaries even if a site is later disabled", () => {
    const summary = summarizeBrowsingSessions([
      makeSession({ id: "x-1", activeSeconds: 60, siteType: "x" }),
      makeSession({
        id: "ai-1",
        activeSeconds: 240,
        siteType: "ai",
        url: "https://chatgpt.com/c/abc",
        domain: "chatgpt.com"
      })
    ]);

    expect(summary.totalActiveSeconds).toBe(300);
    expect(summary.siteBreakdownSeconds.x).toBe(60);
    expect(summary.siteBreakdownSeconds.ai).toBe(240);
  });

  it("formats durations for popup display", () => {
    expect(formatDuration(25)).toBe("25秒");
    expect(formatDuration(125)).toBe("2分");
    expect(formatDuration(3720)).toBe("1時間2分");
  });
});
