import type { SiteType } from "../../shared/types";

export const TRACKER_STATE_STORAGE_KEY = "mindIntake.trackerState";
export const LEGACY_LATEST_SNAPSHOT_STORAGE_KEY = "mindIntake.latestSnapshot";
export const UNCONSENTED_BROWSING_STORAGE_KEYS = [
  TRACKER_STATE_STORAGE_KEY,
  LEGACY_LATEST_SNAPSHOT_STORAGE_KEY
] as const;

const toHex = (bytes: ArrayBuffer): string =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");

const canonicalizeUrl = (value: string): string => {
  const url = new URL(value);
  url.hash = "";
  return url.toString();
};

export const createStoredPageKey = async (
  url: string,
  siteType: Exclude<SiteType, "other">
): Promise<string> => {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonicalizeUrl(url))
  );

  return `mind-intake://${siteType}/${toHex(digest)}`;
};
