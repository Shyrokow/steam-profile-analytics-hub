const WORKER_URL = "https://steam-hub-api.fan-gogle.workers.dev";
const THEME_KEY = "steam_hub_theme_v1";
const LAST_ID_KEY = "steam_hub_last_id_v1";
const REGION_KEY = "steam_hub_region_v1";
const META_CACHE_PREFIX = "steam_hub_meta_v2_";
const META_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const GAME_PRICE_CACHE_PREFIX = "steam_hub_game_prices_v2_";
const GAME_PRICE_TTL_MS = 24 * 60 * 60 * 1000;

const REGIONS = {
  ua: { id: "ua", cc: "ua", currency: "UAH", symbol: "₴",  prefix: false, rateFallback: 43.0,  label: "🇺🇦 Украина (₴)" },
  us: { id: "us", cc: "us", currency: "USD", symbol: "$",  prefix: true,  rateFallback: 1.0,   label: "🇺🇸 США ($)" },
  eu: { id: "eu", cc: "de", currency: "EUR", symbol: "€",  prefix: false, rateFallback: 0.92,  label: "🇪🇺 Европа (€)" },
  pl: { id: "pl", cc: "pl", currency: "PLN", symbol: "zł", prefix: false, rateFallback: 4.0,   label: "🇵🇱 Польша (zł)" },
  kz: { id: "kz", cc: "kz", currency: "KZT", symbol: "₸",  prefix: false, rateFallback: 495.0, label: "🇰🇿 Казахстан (₸)" },
};

const GENRE_PALETTE = {
  "CRPG / Классические RPG":      "#38BDF8",
  "Action RPG":                   "#0EA5E9",
  "JRPG":                         "#F472B6",
  "Souls-like":                   "#FACC15",
  "MMORPG":                       "#60A5FA",
  "Глобальные стратегии (4X)":    "#A855F7",
  "Тактические стратегии":        "#C084FC",
  "RTS (Реальное время)":         "#9333EA",
  "Градостроительные и колонии":  "#8B5CF6",
  "MOBA":                         "#F43F5E",
  "Сетевые и такт. шутеры":       "#FB923C",
  "Сюжетные и лутер-шутеры":      "#F97316",
  "Иммерсив-симы":                "#EAB308",
  "Выживание и крафт":            "#34D399",
  "Песочницы (Sandbox)":          "#10B981",
  "Экшен и приключения":          "#2DD4BF",
  "Слэшеры и файтинги":           "#14B8A6",
  "Стелс-экшен":                  "#06B6D4",
  "Метроидвании и платформеры":   "#22D3EE",
  "Рогалики и карточные":         "#FB7185",
  "Хорроры":                      "#E2E8F0",
  "Визуальные новеллы и сюжет":   "#818CF8",
  "Симуляторы и менеджмент":      "#4ADE80",
  "Головоломки, пати и софт":     "#94A3B8",
};

const TAG_RULES = {
  "MOBA":                        { "moba": 5.0, "hero shooter": 1.2 },
  "Souls-like":                  { "souls-like": 5.5, "soulslike": 5.5 },
  "JRPG":                        { "jrpg": 4.8, "anime": 0.6, "turn-based combat": 0.7, "party-based rpg": 0.5 },
  "MMORPG":                      { "mmorpg": 5.0, "massively multiplayer": 2.5 },
  "CRPG / Классические RPG":     { "crpg": 5.2, "isometric": 1.8, "party-based rpg": 2.4, "turn-based rpg": 2.2, "dungeons & dragons": 2.2, "choices matter": 0.8 },
  "Action RPG":                  { "action rpg": 3.8, "open world": 0.6, "rpg": 1.5, "loot": 0.8, "medieval": 0.3 },
  "Глобальные стратегии (4X)":   { "grand strategy": 5.2, "4x": 5.0, "historical": 0.8, "diplomacy": 1.8, "political": 1.2 },
  "Тактические стратегии":       { "turn-based tactics": 4.8, "tactical rpg": 4.8, "strategy rpg": 4.5, "turn-based strategy": 3.5, "hex grid": 2.0, "wargame": 2.0 },
  "RTS (Реальное время)":        { "rts": 5.0, "real-time tactics": 4.5, "real time tactics": 4.5, "base building": 1.0, "military": 0.5 },
  "Градостроительные и колонии": { "city builder": 5.0, "colony sim": 5.0, "resource management": 1.8, "economy": 1.2 },
  "Иммерсив-симы":               { "immersive sim": 5.2, "first-person": 0.4 },
  "Сетевые и такт. шутеры":      { "tactical": 1.8, "competitive": 2.2, "pvp": 1.6, "fps": 1.8, "military": 1.5, "vehicular combat": 3.5, "tanks": 3.5, "arena shooter": 3.0 },
  "Сюжетные и лутер-шутеры":     { "looter shooter": 4.8, "boomer shooter": 4.5, "shooter": 2.2, "fps": 1.6, "co-op": 0.8, "zombies": 1.0 },
  "Выживание и крафт":           { "open world survival craft": 4.8, "survival": 3.2, "crafting": 1.8, "base building": 1.4 },
  "Песочницы (Sandbox)":         { "sandbox": 4.0, "physics": 1.6, "moddable": 1.4, "building": 1.4 },
  "Слэшеры и файтинги":          { "hack and slash": 4.2, "character action game": 4.8, "beat 'em up": 4.2, "fighting": 4.5, "2d fighter": 4.5 },
  "Стелс-экшен":                 { "stealth": 4.5, "assassin": 3.5 },
  "Метроидвании и платформеры":  { "metroidvania": 5.0, "platformer": 3.8, "2d platformer": 4.2, "3d platformer": 4.2, "precision platformer": 4.5 },
  "Рогалики и карточные":        { "roguelike": 4.5, "roguelite": 4.5, "action roguelike": 4.8, "deckbuilding": 4.8, "card battler": 4.5, "bullet heaven": 4.8 },
  "Хорроры":                     { "horror": 4.2, "psychological horror": 4.6, "survival horror": 4.8 },
  "Визуальные новеллы и сюжет":  { "visual novel": 5.2, "interactive fiction": 4.8, "point & click": 3.8, "walking simulator": 4.2, "story rich": 0.9 },
  "Симуляторы и менеджмент":     { "management": 3.2, "automation": 4.5, "farming sim": 4.6, "life sim": 4.0, "driving": 3.5, "racing": 4.0, "sports": 4.0, "simulation": 2.2 },
  "Экшен и приключения":         { "action-adventure": 3.8, "adventure": 1.8, "third person": 0.8, "action": 1.4, "exploration": 1.0 },
  "Головоломки, пати и софт":    { "utilities": 5.5, "software": 5.5, "puzzle": 3.8, "party game": 4.2, "tabletop": 3.5, "casual": 2.0, "nsfw": 2.5 },
};

