import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseMoreLikeHtml, slugToTitle } from "../src/parsers/moreLikeParser.js";

const fixtureHtml = readFileSync(
  resolve(import.meta.dirname, "fixtures/moreLike.html"),
  "utf-8",
);

describe("moreLikeParser", () => {
  it("converts URL slugs to readable game titles", () => {
    expect(slugToTitle("ELDEN_RING")).toBe("ELDEN RING");
    expect(slugToTitle("Lies_of_P")).toBe("Lies of P");
    expect(slugToTitle("")).toBe("");
  });

  it("extracts unique recommended games and excludes source appid", () => {
    const items = parseMoreLikeHtml(1245620, fixtureHtml);
    expect(items).toHaveLength(3);
    expect(items.map((x) => x.appid)).toEqual([814380, 374320, 1627720]);
    expect(items[0]?.name).toBe("Sekiro Shadows Die Twice GOTY Edition");
    expect(items[2]?.name).toBe("Lies of P");
  });

  it("falls back to /app/{id}/{Slug} links when data-ds-appid is absent", () => {
    const fallbackHtml = `
      <a href="https://store.steampowered.com/app/292030/The_Witcher_3_Wild_Hunt/">W3</a>
      <a href="https://store.steampowered.com/app/1091500/Cyberpunk_2077/">CP</a>
    `;
    const items = parseMoreLikeHtml(999, fallbackHtml);
    expect(items).toEqual([
      { appid: 292030, name: "The Witcher 3 Wild Hunt" },
      { appid: 1091500, name: "Cyberpunk 2077" },
    ]);
  });
});
