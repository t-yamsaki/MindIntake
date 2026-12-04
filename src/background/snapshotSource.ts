import { isExcludedPage } from "../core/privacy/excludedPages";

/** Reject excluded sources and snapshots that were queued before navigation. */
export const isAllowedSnapshotSource = (
  payloadUrl: string,
  senderUrl: string | undefined,
  currentTabUrl: string | undefined
): boolean => {
  if (!senderUrl || !currentTabUrl) return false;
  try {
    const urls = [payloadUrl, senderUrl, currentTabUrl].map(value => new URL(value));
    if (urls.some(url => url.protocol !== "https:" || isExcludedPage(url.href))) return false;
    urls.forEach(url => { url.hash = ""; });
    return urls.every(url => url.href === urls[0].href);
  } catch {
    return false;
  }
};
