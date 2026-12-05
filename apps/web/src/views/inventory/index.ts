import "./style.css";
import { REGIONS, type RegionId } from "@steam-hub/shared";
import { hubClient, type InventoryApiResponse } from "../../api/hubClient.js";
import { idbGet, idbSet } from "../../storage/idbCache.js";
import { getRegionConfig, setRegion, type AppState } from "../../store/appStore.js";
import { esc, fmtMoney } from "../../utils/format.js";
import type { ViewModule } from "../types.js";

type InvItem = InventoryApiResponse["items"][number];

interface InvGameStatus {
  count: number;
  loadedAssets: number;
  private: boolean;
  rateLimited: boolean;
  more: boolean;
  lastAssetId: string;
}

interface InvCachePayload {
  items: InvItem[];
  status: Record<number, InvGameStatus>;
}

const INV_TTL_MS = 30 * 60 * 1000;
const INV_GAMES = [
  { appid: 730, label: "CS2", bulk: true },
  { appid: 570, label: "Dota 2", bulk: true },
  { appid: 440, label: "TF2", bulk: true },
  { appid: 252490, label: "Rust", bulk: true },
  { appid: 753, label: "Steam", bulk: false },
] as const;
const GAME_LABELS: Record<number, string> = Object.fromEntries(INV_GAMES.map((g) => [g.appid, g.label]));

let currentRoot: HTMLElement | null = null;
let loadSess = 0;
let bulkSess = 0;
let invItems: InvItem[] = [];
let invStatus: Record<number, InvGameStatus> = {};
let bulkPrices: Record<number, Record<string, number>> = {};
let liveUsdRate = 43.0;
let localItemPrices: Record<string, number> = {};
let activeGame = 0;
let onlyMarketable = false;
let searchQ = "";
let sortBy = "totalDesc";
let displayLimit = 240;
let isBusy = false;

function itemPriceCacheKey(): string {
  return `item_prices_v2:${getRegionConfig().currency}`;
}

function showNotice(root: HTMLElement, msg: string): void {
  const box = root.querySelector("#invNotice");
  const txt = root.querySelector("#invNoticeTxt");
  if (!box || !txt) return;
  if (!msg) {
    box.classList.add("hidden");
    txt.textContent = "";
    return;
  }
  txt.textContent = msg;
  box.classList.remove("hidden");
}

function hideProgress(root: HTMLElement): void {
  root.querySelector("#invProg")?.classList.add("hidden");
  root.querySelector("#invBtnStop")?.classList.add("hidden");
}

function mergeItems(newItems: readonly InvItem[]): void {
  if (newItems.length === 0) return;
  const index = new Map<string, number>();
  invItems.forEach((it, i) => index.set(`${it.appid}::${it.hashName || it.name}`, i));
  for (const ni of newItems) {
    const k = `${ni.appid}::${ni.hashName || ni.name}`;
    const pos = index.get(k);
    if (pos !== undefined && invItems[pos]) {
      invItems[pos]!.count += Math.max(1, ni.count);
    } else {
      index.set(k, invItems.length);
      invItems.push({ ...ni });
    }
  }
}

function estimateSteamItemPrice(it: InvItem): number | null {
  if (!it.marketable || it.appid !== 753) return null;
  const meta = `${it.type} ${it.name} ${it.hashName}`.toLowerCase();
  let usd = 0.028;
  if (meta.includes("металлическая") || meta.includes("foil")) usd = 0.27;
  else if (meta.includes("набор карточек") || meta.includes("booster pack")) usd = 0.14;
  else if (meta.includes("редкий") || meta.includes("rare")) usd = 0.18;
  else if (meta.includes("необычный") || meta.includes("uncommon")) usd = 0.07;
  else if (meta.includes("карточка") || meta.includes("trading card")) usd = 0.035;
  const rate = liveUsdRate > 0 ? liveUsdRate : getRegionConfig().rateFallback;
  return Math.max(0.01, Math.round(usd * rate * 100) / 100);
}

