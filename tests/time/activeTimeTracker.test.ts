import { describe, expect, it } from "vitest";
import {
  createInitialTrackerState,
  heartbeatTracking,
  pauseTrackingForIdle,
  recoverTrackingAfterRestart,
  resumeTrackingFromIdle,
  splitTrackingAtLocalDayBoundary,
  startTracking,
  stopTracking
} from "../../src/core/time/activeTimeTracker";

const page = {
  url: "mind-intake://x/page-key",
  domain: "x.com",
  siteType: "x" as const
};

describe("activeTimeTracker", () => {
  it("tracks active seconds between heartbeats", () => {
    const started = startTracking(createInitialTrackerState(), page, "2026-05-26T00:00:00.000Z");
    const state = heartbeatTracking(started.state, "2026-05-26T00:00:30.000Z");

    expect(state.currentSession?.activeSeconds).toBe(30);
  });

  it("completes a session when tracking stops", () => {
    const started = startTracking(createInitialTrackerState(), page, "2026-05-26T00:00:00.000Z");
    const stopped = stopTracking(started.state, "2026-05-26T00:05:00.000Z");

    expect(stopped.completedSession?.activeSeconds).toBe(300);
    expect(stopped.completedSession?.endedAt).toBe("2026-05-26T00:05:00.000Z");
  });

  it("does not count idle time as active time", () => {
    const started = startTracking(createInitialTrackerState(), page, "2026-05-26T00:00:00.000Z");
    const idle = pauseTrackingForIdle(started.state, "2026-05-26T00:01:00.000Z");
    const resumed = resumeTrackingFromIdle(idle, "2026-05-26T00:04:00.000Z");
    const stopped = stopTracking(resumed, "2026-05-26T00:05:00.000Z");

    expect(stopped.completedSession?.activeSeconds).toBe(120);
    expect(stopped.completedSession?.idleSeconds).toBe(180);
  });

  it("completes the previous session when URL changes", () => {
    const started = startTracking(createInitialTrackerState(), page, "2026-05-26T00:00:00.000Z");
    const switched = startTracking(
      started.state,
      {
        url: "mind-intake://youtube/video-key",
        domain: "youtube.com",
        siteType: "youtube"
      },
      "2026-05-26T00:02:00.000Z"
    );

    expect(switched.completedSession?.url).toBe(page.url);
    expect(switched.completedSession?.activeSeconds).toBe(120);
    expect(switched.state.currentSession?.siteType).toBe("youtube");
    expect(switched.state.currentSession?.pageTitle).toBe("");
  });

  it("splits an active session at the local day boundary", () => {
    const startedAt = new Date(2026, 4, 26, 23, 59, 0).toISOString();
    const midnight = new Date(2026, 4, 27, 0, 0, 0).toISOString();
    const afterMidnight = new Date(2026, 4, 27, 0, 0, 30).toISOString();
    const started = startTracking(createInitialTrackerState(), page, startedAt);
    const transition = splitTrackingAtLocalDayBoundary(started.state, afterMidnight);

    expect(transition.completedSession?.startedAt).toBe(startedAt);
    expect(transition.completedSession?.endedAt).toBe(midnight);
    expect(transition.completedSession?.activeSeconds).toBe(60);
    expect(transition.state.currentSession?.startedAt).toBe(midnight);
    expect(transition.state.currentSession?.activeSeconds).toBe(30);
    expect(transition.state.currentSession?.id).not.toBe(
      transition.completedSession?.id
    );
  });

  it("does not split a session that started within the current local day", () => {
    const startedAt = new Date(2026, 4, 27, 9, 0, 0).toISOString();
    const now = new Date(2026, 4, 27, 9, 1, 0).toISOString();
    const started = startTracking(createInitialTrackerState(), page, startedAt);
    const transition = splitTrackingAtLocalDayBoundary(started.state, now);

    expect(transition.completedSession).toBeUndefined();
    expect(transition.state).toBe(started.state);
  });

  it("splits an idle session and assigns pre-midnight idle time to the previous day", () => {
    const startedAt = new Date(2026, 4, 26, 23, 58, 0).toISOString();
    const idleAt = new Date(2026, 4, 26, 23, 59, 0).toISOString();
    const midnight = new Date(2026, 4, 27, 0, 0, 0).toISOString();
    const afterMidnight = new Date(2026, 4, 27, 0, 1, 0).toISOString();
    const started = startTracking(createInitialTrackerState(), page, startedAt);
    const idle = pauseTrackingForIdle(started.state, idleAt);
    const transition = splitTrackingAtLocalDayBoundary(idle, afterMidnight);

    expect(transition.completedSession?.activeSeconds).toBe(60);
    expect(transition.completedSession?.idleSeconds).toBe(60);
    expect(transition.completedSession?.endedAt).toBe(midnight);
    expect(transition.state.currentSession?.activeSeconds).toBe(0);
    expect(transition.state.idleStartedAt).toBe(midnight);
  });

  it("closes the previous session at its last persisted update after restart", () => {
    const started = startTracking(
      createInitialTrackerState(),
      page,
      "2026-05-26T00:00:00.000Z"
    );
    const persisted = heartbeatTracking(started.state, "2026-05-26T00:01:00.000Z");
    const recovered = recoverTrackingAfterRestart(persisted);

    expect(recovered.completedSession?.activeSeconds).toBe(60);
    expect(recovered.completedSession?.endedAt).toBe("2026-05-26T00:01:00.000Z");
    expect(recovered.state.currentSession).toBeUndefined();
    expect(recovered.state.lastActiveAt).toBeUndefined();
  });
});
