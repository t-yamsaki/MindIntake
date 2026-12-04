export const AI_ORIGIN_PATTERNS = [
  "https://chatgpt.com/*",
  "https://chat.openai.com/*",
  "https://gemini.google.com/*"
] as const;

export const requestAiHostPermissions = (): Promise<boolean> =>
  chrome.permissions.request({ origins: [...AI_ORIGIN_PATTERNS] });

export const hasAiHostPermissions = (): Promise<boolean> =>
  chrome.permissions.contains({ origins: [...AI_ORIGIN_PATTERNS] });

export const removeAiHostPermissions = (): Promise<boolean> =>
  chrome.permissions.remove({ origins: [...AI_ORIGIN_PATTERNS] });

export const aiOriginPatternForUrl = (url: string): string | undefined => {
  const origin = new URL(url).origin;
  return AI_ORIGIN_PATTERNS.find((pattern) => pattern.slice(0, -2) === origin);
};

export const hasAiHostPermissionForUrl = async (url: string): Promise<boolean> => {
  const originPattern = aiOriginPatternForUrl(url);
  return originPattern
    ? chrome.permissions.contains({ origins: [originPattern] })
    : false;
};
