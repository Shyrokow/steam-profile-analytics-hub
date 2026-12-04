import type { TierRank } from "../types/profile.js";

export const GENRE_PALETTE = {
  "CRPG / Классические RPG": "#38BDF8",
  "Action RPG": "#0EA5E9",
  "JRPG": "#F472B6",
  "Souls-like": "#FACC15",
  "MMORPG": "#60A5FA",
  "Глобальные стратегии (4X)": "#A855F7",
  "Тактические стратегии": "#C084FC",
  "RTS (Реальное время)": "#9333EA",
  "Градостроительные и колонии": "#8B5CF6",
  "MOBA": "#F43F5E",
  "Сетевые и такт. шутеры": "#FB923C",
  "Сюжетные и лутер-шутеры": "#F97316",
  "Иммерсив-симы": "#EAB308",
  "Выживание и крафт": "#34D399",
  "Песочницы (Sandbox)": "#10B981",
  "Экшен и приключения": "#2DD4BF",
  "Слэшеры и файтинги": "#14B8A6",
  "Стелс-экшен": "#06B6D4",
  "Метроидвании и платформеры": "#22D3EE",
  "Рогалики и карточные": "#FB7185",
  "Хорроры": "#E2E8F0",
  "Визуальные новеллы и сюжет": "#818CF8",
  "Симуляторы и менеджмент": "#4ADE80",
  "Головоломки, пати и софт": "#94A3B8",
} as const;

export type GenreName = keyof typeof GENRE_PALETTE;

export const TAG_RULES: Record<GenreName, Record<string, number>> = {
  "MOBA": { "moba": 5.0, "hero shooter": 1.2 },
  "Souls-like": { "souls-like": 5.5, "soulslike": 5.5 },
  "JRPG": { "jrpg": 4.8, "anime": 0.6, "turn-based combat": 0.7, "party-based rpg": 0.5 },
  "MMORPG": { "mmorpg": 5.0, "massively multiplayer": 2.5 },
  "CRPG / Классические RPG": {
    "crpg": 5.2, "isometric": 1.8, "party-based rpg": 2.4,
    "turn-based rpg": 2.2, "dungeons & dragons": 2.2, "choices matter": 0.8,
  },
  "Action RPG": { "action rpg": 3.8, "open world": 0.6, "rpg": 1.5, "loot": 0.8, "medieval": 0.3 },
  "Глобальные стратегии (4X)": {
    "grand strategy": 5.2, "4x": 5.0, "historical": 0.8, "diplomacy": 1.8, "political": 1.2,
  },
  "Тактические стратегии": {
    "turn-based tactics": 4.8, "tactical rpg": 4.8, "strategy rpg": 4.5,
    "turn-based strategy": 3.5, "hex grid": 2.0, "wargame": 2.0,
  },
  "RTS (Реальное время)": {
    "rts": 5.0, "real-time tactics": 4.5, "real time tactics": 4.5, "base building": 1.0, "military": 0.5,
  },
  "Градостроительные и колонии": {
    "city builder": 5.0, "colony sim": 5.0, "resource management": 1.8, "economy": 1.2,
  },
  "Иммерсив-симы": { "immersive sim": 5.2, "first-person": 0.4 },
  "Сетевые и такт. шутеры": {
    "tactical": 1.8, "competitive": 2.2, "pvp": 1.6, "fps": 1.8,
    "military": 1.5, "vehicular combat": 3.5, "tanks": 3.5, "arena shooter": 3.0,
  },
  "Сюжетные и лутер-шутеры": {
    "looter shooter": 4.8, "boomer shooter": 4.5, "shooter": 2.2, "fps": 1.6, "co-op": 0.8, "zombies": 1.0,
  },
  "Выживание и крафт": {
    "open world survival craft": 4.8, "survival": 3.2, "crafting": 1.8, "base building": 1.4,
  },
  "Песочницы (Sandbox)": { "sandbox": 4.0, "physics": 1.6, "moddable": 1.4, "building": 1.4 },
  "Слэшеры и файтинги": {
    "hack and slash": 4.2, "character action game": 4.8, "beat 'em up": 4.2, "fighting": 4.5, "2d fighter": 4.5,
  },
  "Стелс-экшен": { "stealth": 4.5, "assassin": 3.5 },
  "Метроидвании и платформеры": {
    "metroidvania": 5.0, "platformer": 3.8, "2d platformer": 4.2, "3d platformer": 4.2, "precision platformer": 4.5,
  },
  "Рогалики и карточные": {
    "roguelike": 4.5, "roguelite": 4.5, "action roguelike": 4.8,
    "deckbuilding": 4.8, "card battler": 4.5, "bullet heaven": 4.8,
  },
  "Хорроры": { "horror": 4.2, "psychological horror": 4.6, "survival horror": 4.8 },
  "Визуальные новеллы и сюжет": {
    "visual novel": 5.2, "interactive fiction": 4.8, "point & click": 3.8, "walking simulator": 4.2, "story rich": 0.9,
  },
  "Симуляторы и менеджмент": {
    "management": 3.2, "automation": 4.5, "farming sim": 4.6, "life sim": 4.0,
    "driving": 3.5, "racing": 4.0, "sports": 4.0, "simulation": 2.2,
  },
  "Экшен и приключения": {
    "action-adventure": 3.8, "adventure": 1.8, "third person": 0.8, "action": 1.4, "exploration": 1.0,
  },
  "Головоломки, пати и софт": {
    "utilities": 5.5, "software": 5.5, "puzzle": 3.8, "party game": 4.2, "tabletop": 3.5, "casual": 2.0, "nsfw": 2.5,
  },
};

