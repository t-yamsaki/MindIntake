import type { SiteType } from "../../shared/types";
import { SITE_LABELS, SITE_ORDER } from "./displayLabels";

export type SiteBreakdownRow = {
  siteType: Exclude<SiteType, "other">;
  label: string;
  minutes: number;
  percentage: number;
  isEmpty: boolean;
};

export type SiteBreakdownView = {
  rows: SiteBreakdownRow[];
  totalMinutes: number;
  hasAnyMinutes: boolean;
};

export const buildSiteBreakdownView = (
  siteBreakdown: Record<string, number>
): SiteBreakdownView => {
  const totalMinutes = SITE_ORDER.reduce(
    (total, siteType) => total + (siteBreakdown[siteType] ?? 0),
    0
  );

  const rows = SITE_ORDER.map((siteType) => {
    const minutes = siteBreakdown[siteType] ?? 0;
    const percentage = totalMinutes > 0 ? Math.round((minutes / totalMinutes) * 100) : 0;

    return {
      siteType,
      label: SITE_LABELS[siteType],
      minutes,
      percentage,
      isEmpty: minutes === 0
    };
  });

  return {
    rows,
    totalMinutes,
    hasAnyMinutes: totalMinutes > 0
  };
};