function getPriceInfo(it: InvItem): { unit: number | null; exact: boolean } {
  if (!it.marketable) return { unit: null, exact: false };
  const bulkMap = bulkPrices[it.appid];
  if (bulkMap && typeof bulkMap[it.hashName] === "number") {
    return { unit: bulkMap[it.hashName]!, exact: true };
  }
  const lk = `${it.appid}_${it.hashName}`;
  if (typeof localItemPrices[lk] === "number") {
    return { unit: localItemPrices[lk]!, exact: true };
  }
  const est = estimateSteamItemPrice(it);
  if (est !== null) return { unit: est, exact: false };
  return { unit: null, exact: false };
}

function findNextLoadableGame(): number {
  if (activeGame && invStatus[activeGame]?.more && invStatus[activeGame]?.lastAssetId) return activeGame;
  if (invStatus[753]?.more && invStatus[753]?.lastAssetId) return 753;
  for (const g of INV_GAMES) {
    if (invStatus[g.appid]?.more && invStatus[g.appid]?.lastAssetId) return g.appid;
  }
  return 0;
}

async function loadBulkPricesForCurrentRegion(root: HTMLElement, state: AppState): Promise<void> {
  const myBulkSess = ++bulkSess;
  const reg = getRegionConfig();
  bulkPrices = {};
  liveUsdRate = reg.rateFallback;
  localItemPrices = (await idbGet<Record<string, number>>(itemPriceCacheKey())) ?? {};

  await Promise.all(
    INV_GAMES.filter((g) => g.bulk).map(async (g) => {
      try {
        const res = await hubClient.fetchMarketPrices(g.appid, reg.currency);
        if (myBulkSess !== bulkSess || currentRoot !== root) return;
        if (res.rate > 0) liveUsdRate = res.rate;
        bulkPrices[g.appid] = res.prices;
      } catch {
        // non-fatal
      }
    }),
  );

  if (myBulkSess === bulkSess && currentRoot === root) renderInventory(root, state);
}

