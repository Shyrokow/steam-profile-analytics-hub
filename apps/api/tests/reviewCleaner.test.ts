import { describe, expect, it } from "vitest";
import { cleanHtml, normalizeReview } from "../src/parsers/reviewCleaner.js";

describe("reviewCleaner", () => {
  it("strips HTML tags and decodes entities", () => {
    expect(cleanHtml("<b>Great</b> &amp; &quot;epic&quot; game&trade;")).toBe(
      'Great & "epic" game™',
    );
  });

  it("removes BB-codes and URLs while preserving readable Russian/English text", () => {
    const raw =
      "[h1]Шедевр![/h1] [b]Очень[/b] крутая ролевая игра с [spoiler]неожиданным финалом[/spoiler], подробнее https://example.com/guide";
    const cleaned = normalizeReview(raw);
    expect(cleaned).toBe("Шедевр! Очень крутая ролевая игра с неожиданным финалом , подробнее");
  });

  it("rejects ASCII art and checkbox-template spam reviews", () => {
    expect(normalizeReview("☐ Bad\n☑ Good\n██████▓▓▓░░░")).toBeNull();
    expect(normalizeReview("10/10")).toBeNull();
  });

  it("truncates overly long reviews cleanly within 320 characters", () => {
    const longText =
      "Это потрясающая игра с глубокой боевой системой и огромным открытым миром. ".repeat(8);
    const cleaned = normalizeReview(longText);
    expect(cleaned).not.toBeNull();
    expect((cleaned ?? "").length).toBeLessThanOrEqual(320);
    expect(cleaned?.endsWith(".")).toBe(true);
  });
});
