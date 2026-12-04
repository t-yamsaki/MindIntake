import type { BrowsingSession, SiteType } from "../../shared/types";
import { getLocalDayRange } from "./localDate";

export type TrackablePage = {
  url: string;
  domain: string;
  siteType: Exclude<SiteType, "other">;
};

export type ActiveTimeTrackerState = {
  currentSession?: BrowsingSession;
  lastActiveAt?: string;
  idleStartedAt?: string;
  isIdle: boolean;
};

export type TrackerTransition = {
  state: ActiveTimeTrackerState;
  completedSession?: BrowsingSession;
};

export const createInitialTrackerState = (): ActiveTimeTrackerState => ({
  isIdle: false
});

export const secondsBetween = (fromIso: string, toIso: string): number => {
  const diffMs = new Date(toIso).getTime() - new Date(fromIso).getTime();
  return Math.max(0, Math.floor(diffMs / 1000));
};

export const getCurrentSessionActiveSeconds = (
  state: ActiveTimeTrackerState,
  nowIso: string
): number => {
  if (!state.currentSession) {
    return 0;
  }

  if (state.isIdle || !state.lastActiveAt) {
    return state.currentSession.activeSeconds;
  }

  return state.currentSession.activeSeconds + secondsBetween(state.lastActiveAt, nowIso);
};

const createSessionId = (nowIso: string, url: string): string => {
  const normalizedUrl = url.replace(/[^a-zA-Z0-9]/g, "").slice(-16);
  return `${new Date(nowIso).getTime()}-${normalizedUrl}`;
};

const commitActiveTime = (
  state: ActiveTimeTrackerState,
  nowIso: string
): ActiveTimeTrackerState => {
  if (!state.currentSession || state.isIdle || !state.lastActiveAt) {
    return state;
  }

  const activeSeconds = state.currentSession.activeSeconds + secondsBetween(state.lastActiveAt, nowIso);

  return {
    ...state,
    lastActiveAt: nowIso,
    currentSession: {
      ...state.currentSession,
      activeSeconds,
      updatedAt: nowIso
    }
  };
};

export const heartbeatTracking = (
  state: ActiveTimeTrackerState,
  nowIso: string
): ActiveTimeTrackerState => commitActiveTime(state, nowIso);

export const splitTrackingAtLocalDayBoundary = (
  state: ActiveTimeTrackerState,
  nowIso: string
): TrackerTransition => {
  if (!state.currentSession) {
    return { state };
  }

  const { startIso } = getLocalDayRange(new Date(nowIso));

  if (state.currentSession.startedAt >= startIso) {
    return { state };
  }

  const committedPreviousState = commitActiveTime(state, startIso);
  const previousSession = committedPreviousState.currentSession;

  if (!previousSession) {
    return { state };
  }

  const nextSession: BrowsingSession = {
    ...previousSession,
    id: createSessionId(startIso, previousSession.url),
    startedAt: startIso,
    endedAt: undefined,
    activeSeconds: 0,
    idleSeconds: 0,
    createdAt: startIso,
    updatedAt: startIso
  };
  const nextState: ActiveTimeTrackerState = {
    currentSession: nextSession,
    lastActiveAt: state.isIdle ? undefined : startIso,
    idleStartedAt: state.isIdle ? startIso : undefined,
    isIdle: state.isIdle
  };
  const previousIdleSeconds =
    state.isIdle && state.idleStartedAt
      ? previousSession.idleSeconds + secondsBetween(state.idleStartedAt, startIso)
      : previousSession.idleSeconds;

  return {
    state: heartbeatTracking(nextState, nowIso),
    completedSession: {
      ...previousSession,
      endedAt: startIso,
      idleSeconds: previousIdleSeconds,
      updatedAt: startIso
    }
  };
};

export const recoverTrackingAfterRestart = (
  state: ActiveTimeTrackerState
): TrackerTransition => {
  if (!state.currentSession) {
    return { state: createInitialTrackerState() };
  }

  const endedAt = state.currentSession.updatedAt;

  return {
    state: createInitialTrackerState(),
    completedSession: {
      ...state.currentSession,
      endedAt,
      updatedAt: endedAt
    }
  };
};

export const startTracking = (
  state: ActiveTimeTrackerState,
  page: TrackablePage,
  nowIso: string
): TrackerTransition => {
  const committedState = commitActiveTime(state, nowIso);

  if (committedState.currentSession?.url === page.url) {
    return {
      state: {
        ...committedState,
        lastActiveAt: committedState.isIdle ? undefined : nowIso
      }
    };
  }

  const completedSession = committedState.currentSession
    ? {
        ...committedState.currentSession,
        endedAt: nowIso,
        updatedAt: nowIso
      }
    : undefined;

  const session: BrowsingSession = {
    id: createSessionId(nowIso, page.url),
    url: page.url,
    domain: page.domain,
    siteType: page.siteType,
    pageTitle: "",
    startedAt: nowIso,
    activeSeconds: 0,
    idleSeconds: 0,
    createdAt: nowIso,
    updatedAt: nowIso
  };

  return {
    state: {
      currentSession: session,
      lastActiveAt: state.isIdle ? undefined : nowIso,
      idleStartedAt: state.isIdle ? nowIso : undefined,
      isIdle: state.isIdle
    },
    completedSession
  };
};

export const stopTracking = (
  state: ActiveTimeTrackerState,
  nowIso: string
): TrackerTransition => {
  const committedState = commitActiveTime(state, nowIso);

  if (!committedState.currentSession) {
    return { state: committedState };
  }

  return {
    state: {
      isIdle: committedState.isIdle
    },
    completedSession: {
      ...committedState.currentSession,
      endedAt: nowIso,
      updatedAt: nowIso
    }
  };
};

export const pauseTrackingForIdle = (
  state: ActiveTimeTrackerState,
  nowIso: string
): ActiveTimeTrackerState => {
  const committedState = commitActiveTime(state, nowIso);

  return {
    ...committedState,
    isIdle: true,
    lastActiveAt: undefined,
    idleStartedAt: committedState.currentSession ? nowIso : undefined
  };
};

export const resumeTrackingFromIdle = (
  state: ActiveTimeTrackerState,
  nowIso: string
): ActiveTimeTrackerState => {
  if (!state.currentSession) {
    return {
      ...state,
      isIdle: false,
      idleStartedAt: undefined
    };
  }

  const idleSeconds = state.idleStartedAt
    ? state.currentSession.idleSeconds + secondsBetween(state.idleStartedAt, nowIso)
    : state.currentSession.idleSeconds;

  return {
    currentSession: {
      ...state.currentSession,
      idleSeconds,
      updatedAt: nowIso
    },
    lastActiveAt: nowIso,
    idleStartedAt: undefined,
    isIdle: false
  };
};