function renderInventory(root: HTMLElement, state: AppState): void {
  const reg = getRegionConfig();
  const regSel = root.querySelector<HTMLSelectElement>("#invRegion");
  if (regSel && regSel.value !== reg.id) regSel.value = reg.id;

  const enriched = invItems.map((it) => {
    const pi = getPriceInfo(it);
    const total = pi.unit !== null ? Math.round(pi.unit * it.count * 100) / 100 : null;
    return { ...it, unit: pi.unit, exact: pi.exact, total };
  });

  let gamesFinalSum = 0;
  let gamesInitSum = 0;
  let gamesChecked = 0;
  let gamesPaid = 0;
  for (const g of state.games) {
    if (g.batchPriceDone) {
      gamesChecked++;
      const fin = Number(g.priceFinal ?? 0);
      const init = Number(g.priceInitial ?? fin);
      if (fin > 0 || init > 0) {
        gamesPaid++;
        gamesFinalSum += fin;
        gamesInitSum += init;
      }
    } else if (typeof g.price === "number") {
      gamesChecked++;
      if (g.price > 0) {
        gamesPaid++;
        gamesFinalSum += g.price;
        gamesInitSum += g.price;
      }
    }
  }

  const invSum = enriched.reduce((s, it) => s + (it.total ?? 0), 0);
  const invExactSum = enriched.filter((it) => it.exact).reduce((s, it) => s + (it.total ?? 0), 0);
  const hasEstimated = enriched.some((it) => it.unit !== null && !it.exact);
  const totalAccFinal = gamesFinalSum + invSum;
  const totalAccInit = gamesInitSum + invSum;
  const marketableCnt = enriched.filter((it) => it.marketable).reduce((s, x) => s + x.count, 0);
  const notExactMarketable = enriched.filter((it) => it.marketable && !it.exact);
  const mostExpensive =
    enriched.filter((it) => it.unit !== null).sort((a, b) => (b.unit ?? 0) - (a.unit ?? 0))[0] ?? null;

  const kpisEl = root.querySelector("#invKpis");
  if (kpisEl) {
    kpisEl.innerHTML = [
      { l: `СТОИМОСТЬ АККАУНТА (СЕЙЧАС • ${reg.currency})`, v: fmtMoney(totalAccFinal, reg, true), s: `Без скидок: ${fmtMoney(totalAccInit, reg, true)} (Игры + Инвентарь)`, c: "#FACC15" },
      { l: "СТОИМОСТЬ ИГР (СЕЙЧАС)", v: fmtMoney(gamesFinalSum, reg, true), s: `Без скидок: ${fmtMoney(gamesInitSum, reg, true)} • Проверено ${gamesChecked}/${state.games.length} (платных: ${gamesPaid})`, c: "#38BDF8" },
      { l: "СТОИМОСТЬ ИНВЕНТАРЯ", v: `${hasEstimated ? "~" : ""}${fmtMoney(invSum, reg)}`, s: `Точно: ${fmtMoney(invExactSum, reg)} • Продаваемых вещей: ${marketableCnt}`, c: "#34D399" },
      { l: "САМЫЙ ДОРОГОЙ ПРЕДМЕТ", v: mostExpensive ? `${mostExpensive.exact ? "" : "~"}${fmtMoney(mostExpensive.unit, reg)}` : "—", s: mostExpensive ? mostExpensive.name : "Нет оценённых предметов", c: "#A855F7" },
    ]
      .map((k) => `<div class="inv-kpi" style="--k-clr:${k.c}"><div class="inv-kl">${esc(k.l)}</div><div class="inv-kv">${esc(k.v)}</div><div class="inv-ks">${esc(k.s)}</div></div>`)
      .join("");
  }

  const btnLoadMore = root.querySelector<HTMLButtonElement>("#invBtnLoadMore");
  const moreAppId = findNextLoadableGame();
  if (btnLoadMore) {
    if (moreAppId) {
      const st = invStatus[moreAppId];
      const loaded = st?.loadedAssets ?? 0;
      const total = st?.count ?? loaded;
      const rem = Math.max(0, total - loaded);
      btnLoadMore.textContent =
        rem > 0
          ? `📥 Догрузить ${GAME_LABELS[moreAppId] ?? moreAppId} (+${rem})`
          : `📥 Догрузить остальные ${GAME_LABELS[moreAppId] ?? moreAppId}`;
      btnLoadMore.classList.remove("hidden");
      btnLoadMore.disabled = isBusy;
    } else {
      btnLoadMore.classList.add("hidden");
    }
  }

  const btnPriceRest = root.querySelector<HTMLButtonElement>("#invBtnPriceRest");
  if (btnPriceRest) {
    btnPriceRest.textContent =
      notExactMarketable.length > 0
        ? `💰 Уточнить через Steam (${notExactMarketable.length})`
        : "✅ Все цены точные";
    btnPriceRest.disabled = isBusy || notExactMarketable.length === 0;
  }
  const btnReload = root.querySelector<HTMLButtonElement>("#invBtnReload");
  if (btnReload) btnReload.disabled = isBusy;

  const gBar = root.querySelector("#invGamesBar");
  if (gBar) {
    const allCount = enriched.reduce((s, x) => s + x.count, 0);
    const tabsData = [
      { appid: 0, label: "Все игры", loaded: allCount, sum: invSum, mktCount: marketableCnt, st: undefined as InvGameStatus | undefined },
      ...INV_GAMES.map((g) => {
        const sub = enriched.filter((x) => x.appid === g.appid);
        return {
          appid: g.appid,
          label: g.label,
          loaded: sub.reduce((s, x) => s + x.count, 0),
          sum: sub.reduce((s, x) => s + (x.total ?? 0), 0),
          mktCount: sub.filter((x) => x.marketable).reduce((s, x) => s + x.count, 0),
          st: invStatus[g.appid],
        };
      }),
    ];
    gBar.innerHTML = tabsData
      .map((t) => {
        let note = `${t.loaded}`;
        if (t.st?.private) note = "🔒";
        else if (t.st?.rateLimited && t.loaded === 0) note = "⏳";
        else if (t.st?.more && t.st.count > t.st.loadedAssets) note = `${t.st.loadedAssets || t.loaded}/${t.st.count}`;
        const sumStr = t.sum > 0 ? ` • ${fmtMoney(t.sum, reg)}` : "";
        return `<button type="button" class="inv-gtab ${activeGame === t.appid ? "active" : ""}" data-app="${t.appid}"><span>${esc(t.label)}</span><span class="sub">(${note}${sumStr})</span></button>`;
      })
      .join("");
    gBar.querySelectorAll<HTMLElement>(".inv-gtab").forEach((b) => {
      b.addEventListener("click", () => {
        activeGame = Number(b.dataset.app);
        displayLimit = 240;
        renderInventory(root, state);
      });
    });
  }

  const q = searchQ.trim().toLowerCase();
  const filtered = enriched.filter((it) => {
    if (activeGame && it.appid !== activeGame) return false;
    if (onlyMarketable && !it.marketable) return false;
    if (!q) return true;
    return it.name.toLowerCase().includes(q) || it.hashName.toLowerCase().includes(q) || it.type.toLowerCase().includes(q);
  });

  filtered.sort((a, b) => {
    if (sortBy === "totalDesc") return (b.total ?? -1) - (a.total ?? -1) || b.count - a.count;
    if (sortBy === "unitDesc") return (b.unit ?? -1) - (a.unit ?? -1) || b.count - a.count;
    if (sortBy === "countDesc") return b.count - a.count || (b.total ?? -1) - (a.total ?? -1);
    return a.name.localeCompare(b.name);
  });

  const visible = filtered.slice(0, displayLimit);
  const cntLbl = root.querySelector("#invCountLbl");
  if (cntLbl) {
    cntLbl.textContent =
      filtered.length > visible.length
        ? `Показано ${visible.length} из ${filtered.length} позиций`
        : `Показано позиций: ${filtered.length}`;
  }

  const grid = root.querySelector("#invGrid");
  const moreBar = root.querySelector("#invMoreBar");
  if (!grid) return;

  if (filtered.length === 0) {
    const anyPrivate = Object.values(invStatus).some((s) => s.private);
    grid.innerHTML = `<div style="font-size:13px;color:var(--text-sub);grid-column:1/-1;padding:12px 4px">${
      anyPrivate
        ? "🔒 Инвентарь закрыт настройками приватности Steam. Откройте «Инвентарь» для всех в настройках профиля."
        : "В этом разделе пока нет предметов (если рядом с игрой значок ⏳ — нажмите «↺ Обновить»)."
    }</div>`;
    if (moreBar) moreBar.innerHTML = "";
    return;
  }

  grid.innerHTML = visible
    .map((it) => {
      const imgUrl = it.icon ? `https://community.fastly.steamstatic.com/economy/image/${it.icon}/256fx256f` : "";
      const clr = it.color || "#38BDF8";
      const marketUrl =
        it.marketable && it.hashName
          ? `https://steamcommunity.com/market/listings/${it.appid}/${encodeURIComponent(it.hashName)}`
          : `https://steamcommunity.com/profiles/${state.steamId}/inventory/#${it.appid}`;

      let priceHtml = `<span class="inv-price muted">Не продаётся</span>`;
      if (it.marketable) {
        if (it.total !== null) {
          const pref = it.exact ? "" : "~";
          const cls = it.exact ? "inv-price" : "inv-price est";
          priceHtml =
            `<span class="${cls}">${pref}${fmtMoney(it.total, reg)}</span>` +
            (it.count > 1 ? `<span class="inv-unit">${pref}${fmtMoney(it.unit, reg)} / шт</span>` : `<span class="inv-unit">ТП Steam ↗</span>`);
        } else {
          priceHtml = `<span class="inv-price muted">Нет цены</span><span class="inv-unit">ТП Steam ↗</span>`;
        }
      }

      return `
      <a class="inv-item" style="--it-clr:${clr}" href="${marketUrl}" target="_blank" rel="noopener">
        <div class="inv-item-img-wrap">
          ${it.count > 1 ? `<span class="inv-cnt-badge">×${it.count}</span>` : ""}
          <span class="inv-game-badge">${GAME_LABELS[it.appid] ?? it.appid}</span>
          ${imgUrl ? `<img src="${imgUrl}" alt="" loading="lazy">` : ""}
        </div>
        <div>
          <div class="inv-it-name" title="${esc(it.name)}">${esc(it.name)}</div>
          <div class="inv-it-type">${esc(it.type || GAME_LABELS[it.appid] || "")}</div>
        </div>
        <div class="inv-it-foot">${priceHtml}</div>
      </a>`;
    })
    .join("");

  grid.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    img.addEventListener("error", () => { img.style.display = "none"; });
  });

  if (moreBar) {
    if (filtered.length > visible.length) {
      const left = filtered.length - visible.length;
      moreBar.innerHTML = `<button type="button" id="invShowMoreBtn" class="inv-btn">Показать ещё (${Math.min(240, left)} из ${left})</button>`;
      moreBar.querySelector("#invShowMoreBtn")?.addEventListener("click", () => {
        displayLimit += 240;
        renderInventory(root, state);
      });
    } else {
      moreBar.innerHTML = "";
    }
  }
}

