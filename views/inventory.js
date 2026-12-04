(function () {
  const STYLE_ID = "style-view-inventory";
  const ITEM_PRICE_CACHE_PREFIX = "steam_hub_item_prices_v2_";
  const INV_CACHE_PREFIX = "steam_hub_inv_v2_";
  const INV_TTL_MS = 30 * 60 * 1000;

  const CSS = `
  .inv-wrap { display: flex; flex-direction: column; gap: 14px; }
  .inv-card {
    background: rgba(14, 22, 41, 0.90); border: 1.5px solid var(--border);
    border-radius: 16px; padding: 16px 18px; box-shadow: 0 14px 40px rgba(0,0,0,0.42);
  }
  .inv-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
  .inv-title { font-size: 18px; font-weight: 900; color: var(--text-main); }
  .inv-sub { font-size: 12px; color: var(--text-sub); margin-top: 2px; }
  .inv-sec-t { font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.7px; color: var(--accent); margin-bottom: 10px; }

  .inv-controls { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .inv-btn {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: all 0.15s; user-select: none;
  }
  .inv-btn:hover:not(:disabled) { border-color: var(--accent); background: #1A2847; }
  .inv-btn:disabled { opacity: 0.55; cursor: wait; }
  .inv-btn.active { background: rgba(56, 189, 248, 0.18); border-color: var(--accent); color: #fff; }
  .inv-btn-accent {
    background: rgba(56, 189, 248, 0.16); border-color: var(--accent); color: #E0F2FE;
  }
  .inv-btn-accent:hover:not(:disabled) { background: rgba(56, 189, 248, 0.28); }
  .inv-btn-stop { border-color: #F43F5E; color: #FECDD3; }

  .inv-prog { margin-top: 10px; }
  .inv-prog-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 6px; }
  .inv-prog-txt { font-size: 12px; font-weight: 700; color: var(--accent); }
  .inv-track { height: 7px; border-radius: 99px; background: var(--track); overflow: hidden; }
  .inv-fill { height: 100%; width: 0%; background: linear-gradient(90deg, var(--accent), var(--accent2)); transition: width 0.2s ease; }

  .inv-notice {
    margin-top: 10px; padding: 9px 12px; border-radius: 10px;
    background: rgba(250, 204, 21, 0.10); border: 1px solid rgba(250, 204, 21, 0.35);
    color: #FDE68A; font-size: 12px; font-weight: 600;
    display: flex; justify-content: space-between; align-items: center; gap: 10px;
  }
  .inv-notice-close {
    background: transparent; border: none; color: inherit; font-size: 14px; font-weight: 900;
    cursor: pointer; padding: 2px 6px; border-radius: 6px; opacity: 0.8;
  }
  .inv-notice-close:hover { opacity: 1; background: rgba(255,255,255,0.1); }

  /* 4 Summary Value Cards */
  .inv-kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 11px; }
  @media (max-width: 1050px) { .inv-kpis { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 580px)  { .inv-kpis { grid-template-columns: 1fr; } }
  .inv-kpi {
    background: var(--bg-card); border: 1px solid var(--border);
    border-top: 3.5px solid var(--k-clr, var(--accent)); border-radius: 13px; padding: 13px 15px;
    display: flex; flex-direction: column; justify-content: space-between; gap: 4px;
  }
  .inv-kl { font-size: 10.5px; font-weight: 800; color: var(--k-clr, var(--accent)); text-transform: uppercase; }
  .inv-kv { font-size: 23px; font-weight: 900; color: var(--text-main); line-height: 1.15; }
  .inv-ks { font-size: 11px; color: var(--text-sub); line-height: 1.35; }

  /* Game Tabs & Toolbar */
  .inv-games-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 7px; margin-bottom: 12px; }
  .inv-gtab {
    display: inline-flex; align-items: center; gap: 7px; padding: 7px 12px;
    border-radius: 10px; background: #101A30; border: 1.4px solid #26344F;
    color: var(--text-main); font-size: 12.5px; font-weight: 700; cursor: pointer; transition: all 0.15s;
  }
  .inv-gtab:hover { border-color: var(--accent); }
  .inv-gtab.active { background: rgba(56, 189, 248, 0.20); border-color: var(--accent); color: #fff; }
  .inv-gtab .sub { font-size: 11px; color: var(--text-sub); font-weight: 600; }

  .inv-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; }
  .inv-search { flex: 1 1 220px; }
  .inv-search input {
    width: 100%; background: #090E1A; border: 1.4px solid #26344F; border-radius: 9px;
    padding: 7px 12px; color: var(--text-main); font-size: 13px; outline: none;
  }
  .inv-search input:focus { border-color: var(--accent); }
  .inv-select {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 10px; border-radius: 9px; font-size: 12.5px; font-weight: 700; cursor: pointer;
  }
  .inv-select:hover { border-color: var(--accent); }

  /* Items Grid */
  .inv-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(175px, 1fr)); gap: 11px; }
  .inv-item {
    position: relative; display: flex; flex-direction: column; justify-content: space-between;
    background: #0B1325; border: 1.5px solid #26344F; border-top: 3px solid var(--it-clr, #38BDF8);
    border-radius: 12px; padding: 10px; text-decoration: none; color: inherit;
    transition: transform 0.15s, border-color 0.15s, box-shadow 0.15s;
  }
  .inv-item:hover {
    transform: translateY(-3px); border-color: var(--it-clr, var(--accent));
    box-shadow: 0 10px 24px rgba(0,0,0,0.6);
  }
  .inv-item-img-wrap {
    position: relative; height: 110px; display: flex; align-items: center; justify-content: center;
    background: radial-gradient(circle at center, rgba(255,255,255,0.06) 0%, transparent 72%);
    margin-bottom: 8px; border-radius: 8px;
  }
  .inv-item-img-wrap img { max-width: 92%; max-height: 102px; object-fit: contain; filter: drop-shadow(0 4px 10px rgba(0,0,0,0.6)); }
  .inv-cnt-badge {
    position: absolute; top: 4px; left: 4px; padding: 2px 6px; border-radius: 6px;
    background: rgba(7,11,20,0.88); border: 1px solid var(--border); font-size: 10.5px; font-weight: 800; color: #fff;
  }
  .inv-game-badge {
    position: absolute; top: 4px; right: 4px; padding: 2px 6px; border-radius: 6px;
    background: rgba(7,11,20,0.82); font-size: 9.5px; font-weight: 800; color: var(--text-sub);
  }
  .inv-it-name {
    font-size: 12px; font-weight: 800; color: var(--text-main); line-height: 1.25;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .inv-it-type { font-size: 10px; color: var(--text-sub); margin-top: 3px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .inv-it-foot {
    display: flex; justify-content: space-between; align-items: baseline; gap: 6px;
    margin-top: 8px; padding-top: 7px; border-top: 1px solid rgba(255,255,255,0.07);
  }
  .inv-price { font-size: 14px; font-weight: 900; color: #34D399; }
  .inv-price.est { color: #38BDF8; }
  .inv-price.muted { font-size: 11px; font-weight: 700; color: var(--text-dim); }
  .inv-unit { font-size: 10px; color: var(--text-sub); }
  .inv-more-bar { display: flex; justify-content: center; margin-top: 14px; }

  /* CRT Overrides */
  body.theme-crt .inv-card {
    background: rgba(16, 23, 18, 0.94) !important; border-color: #6DF5A4 !important;
    box-shadow: 0 0 22px rgba(109, 245, 164, 0.22);
  }
  body.theme-crt .inv-kpi,
  body.theme-crt .inv-item { background: #131C16 !important; border-color: #4DBB7A !important; }
  body.theme-crt .inv-kpi { border-top-color: #9EFFC4 !important; }
  body.theme-crt .inv-item { border-top-color: #6DF5A4 !important; }
  body.theme-crt .inv-kl, body.theme-crt .inv-price { color: #9EFFC4 !important; }
  body.theme-crt .inv-price.est { color: #6DF5A4 !important; opacity: 0.9; }
  body.theme-crt .inv-btn, body.theme-crt .inv-gtab, body.theme-crt .inv-search input, body.theme-crt .inv-select {
    background: #101813 !important; border-color: #4DBB7A !important; color: #9EFFC4 !important;
    font-family: 'Consolas', monospace;
  }
  body.theme-crt .inv-btn.active, body.theme-crt .inv-gtab.active, body.theme-crt .inv-btn-accent {
    background: rgba(109,245,164,0.22) !important; border-color: #9EFFC4 !important; color: #E8FFF1 !important;
  }
  body.theme-crt .inv-notice {
    background: rgba(109,245,164,0.10) !important; border-color: #6DF5A4 !important; color: #9EFFC4 !important;
  }
  `;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const INV_GAMES = [
    { appid: 730,    label: "CS2",    bulk: true },
    { appid: 570,    label: "Dota 2", bulk: true },
    { appid: 440,    label: "TF2",    bulk: true },
    { appid: 252490, label: "Rust",   bulk: true },
    { appid: 753,    label: "Steam",  bulk: false },
  ];
  const GAME_LABELS = Object.fromEntries(INV_GAMES.map(g => [g.appid, g.label]));

  function readJson(key, fallback) {
    try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch (_) { return fallback; }
  }
  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function getReg() {
    return window.SteamHub.getRegion ? window.SteamHub.getRegion() : { id: "ua", cc: "ua", currency: "UAH", symbol: "₴", prefix: false, rateFallback: 43.0, label: "🇺🇦 Украина (₴)" };
  }

  function fmtMoney(v, forceInt = false) {
    if (window.SteamHub.utils && window.SteamHub.utils.fmtMoney) {
      return window.SteamHub.utils.fmtMoney(v, forceInt);
    }
    const reg = getReg();
    const { fmtNum } = window.SteamHub.utils;
    const dec = forceInt ? 0 : (v >= 100 ? 0 : 2);
    const s = fmtNum(v, dec);
    return reg.prefix ? `${reg.symbol}${s}` : `${s} ${reg.symbol}`;
  }

  function getItemPriceCacheKey() {
    return ITEM_PRICE_CACHE_PREFIX + getReg().currency;
  }

  let currentRoot = null, currentState = null, loadSess = 0, bulkSess = 0;
  let invItems = [];
  let invStatus = {};
  let bulkPrices = {};
  let liveUsdRate = 43.0;
  let localItemPrices = {};
  let activeGame = 0;
  let onlyMarketable = false;
  let searchQ = "";
  let sortBy = "totalDesc";
  let displayLimit = 240;
  let isBusy = false;

  function showNotice(root, msg) {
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

  function hideProgress(root) {
    const prog = root.querySelector("#invProg");
    const btnStop = root.querySelector("#invBtnStop");
    if (prog) prog.classList.add("hidden");
    if (btnStop) btnStop.classList.add("hidden");
  }

  function mergeItems(newItems) {
    if (!Array.isArray(newItems) || !newItems.length) return;
    const index = new Map();
    for (let i = 0; i < invItems.length; i++) {
      const it = invItems[i];
      index.set(`${it.appid}::${it.hashName || it.name}`, i);
    }
    for (const ni of newItems) {
      const k = `${ni.appid}::${ni.hashName || ni.name}`;
      if (index.has(k)) {
        invItems[index.get(k)].count += Math.max(1, Number(ni.count || 1));
      } else {
        index.set(k, invItems.length);
        invItems.push({ ...ni });
      }
    }
  }

  // Approximate market value for Steam (753) cards/backgrounds scaled by current USD exchange rate
  function estimateSteamItemPrice(it) {
    if (!it.marketable || it.appid !== 753) return null;
    const meta = `${it.type || ""} ${it.name || ""} ${it.hashName || ""}`.toLowerCase();
    let usd = 0.028;
    if (meta.includes("металлическая") || meta.includes("foil")) usd = 0.27;
    else if (meta.includes("набор карточек") || meta.includes("booster pack")) usd = 0.14;
    else if (meta.includes("редкий") || meta.includes("rare")) usd = 0.18;
    else if (meta.includes("необычный") || meta.includes("uncommon")) usd = 0.07;
    else if (meta.includes("карточка") || meta.includes("trading card")) usd = 0.035;
    const rate = liveUsdRate > 0 ? liveUsdRate : getReg().rateFallback;
    return Math.max(0.01, Math.round(usd * rate * 100) / 100);
  }

  function getPriceInfo(it) {
    if (!it.marketable) return { unit: null, exact: false };
    const bulkMap = bulkPrices[it.appid];
    if (bulkMap && typeof bulkMap[it.hashName] === "number") {
      return { unit: bulkMap[it.hashName], exact: true };
    }
    const lk = `${it.appid}_${it.hashName}`;
    if (typeof localItemPrices[lk] === "number") {
      return { unit: localItemPrices[lk], exact: true };
    }
    const est = estimateSteamItemPrice(it);
    if (est !== null) return { unit: est, exact: false };
    return { unit: null, exact: false };
  }

  async function fetchInvChunk(steamId, appid, startAssetId, bustCache) {
    let u = `${window.SteamHub.WORKER_URL}/api/inventory?steamid=${encodeURIComponent(steamId)}&appid=${appid}&v=7`;
    if (startAssetId) u += `&start_assetid=${encodeURIComponent(startAssetId)}`;
    if (bustCache) u += `&t=${Date.now()}`;
    try {
      const r = await fetch(u);
      if (!r.ok) return { appid, rateLimited: true, totalCount: 0, loadedCount: 0, loadedAssets: 0, more: Boolean(startAssetId), lastAssetId: startAssetId || "", items: [] };
      return await r.json();
    } catch (_) {
      return { appid, rateLimited: true, totalCount: 0, loadedCount: 0, loadedAssets: 0, more: Boolean(startAssetId), lastAssetId: startAssetId || "", items: [] };
    }
  }

  async function loadBulkPricesForCurrentRegion(root, state) {
    const myBulkSess = ++bulkSess;
    const reg = getReg();
    bulkPrices = {};
    liveUsdRate = reg.rateFallback;
    localItemPrices = readJson(getItemPriceCacheKey(), {});

    await Promise.all(INV_GAMES.filter(g => g.bulk).map(async g => {
      const res = await window.SteamHub.api.fetchPrices(g.appid, reg.currency);
      if (myBulkSess !== bulkSess || !currentRoot) return;
      if (res && Number(res.rate) > 0) liveUsdRate = Number(res.rate);
      if (res && res.prices) bulkPrices[g.appid] = res.prices;
    }));

    if (myBulkSess === bulkSess && currentRoot) {
      renderInventory(root, state);
    }
  }

  function findNextLoadableGame() {
    if (activeGame && invStatus[activeGame]?.more && invStatus[activeGame]?.lastAssetId) {
      return activeGame;
    }
    if (invStatus[753]?.more && invStatus[753]?.lastAssetId) return 753;
    for (const g of INV_GAMES) {
      if (invStatus[g.appid]?.more && invStatus[g.appid]?.lastAssetId) return g.appid;
    }
    return 0;
  }

  function renderInventory(root, state) {
    const { esc } = window.SteamHub.utils;
    const reg = getReg();

    const regSel = root.querySelector("#invRegion");
    if (regSel && regSel.value !== reg.id) regSel.value = reg.id;

    const enriched = invItems.map(it => {
      const pi = getPriceInfo(it);
      const total = pi.unit !== null ? Math.round(pi.unit * it.count * 100) / 100 : null;
      return { ...it, unit: pi.unit, exact: pi.exact, total };
    });

    // Full library value across ALL games synced with core.js (Today's prices = final)
    let gamesFinalSum = 0, gamesInitSum = 0, gamesChecked = 0, gamesPaid = 0;
    (state.games || []).forEach(g => {
      if (g.batchPriceDone) {
        gamesChecked++;
        const fin = Number(g.priceFinal || 0);
        const init = Number(g.priceInitial || fin || 0);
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
    });

    const invSum = enriched.reduce((s, it) => s + (it.total || 0), 0);
    const invExactSum = enriched.filter(it => it.exact).reduce((s, it) => s + (it.total || 0), 0);
    const hasEstimated = enriched.some(it => it.unit !== null && !it.exact);
    const totalAccFinal = gamesFinalSum + invSum;
    const totalAccInit = gamesInitSum + invSum;
    const marketableCnt = enriched.filter(it => it.marketable).reduce((s, x) => s + x.count, 0);
    const notExactMarketable = enriched.filter(it => it.marketable && !it.exact);
    const mostExpensive = enriched.filter(it => it.unit !== null).sort((a, b) => b.unit - a.unit)[0] || null;

    const kpis = [
      {
        l: `СТОИМОСТЬ АККАУНТА (СЕЙЧАС • ${reg.currency})`,
        v: fmtMoney(totalAccFinal, true),
        s: `Без скидок: ${fmtMoney(totalAccInit, true)} (Игры + Инвентарь)`,
        c: "#FACC15"
      },
      {
        l: "СТОИМОСТЬ ИГР (СЕЙЧАС)",
        v: fmtMoney(gamesFinalSum, true),
        s: `Без скидок: ${fmtMoney(gamesInitSum, true)} • Проверено ${gamesChecked}/${state.games.length} (платных: ${gamesPaid})`,
        c: "#38BDF8"
      },
      {
        l: "СТОИМОСТЬ ИНВЕНТАРЯ",
        v: (hasEstimated ? "~" : "") + fmtMoney(invSum),
        s: `Точно: ${fmtMoney(invExactSum)} • Продаваемых вещей: ${marketableCnt}`,
        c: "#34D399"
      },
      {
        l: "САМЫЙ ДОРОГОЙ ПРЕДМЕТ",
        v: mostExpensive ? ((mostExpensive.exact ? "" : "~") + fmtMoney(mostExpensive.unit)) : "—",
        s: mostExpensive ? mostExpensive.name : "Нет оценённых предметов",
        c: "#A855F7"
      },
    ];
    root.querySelector("#invKpis").innerHTML = kpis.map(k => `
      <div class="inv-kpi" style="--k-clr:${k.c}">
        <div class="inv-kl">${esc(k.l)}</div>
        <div class="inv-kv">${esc(k.v)}</div>
        <div class="inv-ks">${esc(k.s)}</div>
      </div>`).join("");

    // Update "Load remaining items" button
    const btnLoadMore = root.querySelector("#invBtnLoadMore");
    const moreAppId = findNextLoadableGame();
    if (btnLoadMore) {
      if (moreAppId) {
        const st = invStatus[moreAppId];
        const loaded = st.loadedAssets || 0;
        const total = st.count || loaded;
        const rem = Math.max(0, total - loaded);
        btnLoadMore.textContent = rem > 0
          ? `📥 Догрузить ${GAME_LABELS[moreAppId] || moreAppId} (+${rem})`
          : `📥 Догрузить остальные ${GAME_LABELS[moreAppId] || moreAppId}`;
        btnLoadMore.classList.remove("hidden");
        btnLoadMore.disabled = isBusy;
      } else {
        btnLoadMore.classList.add("hidden");
      }
    }

    const btnPriceRest = root.querySelector("#invBtnPriceRest");
    if (btnPriceRest) {
      btnPriceRest.textContent = notExactMarketable.length > 0
        ? `💰 Уточнить через Steam (${notExactMarketable.length})`
        : "✅ Все цены точные";
      btnPriceRest.disabled = isBusy || notExactMarketable.length === 0;
    }
    const btnReload = root.querySelector("#invBtnReload");
    if (btnReload) btnReload.disabled = isBusy;

    // Game tabs
    const gBar = root.querySelector("#invGamesBar");
    const allCount = enriched.reduce((s, x) => s + x.count, 0);
    const tabsData = [
      { appid: 0, label: "Все игры", loaded: allCount, sum: invSum, mktCount: marketableCnt },
      ...INV_GAMES.map(g => {
        const sub = enriched.filter(x => x.appid === g.appid);
        const st = invStatus[g.appid] || {};
        return {
          appid: g.appid,
          label: g.label,
          loaded: sub.reduce((s, x) => s + x.count, 0),
          sum: sub.reduce((s, x) => s + (x.total || 0), 0),
          mktCount: sub.filter(x => x.marketable).reduce((s, x) => s + x.count, 0),
          st,
        };
      }),
    ];
    gBar.innerHTML = tabsData.map(t => {
      let note = `${t.loaded}`;
      if (t.st?.private) note = "🔒";
      else if (t.st?.rateLimited && t.loaded === 0) note = "⏳";
      else if (t.st?.more && t.st?.count > (t.st?.loadedAssets || 0)) {
        note = `${t.st.loadedAssets || t.loaded}/${t.st.count}`;
      }
      const sumStr = t.sum > 0 ? ` • ${fmtMoney(t.sum)}` : "";
      const tip = t.appid !== 0 && t.loaded > 0 && t.mktCount === 0
        ? "Нет продаваемых на Торговой площадке вещей"
        : "";
      return `<button type="button" class="inv-gtab ${activeGame === t.appid ? 'active' : ''}" data-app="${t.appid}" ${tip ? `title="${tip}"` : ""}>
        <span>${esc(t.label)}</span><span class="sub">(${note}${sumStr})</span>
      </button>`;
    }).join("");
    gBar.querySelectorAll(".inv-gtab").forEach(b => {
      b.onclick = () => {
        activeGame = Number(b.dataset.app);
        displayLimit = 240;
        renderInventory(root, state);
      };
    });

    // Filter & sort items
    const q = searchQ.trim().toLowerCase();
    const filtered = enriched.filter(it => {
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
    root.querySelector("#invCountLbl").textContent = filtered.length > visible.length
      ? `Показано ${visible.length} из ${filtered.length} позиций`
      : `Показано позиций: ${filtered.length}`;

    const grid = root.querySelector("#invGrid");
    const moreBar = root.querySelector("#invMoreBar");

    if (!filtered.length) {
      const anyPrivate = Object.values(invStatus).some(s => s.private);
      grid.innerHTML = `<div style="font-size:13px;color:var(--text-sub);grid-column:1/-1;padding:12px 4px">${
        anyPrivate
          ? "🔒 Инвентарь закрыт настройками приватности Steam. Откройте «Инвентарь» для всех в настройках профиля."
          : "В этом разделе пока нет предметов (если рядом с игрой значок ⏳ — нажмите «↺ Обновить»)."
      }</div>`;
      if (moreBar) moreBar.innerHTML = "";
      return;
    }

    grid.innerHTML = visible.map(it => {
      const imgUrl = it.icon ? `https://community.fastly.steamstatic.com/economy/image/${it.icon}/256fx256f` : "";
      const clr = it.color || "#38BDF8";
      const marketUrl = it.marketable && it.hashName
        ? `https://steamcommunity.com/market/listings/${it.appid}/${encodeURIComponent(it.hashName)}`
        : `https://steamcommunity.com/profiles/${state.steamId}/inventory/#${it.appid}`;

      let priceHtml = `<span class="inv-price muted">Не продаётся</span>`;
      if (it.marketable) {
        if (it.total !== null) {
          const pref = it.exact ? "" : "~";
          const cls = it.exact ? "inv-price" : "inv-price est";
          priceHtml = `<span class="${cls}" title="${it.exact ? 'Точная рыночная цена' : 'Примерная оценка по типу/редкости'}">${pref}${fmtMoney(it.total)}</span>`
            + (it.count > 1 ? `<span class="inv-unit">${pref}${fmtMoney(it.unit)} / шт</span>` : `<span class="inv-unit">ТП Steam ↗</span>`);
        } else {
          priceHtml = `<span class="inv-price muted">Нет цены</span><span class="inv-unit">ТП Steam ↗</span>`;
        }
      }

      return `
        <a class="inv-item" style="--it-clr:${clr}" href="${marketUrl}" target="_blank" rel="noopener">
          <div class="inv-item-img-wrap">
            ${it.count > 1 ? `<span class="inv-cnt-badge">×${it.count}</span>` : ""}
            <span class="inv-game-badge">${GAME_LABELS[it.appid] || it.appid}</span>
            ${imgUrl ? `<img src="${imgUrl}" alt="" loading="lazy" onerror="this.style.display='none'">` : ""}
          </div>
          <div>
            <div class="inv-it-name" title="${esc(it.name)}">${esc(it.name)}</div>
            <div class="inv-it-type">${esc(it.type || GAME_LABELS[it.appid] || "")}</div>
          </div>
          <div class="inv-it-foot">${priceHtml}</div>
        </a>`;
    }).join("");

    if (moreBar) {
      if (filtered.length > visible.length) {
        const left = filtered.length - visible.length;
        moreBar.innerHTML = `<button type="button" id="invShowMoreBtn" class="inv-btn">Показать ещё (${Math.min(240, left)} из ${left})</button>`;
        moreBar.querySelector("#invShowMoreBtn").onclick = () => {
          displayLimit += 240;
          renderInventory(root, state);
        };
      } else {
        moreBar.innerHTML = "";
      }
    }
  }

  async function loadAllInventories(root, state, forceRefresh) {
    const mySess = ++loadSess;
    isBusy = true;
    showNotice(root, "");
    const prog = root.querySelector("#invProg");
    const txt = root.querySelector("#invProgTxt");
    const fill = root.querySelector("#invProgFill");
    const btnStop = root.querySelector("#invBtnStop");
    if (btnStop) btnStop.classList.add("hidden");

    const bulkTask = loadBulkPricesForCurrentRegion(root, state);

    const cachedInv = !forceRefresh ? readJson(INV_CACHE_PREFIX + state.steamId, null) : null;
    if (cachedInv && Date.now() - (cachedInv._ts || 0) < INV_TTL_MS && Array.isArray(cachedInv.items)) {
      invItems = cachedInv.items;
      invStatus = cachedInv.status || {};
      renderInventory(root, state);
      await bulkTask;
      if (mySess === loadSess && currentRoot) {
        isBusy = false;
        hideProgress(root);
        renderInventory(root, state);
      }
      return;
    }

    prog.classList.remove("hidden");
    txt.textContent = "Параллельно загружаю инвентари (CS2, Dota 2, TF2, Rust, Steam) и базу цен...";
    fill.style.width = "18%";

    invItems = [];
    invStatus = {};
    let doneInv = 0;
    renderInventory(root, state);

    const invTasks = INV_GAMES.map(async g => {
      const res = await fetchInvChunk(state.steamId, g.appid, "", forceRefresh);
      if (mySess !== loadSess || !currentRoot) return;
      invStatus[g.appid] = {
        count: Number(res.totalCount || 0),
        loadedAssets: Number(res.loadedAssets || (res.items ? res.items.length : 0)),
        private: Boolean(res.private),
        rateLimited: Boolean(res.rateLimited),
        more: Boolean(res.more && res.lastAssetId),
        lastAssetId: String(res.lastAssetId || ""),
      };
      if (Array.isArray(res.items) && res.items.length) {
        mergeItems(res.items);
      }
      doneInv++;
      fill.style.width = `${20 + Math.round((doneInv / INV_GAMES.length) * 75)}%`;
      txt.textContent = `Загружено инвентарей: ${doneInv} / ${INV_GAMES.length}...`;
      renderInventory(root, state);
    });

    await Promise.all([...invTasks, bulkTask]);
    if (mySess !== loadSess || !currentRoot) return;

    isBusy = false;
    writeJson(INV_CACHE_PREFIX + state.steamId, { items: invItems, status: invStatus, _ts: Date.now() });
    hideProgress(root);
    renderInventory(root, state);
  }

  async function loadRemainingItems(root, state) {
    const appid = findNextLoadableGame();
    if (!appid) return;
    const st = invStatus[appid];
    if (!st || !st.more || !st.lastAssetId) return;

    const mySess = ++loadSess;
    isBusy = true;
    showNotice(root, "");

    const prog = root.querySelector("#invProg");
    const txt = root.querySelector("#invProgTxt");
    const fill = root.querySelector("#invProgFill");
    const btnStop = root.querySelector("#invBtnStop");

    if (btnStop) btnStop.classList.remove("hidden");
    prog.classList.remove("hidden");
    renderInventory(root, state);

    let stopped = false;
    if (btnStop) {
      btnStop.onclick = () => {
        stopped = true;
        loadSess++;
        isBusy = false;
        writeJson(INV_CACHE_PREFIX + state.steamId, { items: invItems, status: invStatus, _ts: Date.now() });
        hideProgress(root);
        renderInventory(root, state);
      };
    }

    const label = GAME_LABELS[appid] || String(appid);
    let safetyLoops = 0;

    while (!stopped && mySess === loadSess && currentRoot && invStatus[appid]?.more && invStatus[appid]?.lastAssetId && safetyLoops < 15) {
      safetyLoops++;
      const cur = invStatus[appid];
      const total = Math.max(cur.count || 1, cur.loadedAssets || 1);
      const pct = Math.min(98, Math.round(((cur.loadedAssets || 0) / total) * 100));
      txt.textContent = `Догружаю ${label}: ${cur.loadedAssets || 0} / ${total} предметов...`;
      fill.style.width = `${Math.max(10, pct)}%`;

      const res = await fetchInvChunk(state.steamId, appid, cur.lastAssetId, false);
      if (stopped || mySess !== loadSess || !currentRoot) return;

      if (res.rateLimited && (!res.items || !res.items.length)) {
        isBusy = false;
        writeJson(INV_CACHE_PREFIX + state.steamId, { items: invItems, status: invStatus, _ts: Date.now() });
        hideProgress(root);
        showNotice(root, `⚠️ Steam временно ограничил подгрузку ${label}. Уже загружено ${cur.loadedAssets || 0} из ${total} — можно нажать «Догрузить» ещё раз через пару секунд.`);
        renderInventory(root, state);
        return;
      }

      if (Array.isArray(res.items) && res.items.length) {
        mergeItems(res.items);
      }

      invStatus[appid] = {
        ...cur,
        count: Math.max(cur.count || 0, Number(res.totalCount || 0)),
        loadedAssets: (cur.loadedAssets || 0) + Number(res.loadedAssets || 0),
        more: Boolean(res.more && res.lastAssetId && res.lastAssetId !== cur.lastAssetId),
        lastAssetId: res.more && res.lastAssetId && res.lastAssetId !== cur.lastAssetId ? String(res.lastAssetId) : "",
      };

      writeJson(INV_CACHE_PREFIX + state.steamId, { items: invItems, status: invStatus, _ts: Date.now() });
      renderInventory(root, state);

      if (invStatus[appid].more) {
        await new Promise(r => setTimeout(r, 450));
      }
    }

    if (!stopped && mySess === loadSess && currentRoot) {
      isBusy = false;
      hideProgress(root);
      writeJson(INV_CACHE_PREFIX + state.steamId, { items: invItems, status: invStatus, _ts: Date.now() });
      renderInventory(root, state);
    }
  }

  async function priceRemainingViaSteam(root, state) {
    const mySess = ++loadSess;
    const reg = getReg();
    const targets = invItems.filter(it => it.marketable && !getPriceInfo(it).exact);
    if (!targets.length) return;

    isBusy = true;
    showNotice(root, "");
    const prog = root.querySelector("#invProg");
    const txt = root.querySelector("#invProgTxt");
    const fill = root.querySelector("#invProgFill");
    const btnStop = root.querySelector("#invBtnStop");

    if (btnStop) btnStop.classList.remove("hidden");
    prog.classList.remove("hidden");
    renderInventory(root, state);

    let stopped = false;
    let foundCount = 0;
    if (btnStop) {
      btnStop.onclick = () => {
        stopped = true;
        loadSess++;
        isBusy = false;
        writeJson(getItemPriceCacheKey(), localItemPrices);
        hideProgress(root);
        renderInventory(root, state);
      };
    }

    for (let i = 0; i < targets.length; i++) {
      if (stopped || mySess !== loadSess || !currentRoot) return;
      const it = targets[i];
      const pct = Math.round(((i + 1) / targets.length) * 100);
      txt.textContent = `Уточняю через Steam Market: ${i + 1} / ${targets.length} (${it.name})`;
      fill.style.width = `${pct}%`;

      const res = await window.SteamHub.api.fetchItemPrice(it.appid, it.hashName, reg.currency);
      if (stopped || mySess !== loadSess || !currentRoot) return;

      if (res && res.rateLimited) {
        isBusy = false;
        writeJson(getItemPriceCacheKey(), localItemPrices);
        hideProgress(root);
        showNotice(
          root,
          foundCount > 0
            ? `⚠️ Steam Market временно ограничил частоту запросов (429). Успели уточнить: ${foundCount} шт. (цены сохранены).`
            : "⚠️ Steam Market временно ограничил запросы с серверного IP (429). Для карточек Steam действует автооценка (~)."
        );
        renderInventory(root, state);
        return;
      }
      if (res && typeof res.price === "number") {
        localItemPrices[`${it.appid}_${it.hashName}`] = res.price;
        foundCount++;
        if (foundCount % 5 === 0) writeJson(getItemPriceCacheKey(), localItemPrices);
        renderInventory(root, state);
      }
      if (i + 1 < targets.length) {
        await new Promise(r => setTimeout(r, 3100));
      }
    }

    if (!stopped && currentRoot && mySess === loadSess) {
      isBusy = false;
      writeJson(getItemPriceCacheKey(), localItemPrices);
      hideProgress(root);
      renderInventory(root, state);
    }
  }

  window.SteamHub.registerView("inventory", {
    mount(root, state) {
      ensureStyles();
      currentRoot = root;
      currentState = state;
      activeGame = 0;
      displayLimit = 240;
      isBusy = false;
      localItemPrices = readJson(getItemPriceCacheKey(), {});
      liveUsdRate = getReg().rateFallback;

      const { esc } = window.SteamHub.utils;
      const regionsObj = window.SteamHub.REGIONS || { ua: getReg() };
      const regionOpts = Object.values(regionsObj)
        .map(r => `<option value="${esc(r.id)}">${esc(r.label)}</option>`)
        .join("");

      root.innerHTML = `
        <div class="inv-wrap">
          <div class="inv-card">
            <div class="inv-top">
              <div>
                <div class="inv-title">🎒 Инвентарь и стоимость аккаунта — ${esc(state.nickname)}</div>
                <div class="inv-sub">Сегодняшние цены библиотеки (как Today's prices на SteamDB) + инвентари CS2, Dota 2, TF2, Rust и Steam</div>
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
              <button type="button" id="invBtnMkt" class="inv-btn ${onlyMarketable ? 'active' : ''}">${onlyMarketable ? '💲 Только продаваемые' : '📦 Все предметы'}</button>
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

      const regSel = root.querySelector("#invRegion");
      regSel.value = getReg().id;
      regSel.onchange = e => {
        if (window.SteamHub.setRegion) window.SteamHub.setRegion(e.target.value);
      };

      root.querySelector("#invSort").value = sortBy;
      root.querySelector("#invSearch").oninput = e => { searchQ = e.target.value; displayLimit = 240; renderInventory(root, state); };
      root.querySelector("#invSort").onchange = e => { sortBy = e.target.value; renderInventory(root, state); };
      root.querySelector("#invBtnMkt").onclick = e => {
        onlyMarketable = !onlyMarketable;
        displayLimit = 240;
        e.target.classList.toggle("active", onlyMarketable);
        e.target.textContent = onlyMarketable ? "💲 Только продаваемые" : "📦 Все предметы";
        renderInventory(root, state);
      };
      root.querySelector("#invNoticeClose").onclick = () => showNotice(root, "");
      root.querySelector("#invBtnLoadMore").onclick = () => loadRemainingItems(root, state);
      root.querySelector("#invBtnPriceRest").onclick = () => priceRemainingViaSteam(root, state);
      root.querySelector("#invBtnReload").onclick = () => loadAllInventories(root, state, true);

      renderInventory(root, state);
      loadAllInventories(root, state, false);
    },

    onRegionChange(reg, state) {
      currentState = state;
      if (!currentRoot) return;
      showNotice(currentRoot, "");
      loadBulkPricesForCurrentRegion(currentRoot, state);
      renderInventory(currentRoot, state);
    },
    onDataUpdate(state) {
      currentState = state;
      if (currentRoot) renderInventory(currentRoot, state);
    },
    onThemeChange() {},
    unmount() {
      loadSess++;
      bulkSess++;
      isBusy = false;
      currentRoot = null;
    }
  });
})();
