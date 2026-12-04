export interface ParsedMoreLikeItem {
  appid: number;
  name: string;
}

export function slugToTitle(slug?: string | null): string {
  if (!slug) return "";
  try {
    return decodeURIComponent(slug).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  } catch {
    return String(slug).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  }
}

export function parseMoreLikeHtml(sourceAppid: number, html: string): ParsedMoreLikeItem[] {
  if (!html) return [];

  const slugNames = new Map<number, string>();
  const reSlug = /store\.steampowered\.com\/app\/(\d+)\/([^/"'?#<>]+)/gi;
  let ms: RegExpExecArray | null;
  while ((ms = reSlug.exec(html)) !== null) {
    const id = Number(ms[1]);
    if (id > 0 && !slugNames.has(id)) {
      const nm = slugToTitle(ms[2]);
      if (nm && !/^\d+$/.test(nm)) slugNames.set(id, nm);
    }
  }

  const items: ParsedMoreLikeItem[] = [];
  const seen = new Set<number>([sourceAppid]);
  const reId = /data-ds-appid="(\d+)"/gi;
  let m: RegExpExecArray | null;
  while ((m = reId.exec(html)) !== null) {
    const id = Number(m[1]);
    if (id > 0 && !seen.has(id)) {
      seen.add(id);
      items.push({ appid: id, name: slugNames.get(id) ?? `App ${id}` });
      if (items.length >= 22) break;
    }
  }

  if (items.length < 4) {
    for (const [id, nm] of slugNames.entries()) {
      if (!seen.has(id)) {
        seen.add(id);
        items.push({ appid: id, name: nm });
        if (items.length >= 20) break;
      }
    }
  }

  return items;
}
