import { describe, expect, it } from "vitest";
import { isUsefulExtractedText, normalizeExtractedText } from "../../src/content/extractor";

describe("extractor", () => {
  it("normalizes extracted text into a compact snippet", () => {
    expect(normalizeExtractedText("  ChatGPT\n\n  prompt   answer  ", 18)).toBe(
      "ChatGPT prompt ans"
    );
  });

  it("rejects empty, short, or UI-only snippets", () => {
    expect(isUsefulExtractedText("")).toBe(false);
    expect(isUsefulExtractedText("Share")).toBe(false);
    expect(isUsefulExtractedText("New chat")).toBe(false);
    expect(isUsefulExtractedText("AI会話タイトル 要約と実装方針を整理した回答です。次の改善案も含みます。")).toBe(true);
  });
});
