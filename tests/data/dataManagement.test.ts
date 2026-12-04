import { describe, expect, it } from "vitest";
import {
  BACKUP_FORMAT,
  createDataFileName,
  createFeedbackCsvExport,
  createFeedbackJsonExport,
  createMindIntakeBackup,
  createRulesCsvExport,
  parseMindIntakeBackup,
  serializeJson
} from "../../src/core/data/dataManagement";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";
import type {
  ClassificationFeedback,
  UserClassificationRule
} from "../../src/shared/types";

const feedback: ClassificationFeedback = {
  id: "feedback-1",
  sessionId: "session-1",
  originalCategories: ["anxiety"],
  correctedCategories: ["learning", "creativity"],
  note: 'Useful, but "dense"',
  createdAt: "2026-06-20T10:00:00.000Z"
};

const rule: UserClassificationRule = {
  id: "rule-1",
  category: "learning",
  keyword: "deep dive",
  matchType: "contains",
  siteType: "ai",
  enabled: true,
  source: "feedback_suggestion",
  sourceFeedbackId: "feedback-1",
  createdAt: "2026-06-20T10:00:00.000Z",
  updatedAt: "2026-06-20T10:00:00.000Z"
};

describe("dataManagement", () => {
  it("exports feedback as versioned JSON and escaped CSV", () => {
    const json = JSON.parse(
      createFeedbackJsonExport([feedback], "2026-06-21T00:00:00.000Z")
    ) as { format: string; feedback: ClassificationFeedback[] };
    const csv = createFeedbackCsvExport([feedback]);

    expect(json.format).toBe("mind-intake-feedback");
    expect(json.feedback).toEqual([feedback]);
    expect(csv).toContain("originalCategories,correctedCategories");
    expect(csv).toContain("learning|creativity");
    expect(csv).toContain('"Useful, but ""dense"""');
  });

  it("exports rules with source and site scope in CSV", () => {
    const csv = createRulesCsvExport([rule]);

    expect(csv).toContain("siteType,enabled,source,sourceFeedbackId");
    expect(csv).toContain("ai,true,feedback_suggestion,feedback-1");
  });

  it("creates and restores a settings and rules backup", () => {
    const settings = createDefaultSettings("2026-06-20T00:00:00.000Z");
    const backup = createMindIntakeBackup(
      settings,
      [{ ...rule, keyword: "  Deep Dive  " }],
      "2026-06-21T00:00:00.000Z"
    );
    const imported = parseMindIntakeBackup(
      serializeJson(backup),
      "2026-06-21T01:00:00.000Z"
    );

    expect(imported.format).toBe(BACKUP_FORMAT);
    expect(imported.settings.updatedAt).toBe("2026-06-21T01:00:00.000Z");
    expect(imported.settings.privacyConsentVersion).toBe(0);
    expect(imported.settings.trackingEnabled).toBe(false);
    expect(imported.settings.aiTrackingEnabled).toBe(false);
    expect(imported.rules[0].keyword).toBe("deep dive");
    expect(imported.rules[0].updatedAt).toBe("2026-06-21T01:00:00.000Z");
  });

  it("rejects unsupported and duplicate-rule backups", () => {
    expect(() =>
      parseMindIntakeBackup('{"format":"other"}', "2026-06-21T01:00:00.000Z")
    ).toThrow("supported Mind Intake backup");

    const settings = createDefaultSettings("2026-06-20T00:00:00.000Z");
    const backup = createMindIntakeBackup(
      settings,
      [rule, { ...rule, id: "rule-2", keyword: " Deep Dive " }],
      "2026-06-21T00:00:00.000Z"
    );

    expect(() =>
      parseMindIntakeBackup(serializeJson(backup), "2026-06-21T01:00:00.000Z")
    ).toThrow("duplicate rule");
  });

  it("uses a stable dated export filename", () => {
    expect(
      createDataFileName("backup", "json", new Date("2026-06-21T10:00:00.000Z"))
    ).toBe("mind-intake-backup-2026-06-21.json");
  });
});
