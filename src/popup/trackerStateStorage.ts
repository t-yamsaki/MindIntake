import {
  getCurrentSessionActiveSeconds,
  type ActiveTimeTrackerState
} from "../core/time/activeTimeTracker";
import { getLocalDayRange } from "../core/time/localDate";
import type { BrowsingSession } from "../shared/types";

export const TRACKER_STATE_STORAGE_KEY = "mindIntake.trackerState";

export type CurrentSessionContribution = {
  session: BrowsingSession;
  activeSeconds: number;
};

const isTrackerState = (value: unknown): value is ActiveTimeTrackerState =>
  Boolean(value && typeof value === "object" && "isIdle" in value);

const isWithinToday = (startedAt: string, now: Date): boolean => {
  const { startIso, endIso } = getLocalDayRange(now);
  return startedAt >= startIso && startedAt < endIso;
};

export const getCurrentSessionContributionFromState = (
  state: ActiveTimeTrackerState,
  now: Date = new Date()
): CurrentSessionContribution | undefined => {
  if (!state.currentSession || !isWithinToday(state.currentSession.startedAt, now)) {
    return undefined;
  }

  return {
    session: state.currentSession,
    activeSeconds: getCurrentSessionActiveSeconds(state, now.toISOString())
  };
};

export const getCurrentSessionContribution = async (): Promise<
  CurrentSessionContribution | undefined
> => {
  const stored = await chrome.storage.local.get(TRACKER_STATE_STORAGE_KEY);
  const value = stored[TRACKER_STATE_STORAGE_KEY];

  if (!isTrackerState(value)) {
    return undefined;
  }

  return getCurrentSessionContributionFromState(value);
};
