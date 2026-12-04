import type { ContentFeatures, ContentSnapshot } from "../../shared/types";

const HASH_SEED = 0x811c9dc5;
const HASH_PRIME = 0x01000193;

export const hashText = (value: string): string => {
  let hash = HASH_SEED;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, HASH_PRIME);
  }

  return (hash >>> 0).toString(16).padStart(8, "0");
};

const createSnapshotId = (sessionId: string, createdAt: string, url: string): string =>
  `${sessionId}-${hashText(`${createdAt}:${url}`)}`;

const buildExtractedFeatures = (features: ContentFeatures): string[] =>
  [
    `domain:${features.domain}`,
    `siteType:${features.siteType}`,
    features.pageType ? `pageType:${features.pageType}` : undefined,
    features.title ? `titleHash:${hashText(features.title)}` : undefined
  ].filter((feature): feature is string => Boolean(feature));

export const createContentSnapshot = (
  features: ContentFeatures,
  sessionId: string,
  createdAt: string
): ContentSnapshot => ({
  id: createSnapshotId(sessionId, createdAt, features.url),
  sessionId,
  urlHash: hashText(features.url),
  textSnippetHash: features.textSnippet ? hashText(features.textSnippet) : undefined,
  extractedFeatures: buildExtractedFeatures(features),
  pageType: features.pageType,
  createdAt
});
