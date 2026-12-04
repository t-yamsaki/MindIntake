import type { UserSettings } from "../../shared/types";
import {
  deleteBrowsingSessionsBefore,
  deleteClassificationFeedbackBefore,
  deleteClassificationsBefore,
  deleteContentSnapshotsBefore,
  deleteDailySummariesBefore,
  getOrCreateSettings
} from "./repositories";

export type RetentionCutoffs = {
  retentionDays: number;
  cutoffIso: string;
  cutoffDateKey: string;
};

type RetentionCleanupDependencies = {
  getSettings: () => Promise<UserSettings>;
  deleteBrowsingSessionsBefore: (startedAtIso: string) => Promise<void>;
  deleteContentSnapshotsBefore: (createdAtIso: string) => Promise<void>;
  deleteClassificationsBefore: (createdAtIso: string) => Promise<void>;
  deleteDailySummariesBefore: (dateKey: string) => Promise<void>;
  deleteClassificationFeedbackBefore: (createdAtIso: string) => Promise<void>;
};

const defaultDependencies: RetentionCleanupDependencies = {
  getSettings: getOrCreateSettings,
  deleteBrowsingSessionsBefore,
  deleteContentSnapshotsBefore,
  deleteClassificationsBefore,
  deleteDailySummariesBefore,
  deleteClassificationFeedbackBefore
};

export const normalizeRetentionDays = (value: number): number =>
  Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 30;

const toLocalDateKey = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const createRetentionCutoffs = (
  now: Date,
  retentionDaysInput: number
): RetentionCutoffs => {
  const retentionDays = normalizeRetentionDays(retentionDaysInput);
  const cutoff = new Date(now);
  cutoff.setDate(cutoff.getDate() - retentionDays);

  return {
    retentionDays,
    cutoffIso: cutoff.toISOString(),
    cutoffDateKey: toLocalDateKey(cutoff)
  };
};

export const runRetentionCleanup = async (
  now: Date = new Date(),
  dependencies: RetentionCleanupDependencies = defaultDependencies
): Promise<RetentionCutoffs> => {
  const settings = await dependencies.getSettings();
  const cutoffs = createRetentionCutoffs(now, settings.dataRetentionDays);

  await Promise.all([
    dependencies.deleteBrowsingSessionsBefore(cutoffs.cutoffIso),
    dependencies.deleteContentSnapshotsBefore(cutoffs.cutoffIso),
    dependencies.deleteClassificationsBefore(cutoffs.cutoffIso),
    dependencies.deleteDailySummariesBefore(cutoffs.cutoffDateKey),
    dependencies.deleteClassificationFeedbackBefore(cutoffs.cutoffIso)
  ]);

  return cutoffs;
};
