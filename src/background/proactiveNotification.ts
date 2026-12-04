import type { DailySummary, UserSettings } from "../shared/types";

export type ProactiveNotificationKind = "high-calorie" | "long-session";

export type ProactiveNotificationCooldowns = Partial<Record<ProactiveNotificationKind, string>>;

export const PROACTIVE_NOTIFICATION_ID_PREFIX = "mind-intake-proactive";
export const PROACTIVE_NOTIFICATION_COOLDOWNS_KEY = "mindIntake.proactiveNotificationCooldowns";
export const HIGH_CALORIE_THRESHOLD = 120;
export const LONG_SESSION_SECONDS_THRESHOLD = 45 * 60;
export const PROACTIVE_NOTIFICATION_COOLDOWN_MINUTES = 60;

const minutesBetween = (fromIso: string, toIso: string): number =>
  Math.max(0, (new Date(toIso).getTime() - new Date(fromIso).getTime()) / 60000);

export const createProactiveNotificationId = (kind: ProactiveNotificationKind): string =>
  `${PROACTIVE_NOTIFICATION_ID_PREFIX}:${kind}`;

export const createProactiveNotificationTargetPath = (
  kind: ProactiveNotificationKind
): string => (kind === "high-calorie" ? "report.html" : "dashboard.html");

export const isCooldownReady = (
  lastNotifiedAt: string | undefined,
  nowIso: string,
  cooldownMinutes = PROACTIVE_NOTIFICATION_COOLDOWN_MINUTES
): boolean => {
  if (!lastNotifiedAt) {
    return true;
  }

  return minutesBetween(lastNotifiedAt, nowIso) >= cooldownMinutes;
};

export const shouldNotifyHighCalorie = ({
  settings,
  summary,
  nowIso,
  lastNotifiedAt,
  threshold = HIGH_CALORIE_THRESHOLD,
  cooldownMinutes = PROACTIVE_NOTIFICATION_COOLDOWN_MINUTES
}: {
  settings: UserSettings;
  summary: DailySummary;
  nowIso: string;
  lastNotifiedAt?: string;
  threshold?: number;
  cooldownMinutes?: number;
}): boolean => {
  if ((settings.highCalorieNotificationEnabled ?? true) === false) {
    return false;
  }

  return (
    summary.totalMindCalorie >= threshold &&
    isCooldownReady(lastNotifiedAt, nowIso, cooldownMinutes)
  );
};

export const shouldNotifyLongSession = ({
  settings,
  activeSeconds,
  nowIso,
  lastNotifiedAt,
  thresholdSeconds = LONG_SESSION_SECONDS_THRESHOLD,
  cooldownMinutes = PROACTIVE_NOTIFICATION_COOLDOWN_MINUTES
}: {
  settings: UserSettings;
  activeSeconds: number;
  nowIso: string;
  lastNotifiedAt?: string;
  thresholdSeconds?: number;
  cooldownMinutes?: number;
}): boolean => {
  if ((settings.longSessionNotificationEnabled ?? true) === false) {
    return false;
  }

  return (
    activeSeconds >= thresholdSeconds &&
    isCooldownReady(lastNotifiedAt, nowIso, cooldownMinutes)
  );
};

export const createHighCalorieNotificationOptions = (
  summary: DailySummary,
  iconUrl: string
): chrome.notifications.NotificationCreateOptions => ({
  type: "basic",
  iconUrl,
  title: "Mind Intake is high today",
  message: `Today's information intake is ${Math.round(
    summary.totalMindCalorie
  )} kcal. A short reset may help.`,
  priority: 1
});

export const createLongSessionNotificationOptions = (
  activeSeconds: number,
  iconUrl: string
): chrome.notifications.NotificationCreateOptions => ({
  type: "basic",
  iconUrl,
  title: "Long active session",
  message: `This session has been active for ${Math.round(
    activeSeconds / 60
  )} minutes. Consider taking a break.`,
  priority: 1
});
