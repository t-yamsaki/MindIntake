import type { SiteType } from "../../shared/types";

export type SiteRule = {
  siteType: SiteType;
  description: string;
};

export const siteRules: SiteRule[] = [
  {
    siteType: "x",
    description: "X / Twitter built-in tracking target"
  },
  {
    siteType: "youtube",
    description: "YouTube built-in tracking target"
  },
  {
    siteType: "news",
    description: "User-registered news domains only"
  }
];
