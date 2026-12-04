import type { UserSettings } from "../../shared/types";
import { normalizeRetentionDays } from "../storage/retentionCleanup";

export const RETENTION_DAY_OPTIONS = [7, 30, 90] as const;

export const updateRetentionDaysSetting = (
  settings: UserSettings,
  dataRetentionDays: number,
  updatedAt: string
): UserSettings => ({
  ...settings,
  dataRetentionDays: normalizeRetentionDays(dataRetentionDays),
  updatedAt
});
