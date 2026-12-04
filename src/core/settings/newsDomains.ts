import type { CustomNewsDomain, UserSettings } from "../../shared/types";
import { normalizeDomain, toHttpsOriginPattern } from "../sites/supportedSites";

export const createCustomNewsDomain = (domainInput: string, addedAt: string): CustomNewsDomain => {
  const domain = normalizeDomain(domainInput);

  if (!domain || !domain.includes(".")) {
    throw new Error("有効なドメインを入力してください");
  }

  return {
    domain,
    originPattern: toHttpsOriginPattern(domain),
    enabled: true,
    addedAt
  };
};

export const upsertCustomNewsDomain = (
  settings: UserSettings,
  entry: CustomNewsDomain
): UserSettings => {
  const existingIndex = settings.customNewsDomains.findIndex(
    (domain) => normalizeDomain(domain.domain) === normalizeDomain(entry.domain)
  );
  const customNewsDomains =
    existingIndex >= 0
      ? settings.customNewsDomains.map((domain, index) => (index === existingIndex ? entry : domain))
      : [...settings.customNewsDomains, entry];

  return {
    ...settings,
    customNewsDomains,
    updatedAt: entry.addedAt
  };
};
