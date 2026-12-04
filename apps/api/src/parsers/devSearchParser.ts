import { cleanHtml } from "./reviewCleaner.js";

export interface ParsedDevGame {
  appid: number;
  name: string;
  dev: string;
}

export interface SteamSearchJsonItem {
  logo?: string;
  name?: string;
}

export function parseDevSearchHtml(dev: string, html: string): ParsedDevGame[] {
  if (!html) return [];
  const items: ParsedDevGame[] = [];
  const seen = new Set<number>();
  const reRow = /data-ds-appid="(\d+)"[\s\S]{0,2600}?<span class="title">([\s\S]*?)<\/span>/gi;

  let m: RegExpExecArray | null;
  while ((m = reRow.exec(html)) !== null) {
    const id = Number(m[1]);
    const name = cleanHtml(m[2]);
    if (id > 0 && name && !seen.has(id)) {
      seen.add(id);
      items.push({ appid: id, name, dev });
      if (items.length >= 30) break;
    }
  }
  return items;
}

export function parseDevSearchJson(
  dev: string,
  rawItems: readonly SteamSearchJsonItem[],
): ParsedDevGame[] {
  const items: ParsedDevGame[] = [];
  const seen = new Set<number>();

  for (const it of rawItems) {
    const ml = String(it.logo ?? "").match(/\/apps\/(\d+)\//);
    const id = ml?.[1] ? Number(ml[1]) : 0;
    const name = cleanHtml(it.name);
    if (id > 0 && name && !seen.has(id)) {
      seen.add(id);
      items.push({ appid: id, name, dev });
      if (items.length >= 30) break;
    }
  }
  return items;
}