async function loadAllInventories(root: HTMLElement, state: AppState, forceRefresh: boolean): Promise<void> {
  const mySess = ++loadSess;
  isBusy = true;
  showNotice(root, "");
  const prog = root.querySelector("#invProg");
  const txt = root.querySelector("#invProgTxt");
  const fill = root.querySelector<HTMLElement>("#invProgFill");
  root.querySelector("#invBtnStop")?.classList.add("hidden");

  const bulkTask = loadBulkPricesForCurrentRegion(root, state);
  const invCacheKey = `inv_v2:${state.steamId}`;
  const cached = !forceRefresh ? await idbGet<InvCachePayload>(invCacheKey) : null;
  if (mySess !== loadSess || currentRoot !== root) return;

  if (cached && Array.isArray(cached.items)) {
    invItems = cached.items;
    invStatus = cached.status;
    renderInventory(root, state);
    await bulkTask;
    if (mySess === loadSess && currentRoot === root) {
      isBusy = false;
      hideProgress(root);
      renderInventory(root, state);
    }
    return;
  }

  prog?.classList.remove("hidden");
  if (txt) txt.textContent = "Загружаю инвентари (CS2, Dota 2, TF2, Rust, Steam) и базу цен...";
  if (fill) fill.style.width = "18%";

  invItems = [];
  invStatus = {};
  let doneInv = 0;
  renderInventory(root, state);

  for (const g of INV_GAMES) {
    if (mySess !== loadSess || currentRoot !== root) return;
    try {
      const res = await hubClient.fetchInventory(state.steamId, g.appid);
      if (mySess !== loadSess || currentRoot !== root) return;
      invStatus[g.appid] = {
        count: res.totalCount,
        loadedAssets: res.loadedAssets || res.items.length,
        private: Boolean(res.private),
        rateLimited: Boolean(res.rateLimited),
        more: Boolean(res.more && res.lastAssetId),
        lastAssetId: res.lastAssetId,
      };
      mergeItems(res.items);
    } catch {
      invStatus[g.appid] = { count: 0, loadedAssets: 0, private: false, rateLimited: true, more: false, lastAssetId: "" };
    }
    doneInv++;
    if (fill) fill.style.width = `${20 + Math.round((doneInv / INV_GAMES.length) * 75)}%`;
    if (txt) txt.textContent = `Загружено инвентарей: ${doneInv} / ${INV_GAMES.length}...`;
    renderInventory(root, state);
  }

  await bulkTask;
  if (mySess !== loadSess || currentRoot !== root) return;
  isBusy = false;
  void idbSet(invCacheKey, { items: invItems, status: invStatus }, INV_TTL_MS);
  hideProgress(root);
  renderInventory(root, state);
}

