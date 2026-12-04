import { hasAiHostPermissionForUrl } from "../core/settings/aiHostPermissions";
import { normalizeDomain } from "../core/sites/supportedSites";
import type { ContentFeatures, UserSettings } from "../shared/types";
import { getDomainFromUrl } from "../shared/utils";

export const hasRuntimeHostAccess = async (
  url: string,
  siteType: Exclude<ContentFeatures["siteType"], "other">,
  settings: UserSettings
): Promise<boolean> => {
  if (siteType === "ai") {
    return Boolean(settings.aiHostAccessGrantedAt) && hasAiHostPermissionForUrl(url);
  }

  if (siteType === "news") {
    const domain = normalizeDomain(getDomainFromUrl(url));
    const entry = settings.customNewsDomains.find(
      (candidate) => candidate.enabled && normalizeDomain(candidate.domain) === domain
    );

    return entry
      ? chrome.permissions.contains({ origins: [entry.originPattern] })
      : false;
  }

  return true;
};
