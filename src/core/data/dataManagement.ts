import { createDefaultSettings } from "../settings/defaultSettings";
import type {
  ClassificationFeedback,
  IntakeCategory,
  SiteType,
  UserClassificationRule,
  UserSettings
} from "../../shared/types";

export const DATA_EXPORT_VERSION = 1;
export const BACKUP_FORMAT = "mind-intake-backup";

type JsonRecord = Record<string, unknown>;

export type MindIntakeBackup = {
  format: typeof BACKUP_FORMAT;
  version: typeof DATA_EXPORT_VERSION;
  exportedAt: string;
  settings: UserSettings;
  rules: UserClassificationRule[];
};

const INTAKE_CATEGORIES: IntakeCategory[] = [
  "outrage",
  "comparison",
  "anxiety",
  "learning",
  "creativity",
  "serendipity",
  "neutral"
];

const SITE_TYPES: Exclude<SiteType, "other">[] = ["x", "youtube", "news", "ai"];

const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isIntakeCategory = (value: unknown): value is IntakeCategory =>
  typeof value === "string" && INTAKE_CATEGORIES.includes(value as IntakeCategory);

const isRule = (value: unknown): value is UserClassificationRule => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    isIntakeCategory(value.category) &&
    typeof value.keyword === "string" &&
    value.keyword.trim().length > 0 &&
    (value.matchType === "contains" || value.matchType === "exact") &&
    (value.siteType === undefined ||
      (typeof value.siteType === "string" &&
        SITE_TYPES.includes(value.siteType as Exclude<SiteType, "other">))) &&
    typeof value.enabled === "boolean" &&
    (value.source === "manual" || value.source === "feedback_suggestion") &&
    (value.sourceFeedbackId === undefined || typeof value.sourceFeedbackId === "string") &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
};

const normalizeSettings = (value: unknown, importedAt: string): UserSettings => {
  if (!isRecord(value) || value.id !== "default") {
    throw new Error("Backup settings are invalid");
  }

  const defaults = createDefaultSettings(importedAt);
  const requiredBooleans = [
    "trackingEnabled",
    "xTrackingEnabled",
    "youtubeTrackingEnabled",
    "newsTrackingEnabled",
    "aiTrackingEnabled"
  ] as const;

  if (requiredBooleans.some((key) => typeof value[key] !== "boolean")) {
    throw new Error("Backup tracking settings are invalid");
  }

  if (!Array.isArray(value.customNewsDomains) || !Array.isArray(value.siteCategoryBiases)) {
    throw new Error("Backup settings lists are invalid");
  }

  return {
    ...defaults,
    ...(value as UserSettings),
    id: "default",
    privacyConsentVersion: 0,
    privacyConsentAcceptedAt: undefined,
    trackingEnabled: false,
    aiTrackingEnabled: false,
    aiHostAccessGrantedAt: undefined,
    dataRetentionDays:
      typeof value.dataRetentionDays === "number" && Number.isFinite(value.dataRetentionDays)
        ? Math.max(1, Math.floor(value.dataRetentionDays))
        : defaults.dataRetentionDays,
    updatedAt: importedAt
  };
};

const assertNoDuplicateRules = (rules: UserClassificationRule[]): void => {
  const identities = new Set<string>();

  for (const rule of rules) {
    const identity = [
      rule.category,
      rule.siteType ?? "all",
      rule.keyword.trim().toLocaleLowerCase()
    ].join(":");

    if (identities.has(identity)) {
      throw new Error(`Backup contains a duplicate rule: ${rule.keyword}`);
    }

    identities.add(identity);
  }
};

const escapeCsvCell = (value: string | number | boolean | undefined): string => {
  const text = value === undefined ? "" : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

const createCsv = (
  headers: string[],
  rows: Array<Array<string | number | boolean | undefined>>
): string =>
  [headers, ...rows]
    .map((row) => row.map((value) => escapeCsvCell(value)).join(","))
    .join("\r\n");

export const serializeJson = (value: unknown): string => JSON.stringify(value, null, 2);

export const createFeedbackJsonExport = (
  feedback: ClassificationFeedback[],
  exportedAt: string
): string =>
  serializeJson({
    format: "mind-intake-feedback",
    version: DATA_EXPORT_VERSION,
    exportedAt,
    feedback
  });

export const createRulesJsonExport = (
  rules: UserClassificationRule[],
  exportedAt: string
): string =>
  serializeJson({
    format: "mind-intake-rules",
    version: DATA_EXPORT_VERSION,
    exportedAt,
    rules
  });

export const createFeedbackCsvExport = (feedback: ClassificationFeedback[]): string =>
  createCsv(
    [
      "id",
      "sessionId",
      "originalCategories",
      "correctedCategories",
      "note",
      "createdAt"
    ],
    feedback.map((entry) => [
      entry.id,
      entry.sessionId,
      entry.originalCategories.join("|"),
      entry.correctedCategories.join("|"),
      entry.note,
      entry.createdAt
    ])
  );

export const createRulesCsvExport = (rules: UserClassificationRule[]): string =>
  createCsv(
    [
      "id",
      "category",
      "keyword",
      "matchType",
      "siteType",
      "enabled",
      "source",
      "sourceFeedbackId",
      "createdAt",
      "updatedAt"
    ],
    rules.map((rule) => [
      rule.id,
      rule.category,
      rule.keyword,
      rule.matchType,
      rule.siteType,
      rule.enabled,
      rule.source,
      rule.sourceFeedbackId,
      rule.createdAt,
      rule.updatedAt
    ])
  );

export const createMindIntakeBackup = (
  settings: UserSettings,
  rules: UserClassificationRule[],
  exportedAt: string
): MindIntakeBackup => ({
  format: BACKUP_FORMAT,
  version: DATA_EXPORT_VERSION,
  exportedAt,
  settings,
  rules
});

export const parseMindIntakeBackup = (
  input: string,
  importedAt: string
): MindIntakeBackup => {
  let value: unknown;

  try {
    value = JSON.parse(input);
  } catch {
    throw new Error("Backup file is not valid JSON");
  }

  if (
    !isRecord(value) ||
    value.format !== BACKUP_FORMAT ||
    value.version !== DATA_EXPORT_VERSION ||
    typeof value.exportedAt !== "string" ||
    !Array.isArray(value.rules) ||
    !value.rules.every(isRule)
  ) {
    throw new Error("This is not a supported Mind Intake backup");
  }

  const rules = value.rules.map((rule) => ({
    ...rule,
    keyword: rule.keyword.trim().toLocaleLowerCase(),
    updatedAt: importedAt
  }));
  assertNoDuplicateRules(rules);

  return {
    format: BACKUP_FORMAT,
    version: DATA_EXPORT_VERSION,
    exportedAt: value.exportedAt,
    settings: normalizeSettings(value.settings, importedAt),
    rules
  };
};

export const createDataFileName = (
  kind: "feedback" | "rules" | "backup",
  extension: "json" | "csv",
  now: Date
): string => `mind-intake-${kind}-${now.toISOString().slice(0, 10)}.${extension}`;
