/** Exclude whole private-message pages before reading any page content. */
export const isExcludedPage = (value: string): boolean => {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (host !== "x.com" && host !== "twitter.com") return false;
    const pathname = decodeURIComponent(url.pathname).toLowerCase();
    return /^\/(?:messages|i\/(?:chat|messages))(?:\/|$)/.test(pathname);
  } catch {
    // A malformed URL must never become an extraction target.
    return true;
  }
};
