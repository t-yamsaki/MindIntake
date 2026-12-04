import { describe, expect, it } from "vitest";
import { getCurrentSessionContributionFromState } from "../../src/popup/trackerStateStorage";
import type { ActiveTimeTrackerState } from "../../src/core/time/activeTimeTracker";

const state: ActiveTimeTrackerState = {
  isIdle: false,
  lastActiveAt: "2026-05-26T00:01:00.000Z",
  currentSession: {
    id: "session-1",
    url: "https://x.com/home",
    domain: "x.com",
    siteType: "x",
    pageTitle: "X",
    startedAt: "2026-05-26T00:00:00.000Z",
    activeSeconds: 60,
    idleSeconds: 0,
    createdAt: "2026-05-26T00:00:00.000Z",
    updatedAt: "2026-05-26T00:01:00.000Z"
  }
};

describe("trackerStateStorage", () => {
  it("adds elapsed active time for the current session", () => {
    const contribution = getCurrentSessionContributionFromState(
      state,
      new Date("2026-05-26T00:02:30.000Z")
    );

    expect(contribution?.activeSeconds).toBe(150);
  });

  it("does not include sessions outside the current local day", () => {
    const contribution = getCurrentSessionContributionFromState(
      state,
      new Date("2026-05-27T00:02:30.000Z")
    );

    expect(contribution).toBeUndefined();
  });
});
