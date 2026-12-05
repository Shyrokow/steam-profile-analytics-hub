import "./style.css";
import { REGIONS, type AppMeta, type PriceInfo, type RegionId } from "@steam-hub/shared";
import { hubClient } from "../../api/hubClient.js";
import { idbGet, idbSet } from "../../storage/idbCache.js";
import { getRegionConfig, setRegion, type AppState, type ClientGame } from "../../store/appStore.js";
import { closeModal } from "../../ui/modal.js";
import { esc, fmtMoney, headerUrl } from "../../utils/format.js";
import type { ViewModule } from "../types.js";

const HIDDEN_KEY = "rec_hidden_v2";
const SRC_TTL_MS = 24 * 60 * 60 * 1000;

const STOP_TAGS = new Set([
  "singleplayer", "multiplayer", "co-op", "online co-op", "local co-op", "local multiplayer",
  "action", "adventure", "indie", "casual", "great soundtrack", "atmospheric", "story rich",
  "full controller support", "controller", "partial controller support", "steam achievements",
  "steam cloud", "steam trading cards", "3d", "2d", "colorful", "cute", "difficult",
  "replay value", "short", "free to play", "early access", "moddable", "character customization",
  "choices matter", "multiple endings", "violent", "gore", "nudity", "sexual content", "mature",
  "classic", "masterpiece", "epic", "beautiful", "relaxing", "family friendly", "pvp", "pve",
  "first-person", "third person", "third-person", "top-down", "realistic", "stylized",
  "mouse only", "memes", "soundtrack", "female protagonist", "villain protagonist",
  "narration", "emotional", "cinematic", "blood", "dark", "funny", "comedy", "team-based",
]);

const BROAD_TAGS = new Set([
  "open world", "rpg", "strategy", "simulation", "shooter", "fps", "fantasy", "sci-fi",
  "horror", "survival", "sandbox", "anime", "pixel graphics", "exploration", "combat",
  "mystery", "medieval", "zombies", "space", "historical", "post-apocalyptic", "crafting",
  "building", "base building", "loot", "magic", "hack and slash",
]);

const SESSION_GENRES = new Set(["MOBA", "Сетевые и такт. шутеры", "MMORPG"]);
const SESSION_TAGS = new Set(["moba", "competitive", "hero shooter", "battle royale", "mmorpg", "esports"]);

interface ScoredCand {
  appid: number;
  name: string;
  dev: string;
  pos: number;
  neg: number;
  rating: number | null;
  owners: string;
  ownersMin: number;
  avgMins: number;
  moreLikeScore: number;
  tagScore: number;
  devScore: number;
  matchedAnchors: string[];
  matchedTags: string[];
  matchedDev: string;
  desc: string;
  shots: string[];
  extraTags: string[];
  metaEnriched: boolean;
  rawScore: number;
  totalRev: number;
  isGem: boolean;
  matchPct: number;
}

type RecMode = "top" | "gems" | "devs" | "sale";

let currentRoot: HTMLElement | null = null;
let currentState: AppState | null = null;
let buildSess = 0;
let priceSess = 0;
let metaSess = 0;
let disabledAnchors = new Set<number>();
let hiddenAppIds = new Set<number>();
let wishlistSet = new Set<number>();
let candidates: ScoredCand[] = [];
let candidatePrices: Record<string, PriceInfo> = {};
let tasteTags: Array<{ tag: string; weight: number; norm: number; pct: number }> = [];
let tasteDevs: Array<{ dev: string; weight: number; count: number; score: number }> = [];
let activeMode: RecMode = "top";
let activeTagFilter = "";
let activeDevFilter = "";
let hideWishlisted = false;
let searchQ = "";
let sortBy = "score";
let displayLimit = 24;
let isBuilding = false;
let lastBuiltMetaCount = -1;
let lastSteamId = "";

function fmtCompactNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}K`;
  return String(n);
}

function getAnchorPool(state: AppState): ClientGame[] {
  return state.games.filter((g) => g.mins >= 30).slice(0, 12);
}

function isSessionGame(g: ClientGame): boolean {
  if (SESSION_GENRES.has(g.genre)) return true;
  return g.tags.some((t) => SESSION_TAGS.has(t.toLowerCase()));
}

function computeTasteProfile(state: AppState): void {
  const tagWeights = new Map<string, number>();
  const devMap = new Map<string, { dev: string; weight: number; count: number }>();

  const played = state.games.filter((g) => g.mins >= 30 && !disabledAnchors.has(g.appid));
  const maxLog = Math.max(...played.map((g) => Math.log2(g.hours + 2)), 1);

  for (const g of played.slice(0, 60)) {
    const wGame = Math.log2(g.hours + 2) / maxLog;
    const rawEntries: Array<[string, number]> = g.tagsObj
      ? Object.entries(g.tagsObj).sort((a, b) => b[1] - a[1]).slice(0, 14)
      : g.tags.map((t, i) => [t, 100 - i * 10]);

    const first = rawEntries[0];
    if (first) {
      const maxTagV = Math.max(first[1] || 1, 1);
      rawEntries.forEach(([rawTag, val], idx) => {
        const tag = rawTag.trim();
        const low = tag.toLowerCase();
        if (!tag || STOP_TAGS.has(low)) return;
        const mult = BROAD_TAGS.has(low) ? 0.45 : 1.0;
        const rankDecay = 1 / (1 + 0.14 * idx);
        const normV = 0.5 + 0.5 * (val / maxTagV);
        tagWeights.set(tag, (tagWeights.get(tag) ?? 0) + wGame * mult * rankDecay * normV);
      });
    }

    const dev = g.dev.trim();
    if (dev.length > 1 && dev.toLowerCase() !== "valve") {
      const rec = devMap.get(dev) ?? { dev, weight: 0, count: 0 };
      rec.weight += wGame;
      rec.count += 1;
      devMap.set(dev, rec);
    }
  }

  const sortedTags = Array.from(tagWeights.entries())
    .map(([tag, weight]) => ({ tag, weight }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 10);
  const maxTW = Math.max(sortedTags[0]?.weight ?? 1, 0.001);
  tasteTags = sortedTags.map((t) => ({
    ...t,
    norm: t.weight / maxTW,
    pct: Math.round((t.weight / maxTW) * 100),
  }));

  tasteDevs = Array.from(devMap.values())
    .map((d) => ({ ...d, score: d.weight + (d.count >= 2 ? 0.65 * (d.count - 1) : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

async function cachedMoreLike(appid: number): Promise<Array<{ appid: number; name: string }>> {
  const key = `rec_ml_v2:${appid}`;
  const c = await idbGet<Array<{ appid: number; name: string }>>(key);
  if (c) return c;
  try {
    const res = await hubClient.fetchMoreLike(appid);
    if (res.items.length > 0) void idbSet(key, res.items, SRC_TTL_MS);
    return res.items;
  } catch {
    return [];
  }
}

interface TagSpyItem {
  appid: number;
  name: string;
  dev?: string;
  pos: number;
  neg: number;
  rating: number;
  owners?: string;
  ownersMin?: number;
  avgMins?: number;
}

async function cachedTagGames(tag: string): Promise<TagSpyItem[]> {
  const key = `rec_tg_v2:${tag.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
  const c = await idbGet<TagSpyItem[]>(key);
  if (c) return c;
  try {
    const res = await hubClient.fetchTagGames(tag);
    const items = res.items as unknown as TagSpyItem[];
    if (items.length > 0) void idbSet(key, items, SRC_TTL_MS);
    return items;
  } catch {
    return [];
  }
}