async function loadRemainingItems(root: HTMLElement, state: AppState): Promise<void> {
  const appid = findNextLoadableGame();
  if (!appid) return;
  const st = invStatus[appid];
  if (!st?.more || !st.lastAssetId) return;

  const mySess = ++loadSess;
  isBusy = true;
  showNotice(root, "");
  const prog = root.querySelector("#invProg");
  const txt = root.querySelector("#invProgTxt");
  const fill = root.querySelector<HTMLElement>("#invProgFill");
  const btnStop = root.querySelector<HTMLButtonElement>("#invBtnStop");
  const invCacheKey = `inv_v2:${state.steamId}`;

  btnStop?.classList.remove("hidden");
  prog?.classList.remove("hidden");
  renderInventory(root, state);

  let stopped = false;
  if (btnStop) {
    btnStop.onclick = () => {
      stopped = true;
      loadSess++;
      isBusy = false;
      void idbSet(invCacheKey, { items: invItems, status: invStatus }, INV_TTL_MS);
      hideProgress(root);
      renderInventory(root, state);
    };
  }

  const label = GAME_LABELS[appid] ?? String(appid);
  let loops = 0;
  while (!stopped && mySess === loadSess && currentRoot === root && invStatus[appid]?.more && invStatus[appid]?.lastAssetId && loops < 15) {
    loops++;
    const cur = invStatus[appid]!;
    const total = Math.max(cur.count || 1, cur.loadedAssets || 1);
    const pct = Math.min(98, Math.round((cur.loadedAssets / total) * 100));
    if (txt) txt.textContent = `Догружаю ${label}: ${cur.loadedAssets} / ${total} предметов...`;
    if (fill) fill.style.width = `${Math.max(10, pct)}%`;

    try {
      const res = await hubClient.fetchInventory(state.steamId, appid, cur.lastAssetId);
      if (stopped || mySess !== loadSess || currentRoot !== root) return;
      if (res.rateLimited && res.items.length === 0) {
        isBusy = false;
        void idbSet(invCacheKey, { items: invItems, status: invStatus }, INV_TTL_MS);
        hideProgress(root);
        showNotice(root, `⚠️ Steam временно ограничил подгрузку ${label}. Загружено ${cur.loadedAssets} из ${total}.`);
        renderInventory(root, state);
        return;
      }
      mergeItems(res.items);
      const nextMore = Boolean(res.more && res.lastAssetId && res.lastAssetId !== cur.lastAssetId);
      invStatus[appid] = {
        ...cur,
        count: Math.max(cur.count, res.totalCount),
        loadedAssets: cur.loadedAssets + res.loadedAssets,
        more: nextMore,
        lastAssetId: nextMore ? res.lastAssetId : "",
      };
      void idbSet(invCacheKey, { items: invItems, status: invStatus }, INV_TTL_MS);
      renderInventory(root, state);
      if (nextMore) await new Promise((r) => setTimeout(r, 450));
    } catch {
      break;
    }
  }

  if (!stopped && mySess === loadSess && currentRoot === root) {
    isBusy = false;
    hideProgress(root);
    void idbSet(invCacheKey, { items: invItems, status: invStatus }, INV_TTL_MS);
    renderInventory(root, state);
  }
}

