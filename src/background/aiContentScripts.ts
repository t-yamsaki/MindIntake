import {
  AI_ORIGIN_PATTERNS,
  hasAiHostPermissions
} from "../core/settings/aiHostPermissions";

export const AI_CONTENT_SCRIPT_ID = "mind-intake-ai-sites";
export const AI_CONTENT_SCRIPT_JS = ["assets/tracker.js"];

export const createAiContentScriptRegistration = (
  matches: string[]
): chrome.scripting.RegisteredContentScript => ({
  id: AI_CONTENT_SCRIPT_ID,
  matches,
  js: AI_CONTENT_SCRIPT_JS,
  runAt: "document_idle",
  persistAcrossSessions: true
});

const grantedAiOriginPatterns = async (): Promise<string[]> => {
  if (await hasAiHostPermissions()) {
    return [...AI_ORIGIN_PATTERNS];
  }

  const permissionChecks = await Promise.all(
    AI_ORIGIN_PATTERNS.map(async (originPattern) => ({
      originPattern,
      isGranted: await chrome.permissions.contains({ origins: [originPattern] })
    }))
  );

  return permissionChecks
    .filter((check) => check.isGranted)
    .map((check) => check.originPattern);
};

export const injectTrackerIntoOpenAiTabs = async (
  matches: string[]
): Promise<void> => {
  const tabs = await chrome.tabs.query({ url: matches });
  await Promise.allSettled(
    tabs.map((tab) =>
      tab.id === undefined
        ? Promise.resolve()
        : chrome.scripting.executeScript({
            target: { tabId: tab.id },
            files: AI_CONTENT_SCRIPT_JS
          })
    )
  );
};

export const syncRegisteredAiContentScript = async (
  enabled: boolean
): Promise<void> => {
  const matches = enabled ? await grantedAiOriginPatterns() : [];
  const existingScripts = await chrome.scripting.getRegisteredContentScripts({
    ids: [AI_CONTENT_SCRIPT_ID]
  });

  if (existingScripts.length > 0) {
    await chrome.scripting.unregisterContentScripts({ ids: [AI_CONTENT_SCRIPT_ID] });
  }

  if (matches.length > 0) {
    await chrome.scripting.registerContentScripts([
      createAiContentScriptRegistration(matches)
    ]);
    await injectTrackerIntoOpenAiTabs(matches);
  }
};