function classifyGenre(tagsObj, storeGenres) {
  const scores = {};
  Object.keys(GENRE_PALETTE).forEach(g => { scores[g] = 0; });

  if (tagsObj && typeof tagsObj === "object") {
    const entries = Object.entries(tagsObj).sort((a, b) => b[1] - a[1]).slice(0, 15);
    if (entries.length) {
      const maxW = Math.max(Number(entries[0][1]) || 1, 1);
      entries.forEach(([tagName, w], rankIdx) => {
        const t = String(tagName).toLowerCase().trim();
        const normW = (0.55 + 0.45 * ((Number(w) || 0) / maxW)) * (1 / (1 + 0.10 * rankIdx));
        for (const [gName, rMap] of Object.entries(TAG_RULES)) {
          if (rMap[t]) scores[gName] += rMap[t] * normW;
        }
      });
    }
  }
  (storeGenres || []).forEach(sg => {
    const s = String(sg).toLowerCase().trim();
    if (s === "rpg") scores["Action RPG"] += 0.9;
    else if (s === "strategy") scores["Тактические стратегии"] += 0.9;
    else if (s === "simulation" || s === "racing" || s === "sports") scores["Симуляторы и менеджмент"] += 1.5;
    else if (s === "casual" || s === "utilities") scores["Головоломки, пати и софт"] += 2.0;
    else if (s === "action" || s === "adventure") scores["Экшен и приключения"] += 0.7;
  });

  let best = "Экшен и приключения", bestSc = 0.05;
  for (const [gName, sc] of Object.entries(scores)) {
    if (sc > bestSc) { bestSc = sc; best = gName; }
  }
  return best;
}

