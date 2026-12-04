import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseDevSearchHtml, parseDevSearchJson } from "../src/parsers/devSearchParser.js";

const fixtureHtml = readFileSync(
  resolve(import.meta.dirname, "fixtures/devSearch.html"),
  "utf-8",
);

describe("devSearchParser", () => {
  it("extracts deduplicated games with decoded HTML entities from search HTML", () => {
    const items = parseDevSearchHtml("Larian Studios", fixtureHtml);
    expect(items).toEqual([
      { appid: 1086940, name: "Baldur's Gate 3", dev: "Larian Studios" },
      {
        appid: 435150,
        name: "Divinity: Original Sin 2 & Definitive Edition™",
        dev: "Larian Studios",
      },
    ]);
  });

  it("extracts games from Steam search json=1 fallback payload", () => {
    const items = parseDevSearchJson("FromSoftware", [
      {
        logo: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/capsule.jpg",
        name: "ELDEN RING",
      },
      {
        logo: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/1245620/capsule.jpg",
        name: "ELDEN RING",
      },
      {
        logo: "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/374320/capsule.jpg",
        name: "DARK SOULS&trade; III",
      },
    ]);

    expect(items).toEqual([
      { appid: 1245620, name: "ELDEN RING", dev: "FromSoftware" },
      { appid: 374320, name: "DARK SOULS™ III", dev: "FromSoftware" },
    ]);
  });
});