async function cachedDevGames(dev: string): Promise<Array<{ appid: number; name: string; dev: string }>> {
  const key = `rec_dv_v2:${dev.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
  const c = await idbGet<Array<{ appid: number; name: string; dev: string }>>(key);
  if (c) return c;
  try {
    const res = await hubClient.fetchDevGames(dev);
    if (res.items.length > 0) void idbSet(key, res.items, SRC_TTL_MS);
    return res.items;
  } catch {
    return [];
  }
}

async function loadCandidatePrices(root: HTMLElement, state: AppState, list: ScoredCand[]): Promise<void> {
  const myPS = ++priceSess;
  const cc = getRegionConfig().cc;
  const topIds = list.slice(0, 80).map((x) => x.appid);
  if (topIds.length === 0) return;

  for (let i = 0; i < topIds.length; i += 40) {
    if (myPS !== priceSess || currentRoot !== root) return;
    try {
      const res = await hubClient.fetchBatchPrices(topIds.slice(i, i + 40), cc);
      if (myPS !== priceSess || currentRoot !== root) return;
      Object.assign(candidatePrices, res.prices);
      renderView(root, state);
    } catch {
      // non-fatal
    }
  }
}

async function enrichTopMissingMeta(root: HTMLElement, state: AppState, list: ScoredCand[]): Promise<void> {
  const myMS = ++metaSess;
  const need = list
    .slice(0, 20)
    .filter((c) => !c.metaEnriched && (c.rating == null || !c.dev || /^App \d+$/.test(c.name)))
    .slice(0, 12);
  if (need.length === 0) return;

  need.forEach((c) => { c.metaEnriched = true; });
  try {
    const batch = await hubClient.fetchAppsBatch(need.map((c) => c.appid), getRegionConfig().cc);
    if (myMS !== metaSess || currentRoot !== root) return;
    for (const c of need) {
      const meta = batch.apps[c.appid];
      if (!meta) continue;
      if (meta.name) c.name = meta.name;
      if (meta.dev && !c.dev) c.dev = meta.dev;
      if (meta.desc) c.desc = meta.desc;
      if (meta.shots.length > 0) c.shots = meta.shots;
      if (meta.rating != null && c.rating == null) {
        c.rating = meta.rating;
        c.pos = meta.positive ?? 0;
        c.neg = meta.negative ?? 0;
      }
      if (meta.owners && !c.owners) {
        c.owners = meta.owners;
        c.ownersMin = meta.ownersMin;
      }
      c.extraTags = Object.entries(meta.tags).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k]) => k);
    }
    renderView(root, state);
  } catch {
    // non-fatal
  }
}

async function buildRecommendations(root: HTMLElement, state: AppState): Promise<void> {
  const mySess = ++buildSess;
  isBuilding = true;
  lastBuiltMetaCount = state.metaLoaded;

  computeTasteProfile(state);

  const ownedSet = new Set(state.games.map((g) => g.appid));
  const anchors = getAnchorPool(state).filter((g) => !disabledAnchors.has(g.appid)).slice(0, 8);
  const topTags = tasteTags.slice(0, 5);
  const topDevs = tasteDevs.slice(0, 5);

  const prog = root.querySelector("#recProg");
  const txt = root.querySelector("#recProgTxt");
  const fill = root.querySelector<HTMLElement>("#recProgFill");
  prog?.classList.remove("hidden");
  if (txt) txt.textContent = "Анализирую профиль вкуса: More Like This + теги + любимые студии...";
  if (fill) fill.style.width = "14%";
  renderView(root, state);

  const totalTasks = anchors.length + topTags.length + topDevs.length + 1;
  let doneTasks = 0;
  const bump = (label: string) => {
    doneTasks++;
    if (mySess !== buildSess || currentRoot !== root) return;
    const pct = Math.min(95, Math.round((doneTasks / Math.max(totalTasks, 1)) * 90) + 8);
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = `${label} (${doneTasks}/${totalTasks})...`;
  };

  const pool = new Map<number, Omit<ScoredCand, "rawScore" | "totalRev" | "isGem" | "matchPct">>();
  const ensureCand = (appid: number, name: string) => {
    let c = pool.get(appid);
    if (!c) {
      c = {
        appid,
        name: name || `App ${appid}`,
        dev: "",
        pos: 0,
        neg: 0,
        rating: null,
        owners: "",
        ownersMin: 0,
        avgMins: 0,
        moreLikeScore: 0,
        tagScore: 0,
        devScore: 0,
        matchedAnchors: [],
        matchedTags: [],
        matchedDev: "",
        desc: "",
        shots: [],
        extraTags: [],
        metaEnriched: false,
      };
      pool.set(appid, c);
    } else if (name && (/^App \d+$/.test(c.name) || name.length > c.name.length) && !/^App \d+$/.test(name)) {
      c.name = name;
    }
    return c;
  };

  const maxAnchorLog = Math.max(...anchors.map((g) => Math.log2(g.hours + 2)), 1);

  const wishTask = hubClient
    .fetchWishlist(state.steamId)
    .then((res) => {
      if (mySess === buildSess) wishlistSet = new Set(res.appids);
      bump("Проверяю список желаемого");
    })
    .catch(() => bump("Список желаемого недоступен"));

  const mlTasks = anchors.map((g) => {
    const aWeight = Math.log2(g.hours + 2) / maxAnchorLog;
    return cachedMoreLike(g.appid).then((items) => {
      if (mySess !== buildSess) return;
      items.forEach((it, idx) => {
        if (ownedSet.has(it.appid)) return;
        const c = ensureCand(it.appid, it.name);
        c.moreLikeScore += (24 + Math.max(0, 18 - idx) * 0.75) * (0.55 + 0.45 * aWeight);
        if (!c.matchedAnchors.includes(g.shortName)) c.matchedAnchors.push(g.shortName);
      });
      bump(`More Like This: ${g.shortName}`);
    });
  });

  const tagTasks = topTags.map((tObj) =>
    cachedTagGames(tObj.tag).then((items) => {
      if (mySess !== buildSess) return;
      for (const it of items) {
        if (ownedSet.has(it.appid)) continue;
        const c = ensureCand(it.appid, it.name);
        c.tagScore += tObj.norm * 16;
        if (!c.matchedTags.includes(tObj.tag)) c.matchedTags.push(tObj.tag);
        if (it.dev && !c.dev) c.dev = it.dev;
        if (it.pos + it.neg > c.pos + c.neg) {
          c.pos = it.pos;
          c.neg = it.neg;
          c.rating = it.rating;
        }
        if (it.owners && !c.owners) {
          c.owners = it.owners;
          c.ownersMin = it.ownersMin ?? 0;
        }
        if ((it.avgMins ?? 0) > c.avgMins) c.avgMins = it.avgMins ?? 0;
      }
      bump(`Тег: ${tObj.tag}`);
    }),
  );

  const devTasks = topDevs.map((dObj) =>
    cachedDevGames(dObj.dev).then((items) => {
      if (mySess !== buildSess) return;
      for (const it of items) {
        if (ownedSet.has(it.appid)) continue;
        const c = ensureCand(it.appid, it.name);
        c.devScore = Math.max(c.devScore, 26 + Math.min(10, dObj.count * 3));
        c.matchedDev = dObj.dev;
        if (!c.dev) c.dev = dObj.dev;
      }
      bump(`Студия: ${dObj.dev}`);
    }),
  );

  await Promise.all([wishTask, ...mlTasks, ...tagTasks, ...devTasks]);
  if (mySess !== buildSess || currentRoot !== root) return;

  const favDevLower = new Map(tasteDevs.map((d) => [d.dev.toLowerCase(), d.dev]));
  const scored: Array<Omit<ScoredCand, "matchPct">> = [];

  for (const c of pool.values()) {
    if (ownedSet.has(c.appid)) continue;
    const totalRev = c.pos + c.neg;
    if (totalRev >= 35 && c.rating !== null && c.rating < 62) continue;

    if (!c.matchedDev && c.dev && favDevLower.has(c.dev.toLowerCase())) {
      c.matchedDev = favDevLower.get(c.dev.toLowerCase()) ?? "";
      c.devScore = Math.max(c.devScore, 22);
    }

    const multiAnchorBonus = c.matchedAnchors.length > 1 ? (c.matchedAnchors.length - 1) * 15 : 0;
    const multiTagBonus = c.matchedTags.length > 1 ? (c.matchedTags.length - 1) * 6.5 : 0;
    const crossSourceBonus = c.matchedAnchors.length > 0 && c.matchedTags.length > 0 ? 12 : 0;

    let qualityScore = 0;
    if (totalRev > 0) {
      const bayes = (c.pos + 25 * 0.72) / (totalRev + 25);
      qualityScore = (bayes - 0.68) * 42;
    }

    const rawScore =
      c.moreLikeScore + c.tagScore + c.devScore + multiAnchorBonus + multiTagBonus + crossSourceBonus + qualityScore;
    if (rawScore < 12) continue;

    const isGem =
      c.rating !== null &&
      c.rating >= 83 &&
      totalRev >= 60 &&
      ((c.ownersMin > 0 && c.ownersMin <= 500000) || totalRev <= 12000);

    scored.push({ ...c, rawScore, totalRev, isGem });
  }

  scored.sort((a, b) => b.rawScore - a.rawScore);
  const topRaw = Math.max(scored[0]?.rawScore ?? 65, 55);
  candidates = scored.slice(0, 160).map((c) => ({
    ...c,
    matchPct: Math.min(99, Math.max(58, Math.round(56 + 43 * Math.min(1, c.rawScore / topRaw)))),
  }));

  isBuilding = false;
  prog?.classList.add("hidden");
  renderView(root, state);

  void loadCandidatePrices(root, state, candidates);
  void enrichTopMissingMeta(root, state, candidates);
}

async function openRecDetailModal(c: ScoredCand): Promise<void> {
  const modalCard = document.getElementById("modalCard");
  const modalContent = document.getElementById("modalContent");
  const modalBackdrop = document.getElementById("modalBackdrop");
  if (!modalCard || !modalContent || !modalBackdrop) return;

  const reg = getRegionConfig();
  const clr = currentState?.isCrt ? "#80FFB2" : "#38BDF8";
  modalCard.style.borderColor = clr;

  const renderBody = (meta: AppMeta | null) => {
    const bp = candidatePrices[String(c.appid)];
    const desc = meta?.desc || c.desc || "Загружаю описание из Steam Store...";
    const shots = meta?.shots.length ? meta.shots : c.shots;
    const allTags = meta?.tags
      ? Object.entries(meta.tags).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k]) => k)
      : c.extraTags.length > 0
        ? c.extraTags
        : c.matchedTags;

    let priceStr = "Нет данных";
    if (bp) {
      priceStr =
        bp.final > 0
          ? `${fmtMoney(bp.final, reg)}${bp.discount > 0 ? ` (-${bp.discount}%)` : ""}`
          : bp.initial > 0
            ? fmtMoney(bp.initial, reg)
            : "Free / Н/Д";
    } else if (meta?.price && meta.price.final > 0) {
      priceStr = fmtMoney(meta.price.final, reg);
    }

    const rat = meta?.rating ?? c.rating;
    const reasons: string[] = [];
    if (c.matchedAnchors.length) reasons.push(`🔗 Похожа на: <b>${esc(c.matchedAnchors.slice(0, 4).join(", "))}</b>`);
    if (c.matchedDev) reasons.push(`🏢 Любимая студия: <b>${esc(c.matchedDev)}</b>`);
    if (c.matchedTags.length) reasons.push(`🏷️ Совпавшие теги: <b>${esc(c.matchedTags.join(", "))}</b>`);

    modalContent.innerHTML = `
      <div class="modal-banner">
        <button type="button" class="modal-close" data-close-modal>✕</button>
        <img src="${headerUrl(c.appid)}" alt="${esc(c.name)}">
        <div class="modal-head-ov">
          <div class="m-sym-box" style="border-color:${clr}">
            <span style="font-size:10px;font-weight:800;color:${clr}">MATCH</span>
            <span style="font-size:20px;font-weight:900;color:#fff;line-height:1">${c.matchPct}%</span>
          </div>
          <div>
            <div style="font-size:19px;font-weight:800;color:#fff;line-height:1.2">${esc(meta?.name || c.name)}</div>
            <div style="font-size:12px;font-weight:700;color:${clr};margin-top:3px">${esc(meta?.dev || c.dev || "Steam")}${meta?.releaseYear ? ` • ${meta.releaseYear}` : ""}${wishlistSet.has(c.appid) ? " • ⭐ В желаемом" : ""}</div>
          </div>
        </div>
      </div>
      <div class="m-body">
        <div class="m-stats">
          <div class="m-st"><div class="m-st-l">Совпадение</div><div class="m-st-v">${c.matchPct}%</div></div>
          <div class="m-st"><div class="m-st-l">Рейтинг Steam</div><div class="m-st-v">${rat != null ? `★ ${rat}%` : "Н/Д"}</div></div>
          <div class="m-st"><div class="m-st-l">Цена (${reg.currency})</div><div class="m-st-v">${esc(priceStr)}</div></div>
        </div>
        ${reasons.length ? `<div class="rec-reasons" style="margin-bottom:10px">${reasons.map((r) => `<div class="rec-reason">${r}</div>`).join("")}</div>` : ""}
        <div class="m-desc">${esc(desc)}</div>
        ${allTags.length ? `<div class="m-tags">${allTags.map((t) => `<span class="m-tag">#${esc(t)}</span>`).join("")}</div>` : ""}
        ${shots.length ? `<div class="rec-shots">${shots.slice(0, 2).map((s) => `<img src="${s}" alt="" loading="lazy">`).join("")}</div>` : ""}
        <div class="m-links">
          <a class="m-btn-st" href="https://store.steampowered.com/app/${c.appid}/" target="_blank" rel="noopener">Открыть в Steam ↗</a>
          <a class="m-btn-db" href="https://steamdb.info/app/${c.appid}/" target="_blank" rel="noopener">Открыть на SteamDB ↗</a>
        </div>
      </div>`;
    modalContent.querySelector<HTMLImageElement>("img")?.addEventListener("error", (e) => {
      (e.currentTarget as HTMLImageElement).style.display = "none";
    });
    modalContent.querySelector("[data-close-modal]")?.addEventListener("click", closeModal);
  };

  renderBody(null);
  modalBackdrop.classList.add("open");

  try {
    const batch = await hubClient.fetchAppsBatch([c.appid], reg.cc);
    const meta = batch.apps[c.appid] ?? null;
    if (meta && modalBackdrop.classList.contains("open")) {
      if (meta.name) c.name = meta.name;
      if (meta.dev && !c.dev) c.dev = meta.dev;
      if (meta.desc) c.desc = meta.desc;
      if (meta.shots.length) c.shots = meta.shots;
      if (meta.rating != null && c.rating == null) c.rating = meta.rating;
      renderBody(meta);
    }
  } catch {
    // non-fatal
  }
}

function renderView(root: HTMLElement, state: AppState): void {
  const reg = getRegionConfig();
  const regSel = root.querySelector<HTMLSelectElement>("#recRegion");
  if (regSel && regSel.value !== reg.id) regSel.value = reg.id;

  const anchorPool = getAnchorPool(state);
  const anchorsEl = root.querySelector("#recAnchors");
  if (anchorsEl) {
    anchorsEl.innerHTML = anchorPool
      .map((g) => {
        const off = disabledAnchors.has(g.appid);
        return `<button type="button" class="rec-anchor ${off ? "off" : ""}" data-aid="${g.appid}"><span>${off ? "○" : "✓"} ${esc(g.shortName.slice(0, 22))}</span><span class="hrs">${Math.round(g.hours)}ч</span></button>`;
      })
      .join("");
    anchorsEl.querySelectorAll<HTMLElement>(".rec-anchor").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = Number(btn.dataset.aid);
        if (disabledAnchors.has(id)) disabledAnchors.delete(id);
        else disabledAnchors.add(id);
        displayLimit = 24;
        void buildRecommendations(root, state);
      });
    });
  }

  const btnRestore = root.querySelector("#recBtnRestore");
  if (btnRestore) {
    btnRestore.classList.toggle("hidden", hiddenAppIds.size === 0);
    btnRestore.textContent = `👁 Вернуть скрытые (${hiddenAppIds.size})`;
  }

  const tagsEl = root.querySelector("#recDnaTags");
  if (tagsEl) {
    tagsEl.innerHTML =
      tasteTags.length > 0
        ? tasteTags
            .slice(0, 8)
            .map((t) => `<button type="button" class="rec-tag-pill ${activeTagFilter === t.tag ? "active" : ""}" data-tag="${esc(t.tag)}"><span>#${esc(t.tag)}</span><span class="sub">${t.pct}%</span></button>`)
            .join("")
        : `<span style="font-size:11.5px;color:var(--text-sub)">Подгружаются теги (${state.metaLoaded}/${state.metaTotal})...</span>`;
    tagsEl.querySelectorAll<HTMLElement>(".rec-tag-pill").forEach((b) => {
      b.addEventListener("click", () => {
        const tg = b.dataset.tag ?? "";
        activeTagFilter = activeTagFilter === tg ? "" : tg;
        activeDevFilter = "";
        displayLimit = 24;
        renderView(root, state);
      });
    });
  }

  const devsEl = root.querySelector("#recDnaDevs");
  if (devsEl) {
    devsEl.innerHTML =
      tasteDevs.length > 0
        ? tasteDevs
            .map((d) => `<button type="button" class="rec-tag-pill ${activeDevFilter === d.dev ? "active" : ""}" data-dev="${esc(d.dev)}"><span>🏢 ${esc(d.dev)}</span><span class="sub">${d.count} игр</span></button>`)
            .join("")
        : `<span style="font-size:11.5px;color:var(--text-sub)">Определяются любимые студии...</span>`;
    devsEl.querySelectorAll<HTMLElement>(".rec-tag-pill").forEach((b) => {
      b.addEventListener("click", () => {
        const dv = b.dataset.dev ?? "";
        activeDevFilter = activeDevFilter === dv ? "" : dv;
        activeTagFilter = "";
        displayLimit = 24;
        renderView(root, state);
      });
    });
  }

  const baseVisible = candidates.filter((c) => !hiddenAppIds.has(c.appid) && !(hideWishlisted && wishlistSet.has(c.appid)));
  const enriched = baseVisible.map((c) => {
    const bp = candidatePrices[String(c.appid)] ?? null;
    return {
      ...c,
      priceFinal: bp ? bp.final : null,
      priceInitial: bp ? bp.initial : null,
      discount: bp ? bp.discount : 0,
      inWish: wishlistSet.has(c.appid),
    };
  });

  const modeSets: Record<RecMode, typeof enriched> = {
    top: enriched,
    gems: enriched.filter((c) => c.isGem),
    devs: enriched.filter((c) => Boolean(c.matchedDev)),
    sale: enriched.filter((c) => c.discount > 0),
  };

  const modesEl = root.querySelector("#recModes");
  if (modesEl) {
    const modeDefs: Array<{ id: RecMode; label: string; cnt: number }> = [
      { id: "top", label: "🔥 Точное попадание", cnt: modeSets.top.length },
      { id: "gems", label: "💎 Скрытые жемчужины", cnt: modeSets.gems.length },
      { id: "devs", label: "🏢 От любимых студий", cnt: modeSets.devs.length },
      { id: "sale", label: "🏷️ Сейчас по скидке", cnt: modeSets.sale.length },
    ];
    modesEl.innerHTML = modeDefs
      .map((m) => `<button type="button" class="rec-mtab ${activeMode === m.id ? "active" : ""}" data-mode="${m.id}"><span>${m.label}</span><span class="cnt">(${m.cnt})</span></button>`)
      .join("");
    modesEl.querySelectorAll<HTMLElement>(".rec-mtab").forEach((b) => {
      b.addEventListener("click", () => {
        activeMode = (b.dataset.mode as RecMode) ?? "top";
        displayLimit = 24;
        renderView(root, state);
      });
    });
  }

  const wishCount = enriched.filter((c) => c.inWish).length;
  const btnWish = root.querySelector("#recBtnWish");
  if (btnWish) {
    btnWish.classList.toggle("active", hideWishlisted);
    btnWish.textContent = hideWishlisted
      ? `⭐ Желаемое скрыто (${wishCount})`
      : wishCount > 0
        ? `⭐ Скрыть желаемое (${wishCount})`
        : "⭐ Желаемое";
  }

  const q = searchQ.trim().toLowerCase();
  const list = modeSets[activeMode].filter((c) => {
    if (activeTagFilter && !c.matchedTags.includes(activeTagFilter) && !c.extraTags.includes(activeTagFilter)) return false;
    if (activeDevFilter && c.matchedDev !== activeDevFilter && c.dev !== activeDevFilter) return false;
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.dev.toLowerCase().includes(q) ||
      c.matchedTags.some((t) => t.toLowerCase().includes(q)) ||
      c.matchedAnchors.some((a) => a.toLowerCase().includes(q))
    );
  });

  list.sort((a, b) => {
    if (sortBy === "rating") return (b.rating ?? -1) - (a.rating ?? -1) || b.rawScore - a.rawScore;
    if (sortBy === "discount") return b.discount - a.discount || b.rawScore - a.rawScore;
    if (sortBy === "priceAsc") {
      const pa = a.priceFinal === null ? 1e9 : a.priceFinal;
      const pb = b.priceFinal === null ? 1e9 : b.priceFinal;
      return pa - pb || b.rawScore - a.rawScore;
    }
    if (activeMode === "gems") {
      return (b.rating ?? 0) * 1.4 + b.rawScore * 0.5 - ((a.rating ?? 0) * 1.4 + a.rawScore * 0.5);
    }
    return b.rawScore - a.rawScore;
  });

  const visible = list.slice(0, displayLimit);
  const filterNote = activeTagFilter ? ` • тег #${activeTagFilter}` : activeDevFilter ? ` • студия ${activeDevFilter}` : "";
  const cntLbl = root.querySelector("#recCountLbl");
  if (cntLbl) cntLbl.textContent = `Показано ${visible.length} из ${list.length}${filterNote}`;

  const grid = root.querySelector("#recGrid");
  const moreBar = root.querySelector("#recMoreBar");
  if (!grid) return;

  if (visible.length === 0) {
    grid.innerHTML = `<div style="font-size:13px;color:var(--text-sub);grid-column:1/-1;padding:16px 6px">${
      isBuilding
        ? "⏳ Собираю персональный пул рекомендаций..."
        : activeMode === "sale"
          ? "Среди текущих топ-рекомендаций сейчас нет активных скидок."
          : "По выбранным фильтрам игр не нашлось."
    }</div>`;
    if (moreBar) moreBar.innerHTML = "";
    return;
  }

  grid.innerHTML = visible
    .map((c) => {
      const mClr = c.matchPct >= 88 ? "#34D399" : c.matchPct >= 75 ? "#38BDF8" : "#FACC15";
      const reasons: string[] = [];
      if (c.matchedAnchors.length) {
        const shown = c.matchedAnchors.slice(0, 2).join(", ") + (c.matchedAnchors.length > 2 ? ` +${c.matchedAnchors.length - 2}` : "");
        reasons.push(`<div class="rec-reason" style="--r-clr:#38BDF8">🔗 Похожа на: <b>${esc(shown)}</b></div>`);
      }
      if (c.matchedDev) reasons.push(`<div class="rec-reason" style="--r-clr:#FACC15">🏢 Студия: <b>${esc(c.matchedDev)}</b></div>`);
      if (c.matchedTags.length) reasons.push(`<div class="rec-reason" style="--r-clr:#A855F7">🏷️ Теги: <b>${esc(c.matchedTags.slice(0, 3).join(" · "))}</b></div>`);

      let priceHtml = `<span class="rec-price muted">Открыть в Steam</span>`;
      if (c.priceFinal !== null) {
        if (c.priceFinal > 0) {
          priceHtml =
            `<span class="rec-price">${esc(fmtMoney(c.priceFinal, reg))}</span>` +
            (c.discount > 0 && (c.priceInitial ?? 0) > c.priceFinal
              ? `<span class="rec-price-old">${esc(fmtMoney(c.priceInitial, reg))}</span>`
              : "");
        } else {
          priceHtml = `<span class="rec-price free">Free / Н/Д</span>`;
        }
      }

      return `
      <div class="rec-item" data-cid="${c.appid}">
        <div>
          <div class="rec-img-wrap" data-open="${c.appid}">
            <img src="${headerUrl(c.appid)}" alt="${esc(c.name)}" loading="lazy">
            <div class="rec-img-grad"></div>
            <span class="rec-badge-match" style="--m-clr:${mClr}">${c.matchPct}%</span>
            <div class="rec-top-right">
              ${c.inWish ? `<span class="rec-badge-wish">⭐ Желаемое</span>` : ""}
              <button type="button" class="rec-hide-btn" data-hide="${c.appid}" title="Скрыть / Уже играл">✕</button>
            </div>
            <div class="rec-bot-left">
              ${c.rating != null ? `<span class="rec-badge-rat">★ ${c.rating}%${c.totalRev ? ` · ${fmtCompactNum(c.totalRev)}` : ""}</span>` : ""}
              ${c.isGem ? `<span class="rec-badge-gem">💎 Gem</span>` : ""}
            </div>
            ${c.discount > 0 ? `<span class="rec-badge-disc">-${c.discount}%</span>` : ""}
          </div>
          <div class="rec-body">
            <div class="rec-name" data-open="${c.appid}" title="${esc(c.name)}">${esc(c.name)}</div>
            ${c.dev ? `<div class="rec-dev">${esc(c.dev)}${c.owners ? ` • ${esc(c.owners)}` : ""}</div>` : ""}
            <div class="rec-reasons">${reasons.join("")}</div>
          </div>
        </div>
        <div class="rec-foot">
          <div class="rec-price-box">${priceHtml}</div>
          <div class="rec-acts">
            <button type="button" class="rec-link" data-open="${c.appid}">Инфо</button>
            <a class="rec-link" href="https://store.steampowered.com/app/${c.appid}/" target="_blank" rel="noopener">Steam ↗</a>
          </div>
        </div>
      </div>`;
    })
    .join("");

  grid.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    img.addEventListener("error", () => { img.style.opacity = "0.15"; });
  });
  grid.querySelectorAll<HTMLElement>("[data-open]").forEach((el) => {
    el.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).closest("[data-hide]")) return;
      const cand = candidates.find((x) => x.appid === Number(el.dataset.open));
      if (cand) void openRecDetailModal(cand);
    });
  });
  grid.querySelectorAll<HTMLElement>("[data-hide]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      hiddenAppIds.add(Number(btn.dataset.hide));
      void idbSet(HIDDEN_KEY, Array.from(hiddenAppIds), 0);
      renderView(root, state);
    });
  });

  if (moreBar) {
    if (list.length > visible.length) {
      const left = list.length - visible.length;
      moreBar.innerHTML = `<button type="button" id="recShowMore" class="rec-btn">Показать ещё (${Math.min(24, left)} из ${left})</button>`;
      moreBar.querySelector("#recShowMore")?.addEventListener("click", () => {
        displayLimit += 24;
        renderView(root, state);
      });
    } else {
      moreBar.innerHTML = "";
    }
  }
}

