import type { CustomNewsDomain } from "../shared/types";

export const CUSTOM_NEWS_CONTENT_SCRIPT_ID = "mind-intake-custom-news-domains";
export const CUSTOM_NEWS_CONTENT_SCRIPT_JS = ["assets/tracker.js"];

export const enabledNewsOriginPatterns = (
  customNewsDomains: CustomNewsDomain[]
): string[] => [
  ...new Set(
    customNewsDomains
      .filter((entry) => entry.enabled)
      .map((entry) => entry.originPattern)
  )
];

export const createNewsContentScriptRegistration = (
  matches: string[]
): chrome.scripting.RegisteredContentScript => ({
  id: CUSTOM_NEWS_CONTENT_SCRIPT_ID,
  matches,
  js: CUSTOM_NEWS_CONTENT_SCRIPT_JS,
  runAt: "document_idle",
  persistAcrossSessions: true
});

const hasOriginPermission = async (originPattern: string): Promise<boolean> =>
  chrome.permissions.contains({ origins: [originPattern] });

const grantedNewsOriginPatterns = async (
  customNewsDomains: CustomNewsDomain[]
): Promise<string[]> => {
  const enabledOrigins = enabledNewsOriginPatterns(customNewsDomains);
  const permissionChecks = await Promise.all(
    enabledOrigins.map(async (originPattern) => ({
      originPattern,
      isGranted: await hasOriginPermission(originPattern)
    }))
  );

  return permissionChecks
    .filter((check) => check.isGranted)
    .map((check) => check.originPattern);
};

export const syncRegisteredNewsContentScripts = async (
  customNewsDomains: CustomNewsDomain[]
): Promise<void> => {
  const matches = await grantedNewsOriginPatterns(customNewsDomains);
  const existingScripts = await chrome.scripting.getRegisteredContentScripts({
    ids: [CUSTOM_NEWS_CONTENT_SCRIPT_ID]
  });
  const isRegistered = existingScripts.length > 0;

  if (isRegistered) {
    await chrome.scripting.unregisterContentScripts({
      ids: [CUSTOM_NEWS_CONTENT_SCRIPT_ID]
    });
  }

  if (matches.length === 0) {
    return;
  }

  await chrome.scripting.registerContentScripts([
    createNewsContentScriptRegistration(matches)
  ]);
};