export function classifyGenre(
  tagsObj?: Record<string, number> | null,
  storeGenres?: readonly string[] | null,
): GenreName {
  const genreNames = Object.keys(GENRE_PALETTE) as GenreName[];
  const scores = Object.fromEntries(genreNames.map((g) => [g, 0])) as Record<GenreName, number>;

  if (tagsObj && typeof tagsObj === "object") {
    const entries = Object.entries(tagsObj)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 15);

    const first = entries[0];
    if (first) {
      const maxW = Math.max(Number(first[1]) || 1, 1);
      entries.forEach(([tagName, w], rankIdx) => {
        const t = tagName.toLowerCase().trim();
        const normW = (0.55 + 0.45 * ((Number(w) || 0) / maxW)) * (1 / (1 + 0.1 * rankIdx));
        for (const gName of genreNames) {
          const weight = TAG_RULES[gName][t];
          if (weight) scores[gName] += weight * normW;
        }
      });
    }
  }

  for (const sg of storeGenres ?? []) {
    const s = sg.toLowerCase().trim();
    if (s === "rpg") scores["Action RPG"] += 0.9;
    else if (s === "strategy") scores["Тактические стратегии"] += 0.9;
    else if (s === "simulation" || s === "racing" || s === "sports") scores["Симуляторы и менеджмент"] += 1.5;
    else if (s === "casual" || s === "utilities") scores["Головоломки, пати и софт"] += 2.0;
    else if (s === "action" || s === "adventure") scores["Экшен и приключения"] += 0.7;
  }

  let best: GenreName = "Экшен и приключения";
  let bestScore = 0.05;
  for (const gName of genreNames) {
    if (scores[gName] > bestScore) {
      bestScore = scores[gName];
      best = gName;
    }
  }
  return best;
}

export function assignTier(mins: number): TierRank {
  if (mins <= 0) return "F";
  const hours = mins / 60;
  if (hours >= 100) return "S";
  if (hours >= 40) return "A";
  if (hours >= 15) return "B";
  if (hours >= 5) return "C";
  if (hours >= 1) return "D";
  return "E";
}

export function generateChemicalSymbols(names: readonly string[]): string[] {
  const used = new Set<string>();
  const vowels = new Set(["a", "e", "i", "o", "u", "y"]);
  const stop = new Set(["the", "of", "and", "in", "to", "a", "an", "for", "with", "on", "at", "by", "from"]);
  const noise = /\b(enhanced|remastered|definitive|ultimate|complete|special|goty|edition|classic|pcr|ru|rhcp)\b/gi;

  return names.map((raw) => {
    const cleaned = String(raw || "").replace(/['’](s|t|re|ve|ll|d)\b/gi, "").replace(noise, " ");
    const tokens = cleaned.match(/[A-Za-z]+/g) ?? [];
    const sig = tokens.filter((w) => !stop.has(w.toLowerCase()));
    const list = sig.length > 0 ? sig : (tokens.length > 0 ? tokens : ["Game"]);
    const w1 = list[0] ?? "Game";
    const firstChar = (w1[0] ?? "G").toUpperCase();
    const cands: string[] = [];

    if (list.length >= 2 && list[1]?.[0]) cands.push(firstChar + list[1][0].toLowerCase());
    if (w1.length >= 2 && w1[1]) cands.push(firstChar + w1[1].toLowerCase());
    for (let i = 2; i < list.length; i++) {
      const ch = list[i]?.[0];
      if (ch) cands.push(firstChar + ch.toLowerCase());
    }
    for (let i = 2; i < w1.length; i++) {
      const ch = w1[i];
      if (ch && !vowels.has(ch.toLowerCase())) cands.push(firstChar + ch.toLowerCase());
    }
    for (let i = 2; i < w1.length; i++) {
      const ch = w1[i];
      if (ch && vowels.has(ch.toLowerCase())) cands.push(firstChar + ch.toLowerCase());
    }
    for (const ch of "abcdefghijklmnopqrstuvwxyz") cands.push(firstChar + ch);
    for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
      for (const b of "abcdefghijklmnopqrstuvwxyz") cands.push(a + b);
    }

    const chosen = cands.find((c) => !used.has(c)) ?? "Gm";
    used.add(chosen);
    return chosen;
  });
}
