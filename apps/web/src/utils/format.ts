import type { RegionConfig } from "@steam-hub/shared";

export function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function fmtNum(n: number, dec: number): string {
  return Number(n).toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function fmtMoney(v: number | null | undefined, reg: RegionConfig, forceInt = false): string {
  const num = Number(v ?? 0);
  const dec = forceInt ? 0 : num >= 100 ? 0 : 2;
  const str = fmtNum(num, dec);
  return reg.prefix ? `${reg.symbol}${str}` : `${str} ${reg.symbol}`;
}

export function formatPlaytime(mins: number): string {
  if (!mins || mins <= 0) return "Не запускалась";
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m} мин`;
  return m === 0 ? `${h} ч` : `${h} ч ${m} мин`;
}

export function headerUrl(appid: number): string {
  return `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`;
}

export function coverUrls(appid: number): string[] {
  return [
    `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/library_600x900.jpg`,
    `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`,
    `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`,
  ];
}

export function attachCoverFallback(imgEl: HTMLImageElement, urls: readonly string[]): void {
  let idx = 0;
  imgEl.src = urls[0] ?? "";
  imgEl.onerror = () => {
    idx++;
    if (idx < urls.length && urls[idx]) imgEl.src = urls[idx]!;
    else imgEl.style.display = "none";
  };
}
