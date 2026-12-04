import { describe, expect, it, vi } from "vitest";
import { createDefaultSettings } from "../../src/core/settings/defaultSettings";
import {
  createRetentionCutoffs,
  normalizeRetentionDays,
  runRetentionCleanup
} from "../../src/core/storage/retentionCleanup";

describe("retentionCleanup", () => {
  it("normalizes invalid retention days", () => {
    expect(normalizeRetentionDays(30.8)).toBe(30);
    expect(normalizeRetentionDays(0)).toBe(1);
    expect(normalizeRetentionDays(-10)).toBe(1);
    expect(normalizeRetentionDays(Number.NaN)).toBe(30);
  });

  it("creates ISO and local date cutoffs", () => {
    const cutoffs = createRetentionCutoffs(new Date("2026-05-27T12:00:00.000Z"), 30);

    expect(cutoffs).toEqual({
      retentionDays: 30,
      cutoffIso: "2026-04-27T12:00:00.000Z",
      cutoffDateKey: "2026-04-27"
    });
  });

  it("deletes each retention-managed store using the correct cutoff", async () => {
    const settings = {
      ...createDefaultSettings("2026-05-27T00:00:00.000Z"),
      dataRetentionDays: 7
    };
    const dependencies = {
      getSettings: vi.fn(async () => settings),
      deleteBrowsingSessionsBefore: vi.fn(async () => undefined),
      deleteContentSnapshotsBefore: vi.fn(async () => undefined),
      deleteClassificationsBefore: vi.fn(async () => undefined),
      deleteDailySummariesBefore: vi.fn(async () => undefined),
      deleteClassificationFeedbackBefore: vi.fn(async () => undefined)
    };

    const cutoffs = await runRetentionCleanup(
      new Date("2026-05-27T12:00:00.000Z"),
      dependencies
    );

    expect(cutoffs.cutoffIso).toBe("2026-05-20T12:00:00.000Z");
    expect(dependencies.deleteBrowsingSessionsBefore).toHaveBeenCalledWith(cutoffs.cutoffIso);
    expect(dependencies.deleteContentSnapshotsBefore).toHaveBeenCalledWith(cutoffs.cutoffIso);
    expect(dependencies.deleteClassificationsBefore).toHaveBeenCalledWith(cutoffs.cutoffIso);
    expect(dependencies.deleteClassificationFeedbackBefore).toHaveBeenCalledWith(cutoffs.cutoffIso);
    expect(dependencies.deleteDailySummariesBefore).toHaveBeenCalledWith("2026-05-20");
  });
});