function generateChemicalSymbols(names) {
  const used = new Set();
  const vowels = new Set(["a", "e", "i", "o", "u", "y"]);
  const stop = new Set(["the", "of", "and", "in", "to", "a", "an", "for", "with", "on", "at", "by", "from"]);
  const noise = /\b(enhanced|remastered|definitive|ultimate|complete|special|goty|edition|classic|pcr|ru|rhcp)\b/gi;

  return names.map(raw => {
    const cleaned = String(raw || "").replace(/['’](s|t|re|ve|ll|d)\b/gi, "").replace(noise, " ");
    const tokens = cleaned.match(/[A-Za-z]+/g) || [];
    const sig = tokens.filter(w => !stop.has(w.toLowerCase()));
    const list = sig.length ? sig : (tokens.length ? tokens : ["Game"]);
    const w1 = list[0];
    const cands = [];
    if (list.length >= 2) cands.push(w1[0].toUpperCase() + list[1][0].toLowerCase());
    if (w1.length >= 2) cands.push(w1[0].toUpperCase() + w1[1].toLowerCase());
    for (let i = 2; i < list.length; i++) cands.push(w1[0].toUpperCase() + list[i][0].toLowerCase());
    for (let i = 2; i < w1.length; i++) if (!vowels.has(w1[i].toLowerCase())) cands.push(w1[0].toUpperCase() + w1[i].toLowerCase());
    for (let i = 2; i < w1.length; i++) if (vowels.has(w1[i].toLowerCase())) cands.push(w1[0].toUpperCase() + w1[i].toLowerCase());
    for (const ch of "abcdefghijklmnopqrstuvwxyz") cands.push(w1[0].toUpperCase() + ch);
    for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") for (const b of "abcdefghijklmnopqrstuvwxyz") cands.push(a + b);

    const chosen = cands.find(c => !used.has(c)) || "Gm";
    used.add(chosen);
    return chosen;
  });
}

function assignTier(mins) {
  if (mins <= 0) return "F";
  const h = mins / 60;
  if (h >= 100) return "S";
  if (h >= 40)  return "A";
  if (h >= 15)  return "B";
  if (h >= 5)   return "C";
  if (h >= 1)   return "D";
  return "E";
}

function formatPlaytime(mins) {
  if (!mins || mins <= 0) return "Не запускалась";
  const h = Math.floor(mins / 60), m = mins % 60;
  if (h === 0) return `${m} мин`;
  return m === 0 ? `${h} ч` : `${h} ч ${m} мин`;
}

function esc(s) {
  return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function fmtNum(n, dec) {
  return Number(n).toFixed(dec).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}
function headerUrl(appid) {
  return `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`;
}
function coverUrls(appid) {
  return [
    `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/library_600x900.jpg`,
    `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appid}/header.jpg`,
    `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`
  ];
}
function attachCoverFallback(imgEl, urls) {
  let idx = 0;
  imgEl.src = urls[0];
  imgEl.onerror = () => {
    idx++;
    if (idx < urls.length) imgEl.src = urls[idx];
    else imgEl.style.display = "none";
  };
}

// ==================== GLOBAL STEAMHUB CONTROLLER ====================
const views = {};
let mountedViewId = null;
let loadSessionId = 0;
let priceSessionId = 0;
const reviewsCache = new Map();
const achCache = new Map();
const badgesCache = new Map();
const invCache = new Map();
const pricesCache = new Map();
const itemPriceCache = new Map();
const moreLikeCache = new Map();
const tagGamesCache = new Map();
const devGamesCache = new Map();
const wishlistCache = new Map();

const state = {
  steamId: "",
  nickname: "",
  avatarUrl: "",
  timecreated: 0,
  region: "ua",
  games: [],
  genres: [],
  isCrt: true,
  activeTab: "infographic",
  metaLoaded: 0,
  metaTotal: 0,
  loading: false,
};

function getRegion() {
  return REGIONS[state.region] || REGIONS.ua;
}

function fmtMoney(v, forceInt = false, regionOverride = null) {
  const reg = regionOverride || getRegion();
  const num = Number(v || 0);
  const dec = forceInt ? 0 : (num >= 100 ? 0 : 2);
  const str = fmtNum(num, dec);
  return reg.prefix ? `${reg.symbol}${str}` : `${str} ${reg.symbol}`;
}

function recomputeGenres() {
  const map = new Map();
  let totalH = 0;
  state.games.forEach(g => {
    totalH += g.hours;
    if (!map.has(g.genre)) {
      map.set(g.genre, { name: g.genre, color: g.color, hours: 0, total: 0, played: 0, unplayed: 0 });
    }
    const rec = map.get(g.genre);
    rec.hours += g.hours;
    rec.total += 1;
    if (g.mins > 0) rec.played += 1;
    else rec.unplayed += 1;
  });
  state.genres = Array.from(map.values())
    .map(r => ({
      ...r,
      hours: Math.round(r.hours * 10) / 10,
      pct: totalH > 0 ? Math.round((r.hours / totalH) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.hours - a.hours);
}

function showError(msg) {
  const el = document.getElementById("errorBanner");
  if (!msg) { el.classList.add("hidden"); el.textContent = ""; return; }
  el.textContent = `⚠️ ${msg}`;
  el.classList.remove("hidden");
}

function updateStatus(text, pct) {
  const bar = document.getElementById("statusBar");
  if (!text) { bar.classList.add("hidden"); return; }
  bar.classList.remove("hidden");
  document.getElementById("statusText").textContent = text;
  document.getElementById("statusFill").style.width = `${Math.max(0, Math.min(100, pct))}%`;
}

function updateHeaderProfile() {
  const titleEl = document.getElementById("hubTitle");
  const avEl = document.getElementById("hubAvatar");
  const shareBtn = document.getElementById("btnShareLink");
  if (!state.steamId) {
    titleEl.textContent = "Steam Analytics";
    avEl.textContent = "S";
    shareBtn.classList.add("hidden");
    return;
  }
  titleEl.textContent = state.nickname;
  shareBtn.classList.remove("hidden");
  const initial = (state.nickname.trim().slice(0, 1) || "S").toUpperCase();
  avEl.textContent = initial;
  if (state.avatarUrl) {
    const img = new Image();
    img.src = state.avatarUrl;
    img.alt = state.nickname;
    img.onload = () => { avEl.innerHTML = ""; avEl.appendChild(img); };
  }
}

function readMetaCache(appid) {
  try {
    const raw = localStorage.getItem(META_CACHE_PREFIX + appid);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (Date.now() - (obj._ts || 0) > META_TTL_MS) return null;
    return obj;
  } catch (_) { return null; }
}

function writeMetaCache(appid, meta) {
  try {
    localStorage.setItem(META_CACHE_PREFIX + appid, JSON.stringify({ ...meta, _ts: Date.now() }));
  } catch (_) {}
}

function readGamePriceCache(cc) {
  try {
    const raw = localStorage.getItem(GAME_PRICE_CACHE_PREFIX + cc);
    if (!raw) return {};
    const obj = JSON.parse(raw);
    if (Date.now() - (obj._ts || 0) > GAME_PRICE_TTL_MS || !obj.map) return {};
    return obj.map;
  } catch (_) { return {}; }
}

function writeGamePriceCache(cc, map) {
  try {
    localStorage.setItem(GAME_PRICE_CACHE_PREFIX + cc, JSON.stringify({ map, _ts: Date.now() }));
  } catch (_) {}
}

function applyBatchPriceToGame(g, bp) {
  if (!bp) return;
  const init = Number(bp.initial || bp.final || 0);
  const fin = Number(bp.final || 0);
  g.priceInitial = init;
  g.priceFinal = fin;
  g.price = fin;
  g.priceStatus = (init > 0 || fin > 0) ? "Платная" : "Бесплатно";
  g.batchPriceDone = true;
}

function applyMetaToGame(g, meta) {
  if (!meta) return;
  const genre = classifyGenre(meta.tags, meta.storeGenres);
  g.genre = genre;
  g.color = GENRE_PALETTE[genre] || "#38BDF8";
  if (meta.tags && typeof meta.tags === "object") {
    g.tagsObj = meta.tags;
    g.tags = Object.entries(meta.tags).sort((a, b) => b[1] - a[1]).slice(0, 10).map(x => x[0]);
  }
  if (meta.desc) g.desc = meta.desc;
  const metaCc = meta.cc || "ua";
  if (!g.batchPriceDone && metaCc === getRegion().cc && meta.price !== null && meta.price !== undefined) {
    g.price = meta.price;
    if (meta.priceStatus) g.priceStatus = meta.priceStatus;
  }
  if (meta.dev) g.dev = meta.dev;
  if (meta.year) g.year = meta.year;
  if (Array.isArray(meta.shots) && meta.shots.length) g.shots = meta.shots;
  if (typeof meta.avgMins === "number") g.avgMins = meta.avgMins;
  if (typeof meta.medMins === "number") g.medMins = meta.medMins;
  if (meta.owners) g.owners = meta.owners;
  if (meta.rating != null && g.rating == null) g.rating = meta.rating;
  g.metaDone = true;
}

async function fetchAppMeta(appid) {
  const id = Number(appid);
  const cached = readMetaCache(id);
  const gm = state.games.find(g => g.appid === id);
  if (cached) {
    if (gm) applyMetaToGame(gm, cached);
    return cached;
  }
  try {
    const r = await fetch(`${WORKER_URL}/api/appmeta?appid=${id}&cc=${getRegion().cc}&v=3`);
    if (r.ok) {
      const meta = await r.json();
      writeMetaCache(id, meta);
      if (gm) applyMetaToGame(gm, meta);
      return meta;
    }
  } catch (_) {}
  return null;
}

async function enrichAllGamePricesInBackground(sessionId) {
  const myPriceSess = ++priceSessionId;
  const cc = getRegion().cc;
  const priceMap = readGamePriceCache(cc);
  const missing = [];
  let appliedFromCache = 0;

  state.games.forEach(g => {
    const bp = priceMap[String(g.appid)];
    if (bp) {
      applyBatchPriceToGame(g, bp);
      appliedFromCache++;
    } else {
      missing.push(g.appid);
    }
  });

  if (appliedFromCache > 0 && sessionId === loadSessionId && myPriceSess === priceSessionId) {
    notifyDataUpdate();
  }
  if (!missing.length) return;

  const chunks = [];
  for (let i = 0; i < missing.length; i += 50) chunks.push(missing.slice(i, i + 50));

  let cursor = 0;
  let dirty = false;
  async function worker() {
    while (cursor < chunks.length) {
      if (sessionId !== loadSessionId || myPriceSess !== priceSessionId) return;
      const batch = chunks[cursor++];
      try {
        const r = await fetch(`${WORKER_URL}/api/batchprices?appids=${batch.join(",")}&cc=${cc}`);
        if (r.ok) {
          const js = await r.json();
          if (sessionId !== loadSessionId || myPriceSess !== priceSessionId) return;
          if (js && js.prices) {
            Object.assign(priceMap, js.prices);
            dirty = true;
            state.games.forEach(g => {
              const bp = js.prices[String(g.appid)];
              if (bp) applyBatchPriceToGame(g, bp);
            });
            notifyDataUpdate();
          }
        }
      } catch (_) {}
    }
  }

  await Promise.all([worker(), worker(), worker()]);
  if (dirty) writeGamePriceCache(cc, priceMap);
  if (sessionId === loadSessionId && myPriceSess === priceSessionId) notifyDataUpdate();
}

async function enrichMetadataInBackground(sessionId) {
  const targets = state.games.filter(g => g.mins > 0).slice(0, 60);
  state.metaTotal = targets.length;
  state.metaLoaded = 0;
  if (!targets.length) { updateStatus("", 0); return; }

  const queue = [];
  targets.forEach(g => {
    const cached = readMetaCache(g.appid);
    if (cached) {
      applyMetaToGame(g, cached);
      state.metaLoaded++;
    } else {
      queue.push(g);
    }
  });

  recomputeGenres();
  notifyDataUpdate();

  if (!queue.length) {
    updateStatus("", 100);
    return;
  }

  updateStatus(`Загрузка жанров и мировой статистики: ${state.metaLoaded} / ${state.metaTotal}`, (state.metaLoaded / state.metaTotal) * 100);

  let cursor = 0;
  async function worker() {
    while (cursor < queue.length) {
      if (sessionId !== loadSessionId) return;
      const g = queue[cursor++];
      try {
        const r = await fetch(`${WORKER_URL}/api/appmeta?appid=${g.appid}&cc=${getRegion().cc}&v=3`);
        if (r.ok) {
          const meta = await r.json();
          writeMetaCache(g.appid, meta);
          applyMetaToGame(g, meta);
        }
      } catch (_) {}
      state.metaLoaded++;
      const pct = Math.round((state.metaLoaded / state.metaTotal) * 100);
      updateStatus(`Загрузка жанров и мировой статистики: ${state.metaLoaded} / ${state.metaTotal}`, pct);
      if (state.metaLoaded % 6 === 0 || state.metaLoaded === state.metaTotal) {
        recomputeGenres();
        notifyDataUpdate();
      }
    }
  }

  await Promise.all([worker(), worker(), worker()]);
  if (sessionId === loadSessionId) {
    recomputeGenres();
    notifyDataUpdate();
    updateStatus("", 100);
  }
}

async function loadProfile(rawInput) {
  const inp = String(rawInput || "").trim();
  if (!inp) return;
  showError("");
  const btn = document.getElementById("btnLoadProfile");
  btn.disabled = true;
  state.loading = true;
  const mySession = ++loadSessionId;
  updateStatus("Подключаюсь к Steam Web API через Cloudflare Worker...", 18);

  try {
    const r = await fetch(`${WORKER_URL}/api/profile?input=${encodeURIComponent(inp)}&v=2`);
    const data = await r.json();
    if (!r.ok || data.error) {
      throw new Error(data.error || `HTTP ${r.status}`);
    }

    const rawGames = data.games || [];
    const symbols = generateChemicalSymbols(rawGames.map(g => g.name));

    state.steamId = data.steamId;
    state.nickname = data.nickname;
    state.avatarUrl = data.avatarUrl || "";
    state.timecreated = Number(data.timecreated || 0);
    state.games = rawGames.map((g, idx) => {
      const hrs = Math.round((g.mins / 60) * 100) / 100;
      const defGenre = "Экшен и приключения";
      return {
        rank: idx + 1,
        appid: g.appid,
        name: g.name,
        shortName: g.name.replace(/[™®]/g, "").trim(),
        symbol: symbols[idx],
        mins: g.mins,
        mins2w: Number(g.mins2w || 0),
        hours: hrs,
        lastPlayed: Number(g.lastPlayed || 0),
        prettyTime: formatPlaytime(g.mins),
        tier: assignTier(g.mins),
        genre: defGenre,
        color: GENRE_PALETTE[defGenre],
        tags: [],
        tagsObj: null,
        desc: "",
        price: null,
        priceInitial: null,
        priceFinal: null,
        batchPriceDone: false,
        priceStatus: "Нет данных",
        rating: null,
        dev: "",
        year: null,
        shots: [],
        reviews: [],
        avgMins: 0,
        medMins: 0,
        owners: "",
        metaDone: false,
      };
    });

    recomputeGenres();
    updateHeaderProfile();
    document.getElementById("steamInput").value = state.steamId;
    try { localStorage.setItem(LAST_ID_KEY, state.steamId); } catch (_) {}

    const newUrl = new URL(window.location.href);
    newUrl.searchParams.set("id", state.steamId);
    window.history.replaceState({}, "", newUrl.toString());

    document.getElementById("welcomeScreen").classList.add("hidden");
    document.getElementById("viewRoot").classList.remove("hidden");
    mountActiveTab(true);

    enrichAllGamePricesInBackground(mySession);
    enrichMetadataInBackground(mySession);
  } catch (err) {
    showError(err.message || "Не удалось загрузить профиль.");
    updateStatus("", 0);
  } finally {
    btn.disabled = false;
    state.loading = false;
  }
}

function setRegion(regionId) {
  const id = REGIONS[regionId] ? regionId : "ua";
  if (id === state.region) return;
  state.region = id;
  try { localStorage.setItem(REGION_KEY, id); } catch (_) {}

  if (state.steamId && state.games.length) {
    state.games.forEach(g => {
      g.price = null;
      g.priceFinal = null;
      g.priceInitial = null;
      g.batchPriceDone = false;
    });
    const v = views[state.activeTab];
    if (v && typeof v.onRegionChange === "function") {
      try { v.onRegionChange(getRegion(), state); } catch (_) {}
    }
    notifyDataUpdate();
    enrichAllGamePricesInBackground(loadSessionId);
  }
}

async function fetchReviews(appid) {
  const id = Number(appid);
  if (reviewsCache.has(id)) return reviewsCache.get(id);
  try {
    const r = await fetch(`${WORKER_URL}/api/reviews?appid=${id}`);
    if (!r.ok) return { appid: id, ratingPct: null, reviews: [] };
    const js = await r.json();
    reviewsCache.set(id, js);
    const gm = state.games.find(g => g.appid === id);
    if (gm) {
      if (Array.isArray(js.reviews)) gm.reviews = js.reviews;
      if (js.ratingPct != null) gm.rating = js.ratingPct;
    }
    return js;
  } catch (_) {
    return { appid: id, ratingPct: null, reviews: [] };
  }
}

async function fetchAchievements(steamId, appid) {
  const key = `${steamId}_${appid}`;
  if (achCache.has(key)) return achCache.get(key);
  try {
    const r = await fetch(`${WORKER_URL}/api/achievements?steamid=${encodeURIComponent(steamId)}&appid=${appid}`);
    if (!r.ok) return { appid, total: 0, unlocked: 0, items: [] };
    const js = await r.json();
    achCache.set(key, js);
    return js;
  } catch (_) {
    return { appid, total: 0, unlocked: 0, items: [] };
  }
}

async function fetchBadges(steamId) {
  if (badgesCache.has(steamId)) return badgesCache.get(steamId);
  try {
    const r = await fetch(`${WORKER_URL}/api/badges?steamid=${encodeURIComponent(steamId)}`);
    if (!r.ok) return { level: 0, xp: 0, badges: [] };
    const js = await r.json();
    badgesCache.set(steamId, js);
    return js;
  } catch (_) {
    return { level: 0, xp: 0, badges: [] };
  }
}

async function fetchInventory(steamId, appid) {
  const key = `${steamId}_${appid}`;
  if (invCache.has(key)) return invCache.get(key);
  try {
    const r = await fetch(`${WORKER_URL}/api/inventory?steamid=${encodeURIComponent(steamId)}&appid=${appid}`);
    if (!r.ok) return { appid, totalCount: 0, items: [] };
    const js = await r.json();
    if (!js.rateLimited) invCache.set(key, js);
    return js;
  } catch (_) {
    return { appid, totalCount: 0, items: [] };
  }
}

async function fetchPrices(appid, currency) {
  const id = Number(appid);
  const curr = String(currency || getRegion().currency).toUpperCase();
  const key = `${id}_${curr}`;
  if (pricesCache.has(key)) return pricesCache.get(key);
  try {
    const r = await fetch(`${WORKER_URL}/api/prices?appid=${id}&currency=${encodeURIComponent(curr)}&v=5`);
    if (!r.ok) return { appid: id, currency: curr, rate: getRegion().rateFallback, prices: {} };
    const js = await r.json();
    if (js && js.prices && Object.keys(js.prices).length) pricesCache.set(key, js);
    return js;
  } catch (_) {
    return { appid: id, currency: curr, rate: getRegion().rateFallback, prices: {} };
  }
}

async function fetchItemPrice(appid, name, currency) {
  const curr = String(currency || getRegion().currency).toUpperCase();
  const key = `${appid}_${curr}_${name}`;
  if (itemPriceCache.has(key)) return itemPriceCache.get(key);
  try {
    const r = await fetch(`${WORKER_URL}/api/itemprice?appid=${appid}&name=${encodeURIComponent(name)}&currency=${encodeURIComponent(curr)}`);
    if (!r.ok) return { appid, name, currency: curr, price: null };
    const js = await r.json();
    if (!js.rateLimited) itemPriceCache.set(key, js);
    return js;
  } catch (_) {
    return { appid, name, currency: curr, price: null };
  }
}

async function fetchMoreLike(appid) {
  const id = Number(appid);
  if (moreLikeCache.has(id)) return moreLikeCache.get(id);
  try {
    const r = await fetch(`${WORKER_URL}/api/morelike?appid=${id}`);
    if (!r.ok) return { appid: id, items: [] };
    const js = await r.json();
    if (Array.isArray(js.items) && js.items.length) moreLikeCache.set(id, js);
    return js;
  } catch (_) {
    return { appid: id, items: [] };
  }
}

async function fetchTagGames(tag) {
  const key = String(tag || "").trim();
  if (!key) return { tag: "", items: [] };
  if (tagGamesCache.has(key)) return tagGamesCache.get(key);
  try {
    const r = await fetch(`${WORKER_URL}/api/taggames?tag=${encodeURIComponent(key)}`);
    if (!r.ok) return { tag: key, items: [] };
    const js = await r.json();
    if (Array.isArray(js.items) && js.items.length) tagGamesCache.set(key, js);
    return js;
  } catch (_) {
    return { tag: key, items: [] };
  }
}

async function fetchDevGames(dev) {
  const key = String(dev || "").trim();
  if (!key) return { dev: "", items: [] };
  if (devGamesCache.has(key)) return devGamesCache.get(key);
  try {
    const r = await fetch(`${WORKER_URL}/api/devgames?dev=${encodeURIComponent(key)}`);
    if (!r.ok) return { dev: key, items: [] };
    const js = await r.json();
    if (Array.isArray(js.items) && js.items.length) devGamesCache.set(key, js);
    return js;
  } catch (_) {
    return { dev: key, items: [] };
  }
}

async function fetchWishlist(steamId) {
  const key = String(steamId || "").trim();
  if (!key) return { steamId: "", count: 0, appids: [] };
  if (wishlistCache.has(key)) return wishlistCache.get(key);
  try {
    const r = await fetch(`${WORKER_URL}/api/wishlist?steamid=${encodeURIComponent(key)}`);
    if (!r.ok) return { steamId: key, count: 0, appids: [] };
    const js = await r.json();
    wishlistCache.set(key, js);
    return js;
  } catch (_) {
    return { steamId: key, count: 0, appids: [] };
  }
}

function renderMissingViewPlaceholder(root, tabId) {
  const names = {
    infographic: "Инфографика (views/infographic.js)",
    periodic:    "Периодическая таблица (views/periodic.js)",
    tierlist:    "Тир-лист S → F (views/tierlist.js)",
    quiz:        "Интерактивный Квиз (views/quiz.js)",
    calendar:    "Календарь истории (views/calendar.js)",
    global:      "Мировой рейтинг (views/global.js)",
    inventory:   "Инвентарь и стоимость (views/inventory.js)",
    recommend:   "Умные рекомендации (views/recommend.js)",
  };
  const top12 = state.games.slice(0, 12).map(g => `
    <div class="pg-item" data-appid="${g.appid}">
      <div class="pg-sym">${esc(g.symbol)}</div>
      <div class="pg-info">
        <div class="pg-name">#${g.rank} ${esc(g.shortName)}</div>
        <div class="pg-sub">${g.prettyTime} • ${esc(g.genre)}</div>
      </div>
    </div>`).join("");

  root.innerHTML = `
    <div class="placeholder-card">
      <h2>✅ Профиль «${esc(state.nickname)}» загружен (${state.games.length} игр)</h2>
      <p>Модуль <b>${names[tabId] || tabId}</b> ещё не подключён. Ниже превью Топ-12 игр:</p>
      <div class="preview-games-grid">${top12}</div>
    </div>`;
  root.querySelectorAll(".pg-item").forEach(el => {
    el.onclick = () => {
      const gm = state.games.find(x => x.appid === Number(el.dataset.appid));
      if (gm) openGameModal(gm);
    };
  });
}

function mountActiveTab(force = false) {
  if (!state.steamId) return;
  const root = document.getElementById("viewRoot");
  if (mountedViewId && mountedViewId !== state.activeTab && views[mountedViewId]?.unmount) {
    try { views[mountedViewId].unmount(); } catch (_) {}
  } else if (force && mountedViewId && views[mountedViewId]?.unmount) {
    try { views[mountedViewId].unmount(); } catch (_) {}
  }

  root.innerHTML = "";
  mountedViewId = state.activeTab;
  const v = views[state.activeTab];
  if (v && typeof v.mount === "function") {
    v.mount(root, state);
  } else {
    renderMissingViewPlaceholder(root, state.activeTab);
  }
}

function notifyDataUpdate() {
  if (!state.steamId) return;
  const v = views[state.activeTab];
  if (v && typeof v.onDataUpdate === "function") {
    v.onDataUpdate(state);
  } else if (!v) {
    renderMissingViewPlaceholder(document.getElementById("viewRoot"), state.activeTab);
  }
}

// ==================== DROPDOWN NAV MENU ====================
function closeNavDropdown() {
  const dd = document.getElementById("hubNavDropdown");
  const tr = document.getElementById("hubNavTrigger");
  if (dd) dd.classList.remove("open");
  if (tr) tr.setAttribute("aria-expanded", "false");
}

function toggleNavDropdown() {
  const dd = document.getElementById("hubNavDropdown");
  const tr = document.getElementById("hubNavTrigger");
  if (!dd) return;
  const isOpen = dd.classList.toggle("open");
  if (tr) tr.setAttribute("aria-expanded", isOpen ? "true" : "false");
}

function syncNavDropdownLabel(tabId) {
  const lbl = document.getElementById("hubNavLabel");
  if (!lbl) return;
  const activeItem = document.querySelector(`.hub-tab[data-tab="${tabId}"]`);
  if (activeItem && activeItem.dataset.label) {
    lbl.textContent = activeItem.dataset.label;
  }
}

// ==================== UNIVERSAL MODAL ====================
function openGameModal(g) {
  const totalH = state.games.reduce((s, x) => s + x.hours, 0);
  const pct = totalH > 0 ? ((g.hours / totalH) * 100).toFixed(2) : "0.00";
  const clr = state.isCrt ? "#80FFB2" : (g.color || "#38BDF8");
  document.getElementById("modalCard").style.borderColor = clr;
  const tagsHtml = (g.tags || []).slice(0, 8).map(t => `<span class="m-tag">#${esc(t)}</span>`).join("");
  const priceOrRating = g.rating
    ? `★ ${g.rating}%`
    : (g.price !== null ? (g.price === 0 ? "Free" : fmtMoney(g.price)) : "Н/Д");

  document.getElementById("modalContent").innerHTML = `
    <div class="modal-banner">
      <button type="button" class="modal-close" onclick="window.SteamHub.ui.closeModal()">✕</button>
      <img src="${headerUrl(g.appid)}" alt="${esc(g.name)}" onerror="this.style.display='none'">
      <div class="modal-head-ov">
        <div class="m-sym-box" style="border-color:${clr}">
          <span style="font-size:10px;font-weight:800;color:${clr}">#${g.rank}</span>
          <span style="font-size:22px;font-weight:900;color:#fff;line-height:1">${esc(g.symbol)}</span>
        </div>
        <div>
          <div style="font-size:19px;font-weight:800;color:#fff;line-height:1.2">${esc(g.name)}</div>
          <div style="font-size:12px;font-weight:700;color:${clr};margin-top:3px">${esc(g.genre)} • Тир ${g.tier}${g.year ? " • " + g.year : ""}</div>
        </div>
      </div>
    </div>
    <div class="m-body">
      <div class="m-stats">
        <div class="m-st"><div class="m-st-l">Наиграно</div><div class="m-st-v">${esc(g.prettyTime)}</div></div>
        <div class="m-st"><div class="m-st-l">Доля профиля</div><div class="m-st-v">${pct}%</div></div>
        <div class="m-st"><div class="m-st-l">Цена / Рейтинг</div><div class="m-st-v">${esc(priceOrRating)}</div></div>
      </div>
      <div class="m-desc">${g.desc ? esc(g.desc) : "Описание подгружается из Steam Store API или отсутствует."}</div>
      ${tagsHtml ? `<div class="m-tags">${tagsHtml}</div>` : ""}
      <div class="m-links">
        <a class="m-btn-st" href="https://store.steampowered.com/app/${g.appid}/" target="_blank" rel="noopener">Открыть в Steam ↗</a>
        <a class="m-btn-db" href="https://steamdb.info/app/${g.appid}/" target="_blank" rel="noopener">Открыть на SteamDB ↗</a>
      </div>
    </div>`;
  document.getElementById("modalBackdrop").classList.add("open");
}

function openGamesListModal(title, subtitle, gamesList) {
  const rows = (gamesList || []).slice(0, 60).map(g => `
    <div class="tlm-item" data-appid="${g.appid}">
      <img src="${headerUrl(g.appid)}" alt="" loading="lazy" onerror="this.style.display='none'">
      <div style="flex:1;min-width:0">
        <div class="tlm-name">#${g.rank} ${esc(g.shortName)}</div>
        <div style="font-size:10.5px;color:var(--text-sub)">${esc(g.genre)}${g.rating ? " • ★ " + g.rating + "%" : ""}</div>
      </div>
      <div class="tlm-hrs">${g.mins > 0 ? g.hours.toFixed(1) + " ч" : "0 ч"}</div>
    </div>`).join("");
  document.getElementById("modalContent").innerHTML = `
    <div class="m-body">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <div>
          <div style="font-size:17px;font-weight:900;color:var(--text-main)">${esc(title)}</div>
          <div style="font-size:11.5px;color:var(--text-sub);margin-top:2px">${esc(subtitle)}</div>
        </div>
        <button type="button" class="hub-btn" onclick="window.SteamHub.ui.closeModal()">✕</button>
      </div>
      <div class="tier-list-modal">${rows || '<div style="color:var(--text-sub);font-size:13px">Нет игр в этой выборке</div>'}</div>
    </div>`;
  document.querySelectorAll(".tlm-item").forEach(el => {
    el.onclick = () => {
      const gm = state.games.find(x => x.appid === Number(el.dataset.appid));
      if (gm) openGameModal(gm);
    };
  });
  document.getElementById("modalBackdrop").classList.add("open");
}

function closeModal() {
  document.getElementById("modalBackdrop").classList.remove("open");
}

// ==================== THEME & EVENTS ====================
function applyTheme(isCrt) {
  state.isCrt = Boolean(isCrt);
  document.body.classList.toggle("theme-crt", state.isCrt);
  document.getElementById("btnThemeToggle").textContent = state.isCrt ? "🎨 Стандарт" : "📟 ПРОЕКТ // CRT";
  try { localStorage.setItem(THEME_KEY, state.isCrt ? "crt" : "standard"); } catch (_) {}
  const v = views[state.activeTab];
  if (v && typeof v.onThemeChange === "function") v.onThemeChange(state.isCrt);
}

window.SteamHub = {
  WORKER_URL,
  REGIONS,
  state,
  getRegion,
  setRegion,
  registerView(id, viewObj) {
    views[id] = viewObj;
    if (state.steamId && state.activeTab === id) mountActiveTab(true);
  },
  loadProfile,
  setTab(tabId) {
    state.activeTab = tabId;
    document.querySelectorAll(".hub-tab").forEach(b => b.classList.toggle("active", b.dataset.tab === tabId));
    syncNavDropdownLabel(tabId);
    closeNavDropdown();
    mountActiveTab(false);
  },
  api: {
    fetchReviews,
    fetchAchievements,
    fetchBadges,
    fetchAppMeta,
    fetchInventory,
    fetchPrices,
    fetchItemPrice,
    fetchMoreLike,
    fetchTagGames,
    fetchDevGames,
    fetchWishlist,
    refreshGamePrices: () => enrichAllGamePricesInBackground(loadSessionId),
  },
  ui: { openGameModal, openGamesListModal, closeModal },
  utils: { esc, fmtNum, fmtMoney, headerUrl, coverUrls, attachCoverFallback, assignTier, formatPlaytime, GENRE_PALETTE },
};

document.getElementById("profileForm").addEventListener("submit", e => {
  e.preventDefault();
  loadProfile(document.getElementById("steamInput").value);
});

const navTrigger = document.getElementById("hubNavTrigger");
if (navTrigger) {
  navTrigger.addEventListener("click", e => {
    e.stopPropagation();
    toggleNavDropdown();
  });
}

document.querySelectorAll(".hub-tab").forEach(btn => {
  btn.addEventListener("click", () => window.SteamHub.setTab(btn.dataset.tab));
});

document.addEventListener("click", e => {
  const dd = document.getElementById("hubNavDropdown");
  if (dd && !dd.contains(e.target)) closeNavDropdown();
});

document.getElementById("btnThemeToggle").addEventListener("click", () => applyTheme(!state.isCrt));

document.getElementById("btnShareLink").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    const b = document.getElementById("btnShareLink");
    b.textContent = "✅";
    setTimeout(() => { b.textContent = "🔗"; }, 1400);
  } catch (_) {}
});

document.getElementById("modalBackdrop").addEventListener("click", e => {
  if (e.target.id === "modalBackdrop") closeModal();
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") {
    closeModal();
    closeNavDropdown();
  }
});

// Bootstrap: restore theme, region, quick buttons, and optional ?id= from URL
(function bootstrap() {
  let savedTheme = null;
  try { savedTheme = localStorage.getItem(THEME_KEY); } catch (_) {}
  applyTheme(savedTheme ? (savedTheme === "crt") : true);

  let savedRegion = "ua";
  try { savedRegion = localStorage.getItem(REGION_KEY) || "ua"; } catch (_) {}
  state.region = REGIONS[savedRegion] ? savedRegion : "ua";

  syncNavDropdownLabel(state.activeTab);

  let lastId = "";
  try { lastId = localStorage.getItem(LAST_ID_KEY) || ""; } catch (_) {}
  const qa = document.getElementById("quickActions");
  if (lastId) {
    const b1 = document.createElement("button");
    b1.type = "button"; b1.className = "hub-btn hub-btn-primary";
    b1.textContent = `⚡ Открыть последний профиль (${lastId})`;
    b1.onclick = () => loadProfile(lastId);
    qa.appendChild(b1);
  }
  const bDemo = document.createElement("button");
  bDemo.type = "button"; bDemo.className = "hub-btn";
  bDemo.textContent = "🎮 Загрузить мой профиль (76561198065100435)";
  bDemo.onclick = () => loadProfile("76561198065100435");
  qa.appendChild(bDemo);

  const urlId = new URLSearchParams(window.location.search).get("id");
  if (urlId) loadProfile(urlId);
})();
