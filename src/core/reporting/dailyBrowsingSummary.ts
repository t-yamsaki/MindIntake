import type { BrowsingSession, SiteType } from "../../shared/types";

export type DailyBrowsingSummary = {
  totalActiveSeconds: number;
  sessionCount: number;
  siteBreakdownSeconds: Partial<Record<SiteType, number>>;
  currentSessionActiveSeconds: number;
};

export const summarizeBrowsingSessions = (
  sessions: BrowsingSession[],
  currentSession?: { session: BrowsingSession; activeSeconds: number }
): DailyBrowsingSummary =>
  [
    ...sessions.map((session) => ({
      siteType: session.siteType,
      activeSeconds: session.activeSeconds,
      isCurrent: false
    })),
    ...(currentSession
      ? [
          {
            siteType: currentSession.session.siteType,
            activeSeconds: currentSession.activeSeconds,
            isCurrent: true
          }
        ]
      : [])
  ].reduce<DailyBrowsingSummary>(
    (summary, session) => ({
      totalActiveSeconds: summary.totalActiveSeconds + session.activeSeconds,
      sessionCount: summary.sessionCount + (session.isCurrent ? 0 : 1),
      currentSessionActiveSeconds:
        summary.currentSessionActiveSeconds + (session.isCurrent ? session.activeSeconds : 0),
      siteBreakdownSeconds: {
        ...summary.siteBreakdownSeconds,
        [session.siteType]:
          (summary.siteBreakdownSeconds[session.siteType] ?? 0) + session.activeSeconds
      }
    }),
    {
      totalActiveSeconds: 0,
      sessionCount: 0,
      currentSessionActiveSeconds: 0,
      siteBreakdownSeconds: {}
    }
  );

export const formatDuration = (totalSeconds: number): string => {
  const minutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0) {
    return `${hours}時間${remainingMinutes}分`;
  }

  if (minutes > 0) {
    return `${minutes}分`;
  }

  return `${totalSeconds}秒`;
};
