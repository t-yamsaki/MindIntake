import type { ClassificationDraft, ClassificationResult } from "../../shared/types";

export const CLASSIFIER_VERSION = "rule-based-v2";

const createClassificationId = (sessionId: string, createdAt: string): string =>
  `${sessionId}-${new Date(createdAt).getTime()}-${CLASSIFIER_VERSION}`;

export const createClassificationRecord = (
  draft: ClassificationDraft,
  sessionId: string,
  createdAt: string
): ClassificationResult => ({
  id: createClassificationId(sessionId, createdAt),
  sessionId,
  categories: draft.categories,
  scores: draft.scores,
  confidence: draft.confidence,
  reasonCodes: draft.reasonCodes,
  classifierVersion: CLASSIFIER_VERSION,
  createdAt
});