async function priceRemainingViaSteam(root: HTMLElement, state: AppState): Promise<void> {
  const mySess = ++loadSess;
  const reg = getRegionConfig();
  const targets = invItems.filter((it) => it.marketable && !getPriceInfo(it).exact);
  if (targets.length === 0) return;

  isBusy = true;
  showNotice(root, "");
  const prog = root.querySelector("#invProg");
  const txt = root.querySelector("#invProgTxt");
  const fill = root.querySelector<HTMLElement>("#invProgFill");
  const btnStop = root.querySelector<HTMLButtonElement>("#invBtnStop");

  btnStop?.classList.remove("hidden");
  prog?.classList.remove("hidden");
  renderInventory(root, state);

  let stopped = false;
  let foundCount = 0;
  if (btnStop) {
    btnStop.onclick = () => {
      stopped = true;
      loadSess++;
      isBusy = false;
      void idbSet(itemPriceCacheKey(), localItemPrices, 0);
      hideProgress(root);
      renderInventory(root, state);
    };
  }

  for (let i = 0; i < targets.length; i++) {
    if (stopped || mySess !== loadSess || currentRoot !== root) return;
    const it = targets[i]!;
    if (txt) txt.textContent = `Уточняю через Steam Market: ${i + 1} / ${targets.length} (${it.name})`;
    if (fill) fill.style.width = `${Math.round(((i + 1) / targets.length) * 100)}%`;

    try {
      const res = await hubClient.fetchItemPrice(it.appid, it.hashName, reg.currency);
      if (stopped || mySess !== loadSess || currentRoot !== root) return;
      if (res.rateLimited) {
        isBusy = false;
        void idbSet(itemPriceCacheKey(), localItemPrices, 0);
        hideProgress(root);
        showNotice(root, `⚠️ Steam Market ограничил частоту (429). Успели уточнить: ${foundCount} шт.`);
        renderInventory(root, state);
        return;
      }
      if (typeof res.price === "number") {
        localItemPrices[`${it.appid}_${it.hashName}`] = res.price;
        foundCount++;
        if (foundCount % 5 === 0) void idbSet(itemPriceCacheKey(), localItemPrices, 0);
        renderInventory(root, state);
      }
    } catch {
      // continue
    }
    if (i + 1 < targets.length) await new Promise((r) => setTimeout(r, 3100));
  }

  if (!stopped && currentRoot === root && mySess === loadSess) {
    isBusy = false;
    void idbSet(itemPriceCacheKey(), localItemPrices, 0);
    hideProgress(root);
    renderInventory(root, state);
  }
}

