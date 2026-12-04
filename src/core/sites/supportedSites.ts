import type { CustomNewsDomain, SiteType } from "../../shared/types";
import { getDomainFromUrl } from "../../shared/utils";
import { isExcludedPage } from "../privacy/excludedPages";

export const normalizeDomain = (domain: string): string =>
  domain
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .replace(/^www\./, "")
    .toLowerCase();

export const detectBuiltInSiteType = (url: string): SiteType => {
  const domain = normalizeDomain(getDomainFromUrl(url));

  if (domain === "x.com" || domain === "twitter.com") {
    return "x";
  }

  if (domain === "youtube.com" || domain === "m.youtube.com") {
    return "youtube";
  }

  if (domain === "chatgpt.com" || domain === "chat.openai.com" || domain === "gemini.google.com") {
    return "ai";
  }

  return "other";
};

export const isPermittedNewsUrl = (url: string, customNewsDomains: CustomNewsDomain[]): boolean => {
  const domain = normalizeDomain(getDomainFromUrl(url));

  return customNewsDomains.some(
    (entry) => entry.enabled && normalizeDomain(entry.domain) === domain
  );
};

export const detectSiteType = (
  url: string,
  customNewsDomains: CustomNewsDomain[] = []
): SiteType => {
  if (isExcludedPage(url)) return "other";
  const builtInType = detectBuiltInSiteType(url);

  if (builtInType !== "other") {
    return builtInType;
  }

  return isPermittedNewsUrl(url, customNewsDomains) ? "news" : "other";
};

export const toHttpsOriginPattern = (domain: string): string => {
  const normalized = normalizeDomain(domain);
  return `https://${normalized}/*`;
};
