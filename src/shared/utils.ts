export const clampScore = (value: number): number => Math.max(0, Math.min(100, value));

export const getDomainFromUrl = (url: string): string => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};
