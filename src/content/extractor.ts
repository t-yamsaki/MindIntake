import type { ContentFeatures } from "../shared/types";
import { isExcludedPage } from "../core/privacy/excludedPages";

const PRIVATE_X_REGIONS = [
  '[data-testid="DMDrawer"]',
  '[data-testid="DmActivityContainer"]',
  '[data-testid="DMConversation"]',
  '[data-testid="messageEntry"]',
  '[data-testid="conversation"]',
  '[role="dialog"]'
].join(",");

const MAX_TEXT_SNIPPET_LENGTH = 500;
const MAX_AI_SEGMENTS = 6;
const MIN_USEFUL_TEXT_LENGTH = 24;
const UI_ONLY_TEXT_PATTERNS = [
  "sign in",
  "log in",
  "share",
  "copy link",
  "new chat",
  "send message",
  "google apps",
  "skip navigation",
  "ログイン",
  "共有",
  "コピー",
  "新しいチャット",
  "送信"
];

const getDomainFromUrl = (url: string): string => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
};

const detectBuiltInSiteType = (url: string): ContentFeatures["siteType"] => {
  const domain = getDomainFromUrl(url).replace(/^www\./, "").toLowerCase();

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

const getMetaContent = (selector: string): string =>
  document.querySelector<HTMLMetaElement>(selector)?.content.trim() ?? "";

export const normalizeExtractedText = (text: string, maxLength = MAX_TEXT_SNIPPET_LENGTH): string =>
  text.replace(/\s+/g, " ").trim().slice(0, maxLength);

export const isUsefulExtractedText = (text: string): boolean => {
  const normalized = normalizeExtractedText(text).toLowerCase();

  if (normalized.length < MIN_USEFUL_TEXT_LENGTH) {
    return false;
  }

  return !UI_ONLY_TEXT_PATTERNS.some((pattern) => normalized === pattern);
};

const removeUnsafeOrNoisyNodes = (element: Element): void => {
  element
    .querySelectorAll(
      [
        "input",
        "textarea",
        "select",
        "button",
        "script",
        "style",
        "nav",
        "aside",
        "form",
        '[contenteditable="true"]',
        '[role="textbox"]',
        '[aria-live="polite"]',
        PRIVATE_X_REGIONS
      ].join(",")
    )
    .forEach((node) => node.remove());
};

const getSafeElementText = (element: Element): string => {
  const clone = element.cloneNode(true) as Element;
  removeUnsafeOrNoisyNodes(clone);
  return normalizeExtractedText(clone.textContent ?? "");
};

const uniqueUsefulTexts = (texts: string[]): string[] =>
  texts
    .map((text) => normalizeExtractedText(text))
    .filter(isUsefulExtractedText)
    .filter((text, index, values) => values.indexOf(text) === index);

const queryTexts = (selectors: string[]): string[] =>
  uniqueUsefulTexts(
    selectors.flatMap((selector) =>
      Array.from(document.querySelectorAll(selector))
        .filter((element) => !element.closest(PRIVATE_X_REGIONS))
        .map((element) => getSafeElementText(element))
    )
  );

const getVisibleTextSnippet = (): string => {
  if (!document.body) {
    return "";
  }

  return getSafeElementText(document.body);
};

const joinSnippetParts = (parts: string[]): string =>
  normalizeExtractedText(uniqueUsefulTexts(parts).join(" "));

const getArticleSnippet = (title: string, description: string): string => {
  const articleTexts = queryTexts([
    "article [itemprop='articleBody']",
    "[itemprop='articleBody']",
    "article",
    "[role='article']",
    ".article-body",
    ".post-content",
    ".entry-content",
    "main"
  ]);

  return joinSnippetParts([title, ...articleTexts.slice(0, 2), description]);
};

const getXSnippet = (): string =>
  joinSnippetParts(queryTexts([
    "article[data-testid='tweet'] [data-testid='tweetText']"
  ]).slice(0, 4));

const getYoutubeSnippet = (title: string, description: string): string =>
  joinSnippetParts([
    title,
    ...queryTexts([
      "h1 yt-formatted-string",
      "h1.ytd-watch-metadata",
      "#title h1",
      "#description-inline-expander",
      "#description",
      "ytd-text-inline-expander"
    ]).slice(0, 3),
    description
  ]);

const getAiConversationCandidates = (domain: string): Element[] => {
  const selectors =
    domain === "gemini.google.com"
      ? [
          "message-content",
          "[data-test-id='user-query']",
          "[data-response-index]",
          ".query-text",
          ".model-response-text",
          "article"
        ]
      : [
          "[data-message-author-role='user']",
          "[data-message-author-role='assistant']",
          "[data-testid^='conversation-turn']",
          "article"
        ];

  const candidates = selectors.flatMap((selector) => Array.from(document.querySelectorAll(selector)));
  return [...new Set(candidates)];
};

const getAiConversationTitle = (): string => {
  const [conversationTitle] = queryTexts([
    "[data-testid='conversation-title']",
    "[data-test-id='conversation-title']",
    ".conversation-title",
    "h1"
  ]);

  return conversationTitle ?? "";
};

const getAiConversationSnippet = (domain: string, title: string): string => {
  const segments = getAiConversationCandidates(domain)
    .map((element) => getSafeElementText(element))
    .filter(isUsefulExtractedText)
    .filter((text, index, values) => values.indexOf(text) === index)
    .slice(0, MAX_AI_SEGMENTS);

  if (segments.length === 0) {
    return joinSnippetParts([title, getAiConversationTitle(), getVisibleTextSnippet()]);
  }

  return joinSnippetParts([title, getAiConversationTitle(), ...segments]);
};

const getBestTextSnippet = (
  siteType: ContentFeatures["siteType"],
  domain: string,
  title: string,
  description: string
): string => {
  // X metadata and body fallback may contain private chat previews. Read only
  // public tweet text, and return nothing when that allowlist is absent.
  if (siteType === "x") return getXSnippet();
  const normalizedDomain = domain.replace(/^www\./, "").toLowerCase();
  const snippetBySite = {
    ai: () => getAiConversationSnippet(normalizedDomain, title),
    youtube: () => getYoutubeSnippet(title, description),
    x: () => getXSnippet(),
    news: () => getArticleSnippet(title, description),
    other: () => getArticleSnippet(title, description)
  } satisfies Record<ContentFeatures["siteType"], () => string>;
  const preferredSnippet = snippetBySite[siteType]();

  return (
    (isUsefulExtractedText(preferredSnippet) ? preferredSnippet : "") ||
    (isUsefulExtractedText(description) ? description : "") ||
    (isUsefulExtractedText(title) ? title : "") ||
    getVisibleTextSnippet()
  );
};

export const extractContentFeatures = (): ContentFeatures | undefined => {
  const url = window.location.href;
  if (isExcludedPage(url)) return undefined;
  const domain = getDomainFromUrl(url);
  const siteType = detectBuiltInSiteType(url);
  const title = siteType === "x" ? "" : document.title.trim();
  const description = siteType === "x"
    ? ""
    : getMetaContent('meta[name="description"]') ||
      getMetaContent('meta[property="og:description"]');
  const textSnippet = getBestTextSnippet(siteType, domain, title, description);
  if (siteType === "x" && !textSnippet) return undefined;

  return {
    url,
    domain,
    siteType,
    title,
    textSnippet,
    pageType: siteType === "x"
      ? undefined
      : document.querySelector('meta[property="og:type"]')?.getAttribute("content") ?? undefined
  };
};