export const recommendView: ViewModule = {
  mount(root, state) {
    currentRoot = root;
    currentState = state;
    displayLimit = 24;
    activeTagFilter = "";
    activeDevFilter = "";

    if (lastSteamId !== state.steamId) {
      lastSteamId = state.steamId;
      disabledAnchors = new Set();
      candidates = [];
      candidatePrices = {};
      wishlistSet = new Set();
      lastBuiltMetaCount = -1;
    }

    const regionOpts = Object.values(REGIONS)
      .map((r) => `<option value="${esc(r.id)}">${esc(r.label)}</option>`)
      .join("");

    root.innerHTML = `
      <div class="rec-wrap">
        <div class="rec-card">
          <div class="rec-top">
            <div>
              <div class="rec-title">🎯 Умные рекомендации — ${esc(state.nickname)}</div>
              <div class="rec-sub">Игры, которых нет на аккаунте: More Like This от Valve + редкие теги + любимые студии + скидки</div>
            </div>
            <div class="rec-controls">
              <select id="recRegion" class="rec-select" title="Регион магазина и валюта">${regionOpts}</select>
              <button type="button" id="recBtnWish" class="rec-btn">⭐ Скрыть желаемое</button>
              <button type="button" id="recBtnRebuild" class="rec-btn">🔄 Пересчитать</button>
            </div>
          </div>
          <div id="recProg" class="rec-prog hidden">
            <div id="recProgTxt" class="rec-prog-txt">Подбираю игры...</div>
            <div class="rec-track"><div id="recProgFill" class="rec-fill"></div></div>
          </div>
        </div>

        <div class="rec-card">
          <div class="rec-anchors-head">
            <div class="rec-sec-t" style="margin-bottom:0">// ЯКОРНЫЕ ИГРЫ ПРОФИЛЯ (КЛИК — ВКЛ / ВЫКЛ)</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" id="recPresetAll" class="rec-btn rec-btn-sm">Все Топ-12</button>
              <button type="button" id="recPresetSingle" class="rec-btn rec-btn-sm">🎯 Без онлайн-сессионок</button>
              <button type="button" id="recBtnRestore" class="rec-btn rec-btn-sm hidden">👁 Вернуть скрытые</button>
            </div>
          </div>
          <div id="recAnchors" class="rec-chips"></div>

          <div class="rec-dna-grid">
            <div>
              <div class="rec-sec-t">// ДНК ВКУСА: СПЕЦИФИЧНЫЕ ТЕГИ (КЛИК = ФИЛЬТР)</div>
              <div id="recDnaTags" class="rec-chips"></div>
            </div>
            <div>
              <div class="rec-sec-t">// ЛЮБИМЫЕ СТУДИИ (КЛИК = ФИЛЬТР)</div>
              <div id="recDnaDevs" class="rec-chips"></div>
            </div>
          </div>
        </div>

        <div class="rec-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            <div class="rec-sec-t" style="margin-bottom:0">// ПОДБОРКА НОВЫХ ИГР</div>
            <div id="recCountLbl" style="font-size:11.5px;color:var(--text-sub)"></div>
          </div>
          <div id="recModes" class="rec-modes"></div>
          <div class="rec-toolbar">
            <div class="rec-search"><input id="recSearch" type="text" value="${esc(searchQ)}" placeholder="Поиск по названию, студии, тегу или похожей игре..."></div>
            <select id="recSort" class="rec-select">
              <option value="score">Сортировка: По совпадению ↓</option>
              <option value="rating">Сортировка: По рейтингу ★ ↓</option>
              <option value="discount">Сортировка: По скидке % ↓</option>
              <option value="priceAsc">Сортировка: Сначала дешевле ↑</option>
            </select>
          </div>
          <div id="recGrid" class="rec-grid"></div>
          <div id="recMoreBar" class="rec-more-bar"></div>
        </div>
      </div>
    `;

    const regSel = root.querySelector<HTMLSelectElement>("#recRegion");
    if (regSel) {
      regSel.value = getRegionConfig().id;
      regSel.addEventListener("change", () => setRegion(regSel.value as RegionId));
    }

    const sortEl = root.querySelector<HTMLSelectElement>("#recSort");
    const searchEl = root.querySelector<HTMLInputElement>("#recSearch");
    if (sortEl) sortEl.value = sortBy;
    searchEl?.addEventListener("input", () => { searchQ = searchEl.value; displayLimit = 24; renderView(root, state); });
    sortEl?.addEventListener("change", () => { sortBy = sortEl.value; renderView(root, state); });
    root.querySelector("#recBtnWish")?.addEventListener("click", () => { hideWishlisted = !hideWishlisted; displayLimit = 24; renderView(root, state); });
    root.querySelector("#recBtnRebuild")?.addEventListener("click", () => void buildRecommendations(root, state));
    root.querySelector("#recPresetAll")?.addEventListener("click", () => { disabledAnchors.clear(); displayLimit = 24; void buildRecommendations(root, state); });
    root.querySelector("#recPresetSingle")?.addEventListener("click", () => {
      disabledAnchors.clear();
      getAnchorPool(state).forEach((g) => { if (isSessionGame(g)) disabledAnchors.add(g.appid); });
      displayLimit = 24;
      void buildRecommendations(root, state);
    });
    root.querySelector("#recBtnRestore")?.addEventListener("click", () => {
      hiddenAppIds.clear();
      void idbSet(HIDDEN_KEY, [], 0);
      renderView(root, state);
    });

    void idbGet<number[]>(HIDDEN_KEY).then((saved) => {
      if (saved && currentRoot === root) {
        hiddenAppIds = new Set(saved);
        renderView(root, state);
      }
    });

    computeTasteProfile(state);
    renderView(root, state);

    if (candidates.length === 0 || lastBuiltMetaCount < state.metaLoaded) {
      void buildRecommendations(root, state);
    } else {
      void loadCandidatePrices(root, state, candidates);
    }
  },

  onRegionChange(_reg, state) {
    currentState = state;
    if (!currentRoot) return;
    candidatePrices = {};
    renderView(currentRoot, state);
    if (candidates.length > 0) void loadCandidatePrices(currentRoot, state, candidates);
  },

  onDataUpdate(state) {
    currentState = state;
    if (!currentRoot) return;
    computeTasteProfile(state);
    renderView(currentRoot, state);
    if (!isBuilding && state.metaTotal > 0 && state.metaLoaded >= state.metaTotal && lastBuiltMetaCount < state.metaTotal) {
      void buildRecommendations(currentRoot, state);
    }
  },

  unmount() {
    buildSess++;
    priceSess++;
    metaSess++;
    isBuilding = false;
    currentRoot = null;
  },
};