export const inventoryView: ViewModule = {
  mount(root, state) {
    currentRoot = root;
    activeGame = 0;
    displayLimit = 240;
    isBusy = false;
    liveUsdRate = getRegionConfig().rateFallback;

    const regionOpts = Object.values(REGIONS)
      .map((r) => `<option value="${esc(r.id)}">${esc(r.label)}</option>`)
      .join("");

    root.innerHTML = `
      <div class="inv-wrap">
        <div class="inv-card">
          <div class="inv-top">
            <div>
              <div class="inv-title">🎒 Инвентарь и стоимость аккаунта — ${esc(state.nickname)}</div>
              <div class="inv-sub">Сегодняшние цены библиотеки + инвентари CS2, Dota 2, TF2, Rust и Steam</div>
            </div>
            <div class="inv-controls">
              <select id="invRegion" class="inv-select" title="Регион магазина и валюта">${regionOpts}</select>
              <button type="button" id="invBtnLoadMore" class="inv-btn inv-btn-accent hidden">📥 Догрузить остальные</button>
              <button type="button" id="invBtnPriceRest" class="inv-btn">💰 Уточнить через Steam</button>
              <button type="button" id="invBtnReload" class="inv-btn">↺ Обновить</button>
            </div>
          </div>
          <div id="invProg" class="inv-prog hidden">
            <div class="inv-prog-row">
              <div id="invProgTxt" class="inv-prog-txt">Загрузка...</div>
              <button type="button" id="invBtnStop" class="inv-btn inv-btn-stop hidden" style="padding:4px 10px;font-size:11px">⏹ Стоп (сохранить)</button>
            </div>
            <div class="inv-track"><div id="invProgFill" class="inv-fill"></div></div>
          </div>
          <div id="invNotice" class="inv-notice hidden">
            <span id="invNoticeTxt"></span>
            <button type="button" id="invNoticeClose" class="inv-notice-close" title="Скрыть">✕</button>
          </div>
        </div>

        <div id="invKpis" class="inv-kpis"></div>

        <div class="inv-card">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
            <div class="inv-sec-t" style="margin-bottom:0">// ВИТРИНА ПРЕДМЕТОВ</div>
            <div id="invCountLbl" style="font-size:11.5px;color:var(--text-sub)"></div>
          </div>
          <div id="invGamesBar" class="inv-games-bar"></div>
          <div class="inv-toolbar">
            <div class="inv-search"><input id="invSearch" type="text" value="${esc(searchQ)}" placeholder="Поиск по названию или типу предмета..."></div>
            <button type="button" id="invBtnMkt" class="inv-btn ${onlyMarketable ? "active" : ""}">${onlyMarketable ? "💲 Только продаваемые" : "📦 Все предметы"}</button>
            <select id="invSort" class="inv-select">
              <option value="totalDesc">Сортировка: Общая цена ↓</option>
              <option value="unitDesc">Сортировка: Цена за штуку ↓</option>
              <option value="countDesc">Сортировка: По количеству ↓</option>
              <option value="name">Сортировка: По алфавиту A–Z</option>
            </select>
          </div>
          <div id="invGrid" class="inv-grid"></div>
          <div id="invMoreBar" class="inv-more-bar"></div>
        </div>
      </div>
    `;

    const regSel = root.querySelector<HTMLSelectElement>("#invRegion");
    if (regSel) {
      regSel.value = getRegionConfig().id;
      regSel.addEventListener("change", () => setRegion(regSel.value as RegionId));
    }

    const sortEl = root.querySelector<HTMLSelectElement>("#invSort");
    const searchEl = root.querySelector<HTMLInputElement>("#invSearch");
    const btnMkt = root.querySelector<HTMLButtonElement>("#invBtnMkt");
    if (sortEl) sortEl.value = sortBy;
    searchEl?.addEventListener("input", () => { searchQ = searchEl.value; displayLimit = 240; renderInventory(root, state); });
    sortEl?.addEventListener("change", () => { sortBy = sortEl.value; renderInventory(root, state); });
    btnMkt?.addEventListener("click", () => {
      onlyMarketable = !onlyMarketable;
      displayLimit = 240;
      btnMkt.classList.toggle("active", onlyMarketable);
      btnMkt.textContent = onlyMarketable ? "💲 Только продаваемые" : "📦 Все предметы";
      renderInventory(root, state);
    });
    root.querySelector("#invNoticeClose")?.addEventListener("click", () => showNotice(root, ""));
    root.querySelector("#invBtnLoadMore")?.addEventListener("click", () => void loadRemainingItems(root, state));
    root.querySelector("#invBtnPriceRest")?.addEventListener("click", () => void priceRemainingViaSteam(root, state));
    root.querySelector("#invBtnReload")?.addEventListener("click", () => void loadAllInventories(root, state, true));

    renderInventory(root, state);
    void loadAllInventories(root, state, false);
  },

  onRegionChange(_reg, state) {
    if (!currentRoot) return;
    showNotice(currentRoot, "");
    void loadBulkPricesForCurrentRegion(currentRoot, state);
    renderInventory(currentRoot, state);
  },

  onDataUpdate(state) {
    if (currentRoot) renderInventory(currentRoot, state);
  },

  unmount() {
    loadSess++;
    bulkSess++;
    isBusy = false;
    currentRoot = null;
  },
};
