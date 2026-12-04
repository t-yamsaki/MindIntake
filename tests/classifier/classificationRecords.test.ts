import { describe, expect, it } from "vitest";
import {
  CLASSIFIER_VERSION,
  createClassificationRecord
} from "../../src/core/classifier/classificationRecords";
import { EMPTY_CATEGORY_SCORES } from "../../src/shared/constants";

describe("classificationRecords", () => {
  it("adds persistence metadata to a classification draft", () => {
    const record = createClassificationRecord(
      {
        categories: ["neutral"],
        scores: { ...EMPTY_CATEGORY_SCORES },
        confidence: 0,
        reasonCodes: []
      },
      "session-1",
      "2026-05-26T00:00:00.000Z"
    );

    expect(record.id).toContain("session-1");
    expect(record.sessionId).toBe("session-1");
    expect(record.classifierVersion).toBe(CLASSIFIER_VERSION);
    expect(record.createdAt).toBe("2026-05-26T00:00:00.000Z");
  });
});
