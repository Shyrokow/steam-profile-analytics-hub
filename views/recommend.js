(function () {
  const STYLE_ID = "style-view-recommend";
  const HIDDEN_KEY = "steam_hub_rec_hidden_v1";
  const SRC_CACHE_PREFIX = "steam_hub_rec_src_v1_";
  const SRC_TTL_MS = 24 * 60 * 60 * 1000;

  // Generic / non-genre Steam tags excluded from taste profile & tag queries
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
    "narration", "emotional", "cinematic", "blood", "dark", "funny", "comedy", "team-based"
  ]);

  // Broad tags get reduced weight so niche/specific sub-genres stand out
  const BROAD_TAGS = new Set([
    "open world", "rpg", "strategy", "simulation", "shooter", "fps", "fantasy", "sci-fi",
    "horror", "survival", "sandbox", "anime", "pixel graphics", "exploration", "combat",
    "mystery", "medieval", "zombies", "space", "historical", "post-apocalyptic", "crafting",
    "building", "base building", "loot", "magic", "hack and slash"
  ]);

  // Genres/tags considered competitive online sessions for the 1-click "Без онлайн-сессионок" filter
  const SESSION_GENRES = new Set(["MOBA", "Сетевые и такт. шутеры", "MMORPG"]);
  const SESSION_TAGS = new Set(["moba", "competitive", "hero shooter", "battle royale", "mmorpg", "esports"]);

  const CSS = `
  .rec-wrap { display: flex; flex-direction: column; gap: 14px; }
  .rec-card {
    background: rgba(14, 22, 41, 0.90); border: 1.5px solid var(--border);
    border-radius: 16px; padding: 16px 18px; box-shadow: 0 14px 40px rgba(0,0,0,0.42);
  }
  .rec-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
  .rec-title { font-size: 18px; font-weight: 900; color: var(--text-main); }
  .rec-sub { font-size: 12px; color: var(--text-sub); margin-top: 2px; }
  .rec-sec-t { font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.75px; color: var(--accent); margin-bottom: 8px; }

  .rec-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .rec-btn {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: all 0.15s; user-select: none;
  }
  .rec-btn:hover:not(:disabled) { border-color: var(--accent); background: #1A2847; }
  .rec-btn:disabled { opacity: 0.55; cursor: wait; }
  .rec-btn.active { background: rgba(56, 189, 248, 0.20); border-color: var(--accent); color: #fff; }
  .rec-btn-sm { padding: 4px 9px; font-size: 11px; border-radius: 7px; }

  .rec-select {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 10px; border-radius: 9px; font-size: 12px; font-weight: 700; cursor: pointer;
  }
  .rec-select:hover { border-color: var(--accent); }

  .rec-prog { margin-top: 10px; }
  .rec-prog-txt { font-size: 12px; font-weight: 700; color: var(--accent); margin-bottom: 5px; }
  .rec-track { height: 7px; border-radius: 99px; background: var(--track); overflow: hidden; }
  .rec-fill { height: 100%; width: 0%; background: linear-gradient(90deg, var(--accent), var(--accent2)); transition: width 0.22s ease; }

  /* Anchors & Taste DNA */
  .rec-anchors-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
  .rec-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .rec-anchor {
    display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px;
    border-radius: 99px; background: rgba(56, 189, 248, 0.14); border: 1.3px solid var(--accent);
    color: #E0F2FE; font-size: 11.5px; font-weight: 700; cursor: pointer; transition: all 0.15s;
  }
  .rec-anchor:hover { background: rgba(56, 189, 248, 0.24); }
  .rec-anchor.off {
    background: #0D1527; border-color: #26344F; color: var(--text-dim); text-decoration: line-through;
  }
  .rec-anchor .hrs { font-size: 10px; opacity: 0.78; font-weight: 600; }

  .rec-dna-grid {
    display: grid; grid-template-columns: 1.25fr 1fr; gap: 12px; margin-top: 12px;
    padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.07);
  }
  @media (max-width: 820px) { .rec-dna-grid { grid-template-columns: 1fr; } }
  .rec-tag-pill {
    display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px; border-radius: 8px;
    background: #101A30; border: 1.2px solid #26344F; color: var(--text-main);
    font-size: 11px; font-weight: 700; cursor: pointer; transition: all 0.14s;
  }
  .rec-tag-pill:hover { border-color: var(--accent); }
  .rec-tag-pill.active { background: rgba(168, 85, 247, 0.22); border-color: #A855F7; color: #fff; }
  .rec-tag-pill .sub { font-size: 10px; color: var(--text-sub); font-weight: 600; }

  /* Mode Tabs & Toolbar */
  .rec-modes { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 12px; }
  .rec-mtab {
    display: inline-flex; align-items: center; gap: 6px; padding: 7px 13px;
    border-radius: 10px; background: #101A30; border: 1.4px solid #26344F;
    color: var(--text-main); font-size: 12.5px; font-weight: 800; cursor: pointer; transition: all 0.15s;
  }
  .rec-mtab:hover { border-color: var(--accent); }
  .rec-mtab.active { background: rgba(56, 189, 248, 0.20); border-color: var(--accent); color: #fff; }
  .rec-mtab .cnt { font-size: 11px; color: var(--text-sub); font-weight: 600; }

  .rec-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px; }
  .rec-search { flex: 1 1 220px; }
  .rec-search input {
    width: 100%; background: #090E1A; border: 1.4px solid #26344F; border-radius: 9px;
    padding: 7px 12px; color: var(--text-main); font-size: 13px; outline: none;
  }
  .rec-search input:focus { border-color: var(--accent); }

  /* Recommendation Cards Grid */
  .rec-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(265px, 1fr)); gap: 13px; }
  .rec-item {
    display: flex; flex-direction: column; justify-content: space-between;
    background: #0B1325; border: 1.5px solid #26344F; border-radius: 13px; overflow: hidden;
    transition: transform 0.16s, border-color 0.16s, box-shadow 0.16s;
  }
  .rec-item:hover {
    transform: translateY(-3px); border-color: var(--accent);
    box-shadow: 0 12px 28px rgba(0,0,0,0.55);
  }
  .rec-img-wrap {
    position: relative; width: 100%; aspect-ratio: 460 / 215; background: #090E1A; overflow: hidden;
    cursor: pointer;
  }
  .rec-img-wrap img { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform 0.25s; }
  .rec-item:hover .rec-img-wrap img { transform: scale(1.04); }
  .rec-img-grad {
    position: absolute; inset: 0;
    background: linear-gradient(180deg, rgba(7,11,20,0.55) 0%, transparent 40%, rgba(7,11,20,0.82) 100%);
    pointer-events: none;
  }

  .rec-badge-match {
    position: absolute; top: 7px; left: 7px; padding: 3px 8px; border-radius: 7px;
    background: rgba(7, 11, 20, 0.88); border: 1.2px solid var(--m-clr, #34D399);
    color: var(--m-clr, #34D399); font-size: 11px; font-weight: 900;
  }
  .rec-top-right {
    position: absolute; top: 7px; right: 7px; display: flex; align-items: center; gap: 5px;
  }
  .rec-badge-wish {
    padding: 3px 7px; border-radius: 7px; background: rgba(250, 204, 21, 0.20);
    border: 1px solid rgba(250, 204, 21, 0.65); color: #FDE047; font-size: 10.5px; font-weight: 800;
  }
  .rec-hide-btn {
    width: 24px; height: 24px; border-radius: 7px; border: 1px solid rgba(255,255,255,0.22);
    background: rgba(7, 11, 20, 0.82); color: #CBD5E1; font-size: 12px; font-weight: 900;
    cursor: pointer; display: inline-flex; align-items: center; justify-content: center; transition: all 0.14s;
  }
  .rec-hide-btn:hover { background: #F43F5E; border-color: #F43F5E; color: #fff; }

  .rec-bot-left {
    position: absolute; bottom: 7px; left: 7px; display: flex; align-items: center; gap: 5px;
  }
  .rec-badge-rat {
    padding: 2px 7px; border-radius: 6px; background: rgba(7, 11, 20, 0.84);
    font-size: 10.5px; font-weight: 800; color: #E2E8F0;
  }
  .rec-badge-gem {
    padding: 2px 7px; border-radius: 6px; background: rgba(168, 85, 247, 0.85);
    font-size: 10px; font-weight: 800; color: #fff;
  }
  .rec-badge-disc {
    position: absolute; bottom: 7px; right: 7px; padding: 3px 8px; border-radius: 6px;
    background: #16A34A; color: #ECFDF5; font-size: 11.5px; font-weight: 900;
    box-shadow: 0 2px 8px rgba(0,0,0,0.5);
  }

  .rec-body { padding: 11px 12px 10px; display: flex; flex-direction: column; gap: 7px; flex: 1; }
  .rec-name {
    font-size: 14px; font-weight: 900; color: var(--text-main); line-height: 1.25; cursor: pointer;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
  }
  .rec-name:hover { color: var(--accent); }
  .rec-dev { font-size: 11px; color: var(--text-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

  .rec-reasons { display: flex; flex-direction: column; gap: 4px; margin-top: 2px; }
  .rec-reason {
    font-size: 11px; line-height: 1.3; color: #CBD5E1;
    background: rgba(255,255,255,0.04); border-left: 2.5px solid var(--r-clr, var(--accent));
    padding: 4px 7px; border-radius: 0 6px 6px 0;
  }
  .rec-reason b { color: #fff; }

  .rec-foot {
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    padding: 9px 12px 11px; border-top: 1px solid rgba(255,255,255,0.07);
    background: rgba(7, 11, 20, 0.35);
  }
  .rec-price-box { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
  .rec-price { font-size: 14px; font-weight: 900; color: #34D399; }
  .rec-price.free { color: #38BDF8; }
  .rec-price.muted { font-size: 11.5px; font-weight: 700; color: var(--text-dim); }
  .rec-price-old { font-size: 11px; color: var(--text-dim); text-decoration: line-through; }

  .rec-acts { display: flex; align-items: center; gap: 6px; }
  .rec-link {
    display: inline-flex; align-items: center; gap: 4px; padding: 5px 9px; border-radius: 7px;
    background: #131D33; border: 1px solid #26344F; color: var(--text-main);
    font-size: 11px; font-weight: 800; text-decoration: none; cursor: pointer; transition: all 0.14s;
  }
  .rec-link:hover { border-color: var(--accent); color: #fff; background: #1A2847; }
  .rec-more-bar { display: flex; justify-content: center; margin-top: 14px; }

  /* Detail modal extras */
  .rec-shots { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; margin-top: 12px; }
  .rec-shots img { width: 100%; border-radius: 8px; border: 1px solid var(--border); display: block; }

  /* CRT Theme Overrides */
  body.theme-crt .rec-card {
    background: rgba(16, 23, 18, 0.94) !important; border-color: #6DF5A4 !important;
    box-shadow: 0 0 22px rgba(109, 245, 164, 0.22);
  }
  body.theme-crt .rec-item { background: #131C16 !important; border-color: #4DBB7A !important; }
  body.theme-crt .rec-item:hover { border-color: #9EFFC4 !important; }
  body.theme-crt .rec-btn, body.theme-crt .rec-select, body.theme-crt .rec-mtab,
  body.theme-crt .rec-tag-pill, body.theme-crt .rec-search input, body.theme-crt .rec-link {
    background: #101813 !important; border-color: #4DBB7A !important; color: #9EFFC4 !important;
    font-family: 'Consolas', monospace;
  }
  body.theme-crt .rec-btn.active, body.theme-crt .rec-mtab.active,
  body.theme-crt .rec-anchor:not(.off), body.theme-crt .rec-tag-pill.active {
    background: rgba(109,245,164,0.22) !important; border-color: #9EFFC4 !important; color: #E8FFF1 !important;
  }
  body.theme-crt .rec-anchor.off { background: #0C120E !important; border-color: #2A5B3E !important; color: #4A8060 !important; }
  body.theme-crt .rec-price, body.theme-crt .rec-badge-match { color: #9EFFC4 !important; border-color: #9EFFC4 !important; }
  body.theme-crt .rec-badge-disc, body.theme-crt .rec-badge-gem { background: #1E5A38 !important; color: #E8FFF1 !important; }
  body.theme-crt .rec-reason { border-left-color: #6DF5A4 !important; color: #B4F5CE !important; }
  body.theme-crt .rec-reason b { color: #E8FFF1 !important; }
  `;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function readJson(key, fallback) {
    try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : fallback; } catch (_) { return fallback; }
  }
  function writeJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {}
  }

  function readSrcCache(subKey) {
    const obj = readJson(SRC_CACHE_PREFIX + subKey, null);
    if (obj && Date.now() - (obj._ts || 0) < SRC_TTL_MS) return obj.data;
    return null;
  }
  function writeSrcCache(subKey, data) {
    writeJson(SRC_CACHE_PREFIX + subKey, { data, _ts: Date.now() });
  }

  function getReg() {
    return window.SteamHub.getRegion
      ? window.SteamHub.getRegion()
      : { id: "ua", cc: "ua", currency: "UAH", symbol: "₴", prefix: false, label: "🇺🇦 Украина (₴)" };
  }

  function fmtMoney(v, forceInt = false) {
    if (window.SteamHub.utils && window.SteamHub.utils.fmtMoney) {
      return window.SteamHub.utils.fmtMoney(v, forceInt);
    }
    const { fmtNum } = window.SteamHub.utils;
    return `${fmtNum(v, forceInt ? 0 : 2)} ₴`;
  }

  function fmtCompactNum(n) {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${Math.round(n / 1000)}K`;
    return String(n);
  }

  // View state
  let currentRoot = null, currentState = null, buildSess = 0, priceSess = 0, metaSess = 0;
  let disabledAnchors = new Set(); // appids toggled OFF by user
  let hiddenAppIds = new Set(readJson(HIDDEN_KEY, []));
  let wishlistSet = new Set();
  let candidates = []; // scored recommendation objects
  let candidatePrices = {}; // { [appidStr]: { final, initial, discount } }
  let tasteTags = []; // [{ tag, weight, pct }]
  let tasteDevs = []; // [{ dev, weight, count }]
  let activeMode = "top"; // top | gems | devs | sale
  let activeTagFilter = "";
  let activeDevFilter = "";
  let hideWishlisted = false;
  let searchQ = "";
  let sortBy = "score";
  let displayLimit = 24;
  let isBuilding = false;
  let lastBuiltMetaCount = -1;
  let lastSteamId = "";

  function saveHidden() {
    writeJson(HIDDEN_KEY, Array.from(hiddenAppIds));
  }

  function getAnchorPool(state) {
    return (state.games || []).filter(g => g.mins >= 30).slice(0, 12);
  }

  function isSessionGame(g) {
    if (SESSION_GENRES.has(g.genre)) return true;
    const tags = (g.tags || []).map(t => String(t).toLowerCase());
    if (tags.some(t => SESSION_TAGS.has(t))) return true;
    return false;
  }

  function computeTasteProfile(state) {
    const tagWeights = new Map();
    const devMap = new Map();

    // Use all played games with loaded metadata (excluding disabled anchors)
    const played = (state.games || []).filter(g => g.mins >= 30 && !disabledAnchors.has(g.appid));
    const maxLog = Math.max(...played.map(g => Math.log2(g.hours + 2)), 1);

    played.slice(0, 60).forEach(g => {
      const wGame = Math.log2(g.hours + 2) / maxLog;

      // Tags
      const rawEntries = g.tagsObj && typeof g.tagsObj === "object"
        ? Object.entries(g.tagsObj).sort((a, b) => b[1] - a[1]).slice(0, 14)
        : (g.tags || []).map((t, i) => [t, 100 - i * 10]);

      if (rawEntries.length) {
        const maxTagV = Math.max(Number(rawEntries[0][1]) || 1, 1);
        rawEntries.forEach(([rawTag, val], idx) => {
          const tag = String(rawTag || "").trim();
          const low = tag.toLowerCase();
          if (!tag || STOP_TAGS.has(low)) return;
          const mult = BROAD_TAGS.has(low) ? 0.45 : 1.0;
          const rankDecay = 1 / (1 + 0.14 * idx);
          const normV = 0.5 + 0.5 * ((Number(val) || 0) / maxTagV);
          const contrib = wGame * mult * rankDecay * normV;
          tagWeights.set(tag, (tagWeights.get(tag) || 0) + contrib);
        });
      }

      // Developer
      const dev = String(g.dev || "").trim();
      if (dev && dev.length > 1 && dev.toLowerCase() !== "valve") {
        const rec = devMap.get(dev) || { dev, weight: 0, count: 0 };
        rec.weight += wGame;
        rec.count += 1;
        devMap.set(dev, rec);
      }
    });

    const sortedTags = Array.from(tagWeights.entries())
      .map(([tag, weight]) => ({ tag, weight }))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 10);
    const maxTW = Math.max(sortedTags[0]?.weight || 1, 0.001);
    tasteTags = sortedTags.map(t => ({
      ...t,
      norm: t.weight / maxTW,
      pct: Math.round((t.weight / maxTW) * 100),
    }));

    tasteDevs = Array.from(devMap.values())
      .map(d => ({ ...d, score: d.weight + (d.count >= 2 ? 0.65 * (d.count - 1) : 0) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);
  }

  async function cachedMoreLike(appid) {
    const ck = `ml_${appid}`;
    const c = readSrcCache(ck);
    if (Array.isArray(c)) return c;
    const res = await window.SteamHub.api.fetchMoreLike(appid);
    const items = Array.isArray(res?.items) ? res.items : [];
    if (items.length) writeSrcCache(ck, items);
    return items;
  }

  async function cachedTagGames(tag) {
    const ck = `tg_${tag.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    const c = readSrcCache(ck);
    if (Array.isArray(c)) return c;
    const res = await window.SteamHub.api.fetchTagGames(tag);
    const items = Array.isArray(res?.items) ? res.items : [];
    if (items.length) writeSrcCache(ck, items);
    return items;
  }

  async function cachedDevGames(dev) {
    const ck = `dv_${dev.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;
    const c = readSrcCache(ck);
    if (Array.isArray(c)) return c;
    const res = await window.SteamHub.api.fetchDevGames(dev);
    const items = Array.isArray(res?.items) ? res.items : [];
    if (items.length) writeSrcCache(ck, items);
    return items;
  }

  async function loadCandidatePrices(root, state, list) {
    const myPS = ++priceSess;
    const cc = getReg().cc;
    const topIds = list.slice(0, 80).map(x => x.appid);
    if (!topIds.length) return;

    const chunks = [];
    for (let i = 0; i < topIds.length; i += 40) chunks.push(topIds.slice(i, i + 40));

    await Promise.all(chunks.map(async batch => {
      try {
        const r = await fetch(`${window.SteamHub.WORKER_URL}/api/batchprices?appids=${batch.join(",")}&cc=${cc}`);
        if (!r.ok) return;
        const js = await r.json();
        if (myPS !== priceSess || !currentRoot) return;
        if (js && js.prices) {
          Object.assign(candidatePrices, js.prices);
          renderView(root, state);
        }
      } catch (_) {}
    }));
  }

  async function enrichTopMissingMeta(root, state, list) {
    const myMS = ++metaSess;
    // Enrich top 16 candidates that came only from More Like This / Dev search (missing rating or proper name)
    const need = list
      .slice(0, 20)
      .filter(c => !c.metaEnriched && (c.rating == null || !c.dev || /^App \d+$/.test(c.name)))
      .slice(0, 12);
    if (!need.length) return;

    let idx = 0;
    async function worker() {
      while (idx < need.length) {
        if (myMS !== metaSess || !currentRoot) return;
        const c = need[idx++];
        c.metaEnriched = true;
        const meta = await window.SteamHub.api.fetchAppMeta(c.appid);
        if (myMS !== metaSess || !currentRoot || !meta) continue;
        if (meta.name) c.name = meta.name;
        if (meta.dev && !c.dev) c.dev = meta.dev;
        if (meta.desc) c.desc = meta.desc;
        if (meta.year) c.year = meta.year;
        if (Array.isArray(meta.shots) && meta.shots.length) c.shots = meta.shots;
        if (meta.rating != null && c.rating == null) {
          c.rating = meta.rating;
          c.pos = meta.pos || 0;
          c.neg = meta.neg || 0;
        }
        if (meta.owners && !c.owners) {
          c.owners = meta.owners;
          c.ownersMin = meta.ownersMin || 0;
        }
        if (meta.tags && typeof meta.tags === "object") {
          c.extraTags = Object.entries(meta.tags).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]);
        }
        renderView(root, state);
      }
    }
    await Promise.all([worker(), worker()]);
  }

  async function buildRecommendations(root, state) {
    const mySess = ++buildSess;
    isBuilding = true;
    lastBuiltMetaCount = state.metaLoaded || 0;

    computeTasteProfile(state);

    const ownedSet = new Set((state.games || []).map(g => g.appid));
    const anchors = getAnchorPool(state).filter(g => !disabledAnchors.has(g.appid)).slice(0, 8);
    const topTags = tasteTags.slice(0, 5);
    const topDevs = tasteDevs.slice(0, 5);

    const prog = root.querySelector("#recProg");
    const txt = root.querySelector("#recProgTxt");
    const fill = root.querySelector("#recProgFill");
    if (prog) prog.classList.remove("hidden");
    if (txt) txt.textContent = "Анализирую профиль вкуса: More Like This (Valve) + теги + любимые студии...";
    if (fill) fill.style.width = "14%";

    renderView(root, state);

    const totalTasks = anchors.length + topTags.length + topDevs.length + 1;
    let doneTasks = 0;
    const bump = (label) => {
      doneTasks++;
      if (mySess !== buildSess || !currentRoot) return;
      const pct = Math.min(95, Math.round((doneTasks / Math.max(totalTasks, 1)) * 90) + 8);
      if (fill) fill.style.width = `${pct}%`;
      if (txt) txt.textContent = `${label} (${doneTasks}/${totalTasks})...`;
    };

    const pool = new Map();
    const ensureCand = (appid, name) => {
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
      } else if (name && (/^App \d+$/.test(c.name) || name.length > c.name.length)) {
        if (!/^App \d+$/.test(name)) c.name = name;
      }
      return c;
    };

    const maxAnchorLog = Math.max(...anchors.map(g => Math.log2(g.hours + 2)), 1);

    // 1) Wishlist check
    const wishTask = window.SteamHub.api.fetchWishlist(state.steamId).then(res => {
      if (mySess === buildSess && Array.isArray(res?.appids)) {
        wishlistSet = new Set(res.appids);
      }
      bump("Проверяю список желаемого");
    });

    // 2) Valve More Like This for active anchors
    const mlTasks = anchors.map(g => {
      const aWeight = Math.log2(g.hours + 2) / maxAnchorLog;
      return cachedMoreLike(g.appid).then(items => {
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

    // 3) SteamSpy Tag pools for top specific tags
    const tagTasks = topTags.map(tObj => {
      return cachedTagGames(tObj.tag).then(items => {
        if (mySess !== buildSess) return;
        items.forEach(it => {
          if (ownedSet.has(it.appid)) return;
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
            c.ownersMin = it.ownersMin || 0;
          }
          if (it.avgMins > c.avgMins) c.avgMins = it.avgMins;
        });
        bump(`Тег: ${tObj.tag}`);
      });
    });

    // 4) Favorite developers missed games
    const devTasks = topDevs.map(dObj => {
      return cachedDevGames(dObj.dev).then(items => {
        if (mySess !== buildSess) return;
        items.forEach(it => {
          if (ownedSet.has(it.appid)) return;
          const c = ensureCand(it.appid, it.name);
          c.devScore = Math.max(c.devScore, 26 + Math.min(10, dObj.count * 3));
          c.matchedDev = dObj.dev;
          if (!c.dev) c.dev = dObj.dev;
        });
        bump(`Студия: ${dObj.dev}`);
      });
    });

    await Promise.all([wishTask, ...mlTasks, ...tagTasks, ...devTasks]);
    if (mySess !== buildSess || !currentRoot) return;

    const favDevLower = new Map(tasteDevs.map(d => [d.dev.toLowerCase(), d.dev]));

    // Score & rank candidates
    const scored = [];
    for (const c of pool.values()) {
      if (ownedSet.has(c.appid)) continue;
      const totalRev = c.pos + c.neg;
      // Filter out low-rated shovelware if we have review stats
      if (totalRev >= 35 && c.rating !== null && c.rating < 62) continue;

      // Also catch favorite dev match from SteamSpy dev field
      if (!c.matchedDev && c.dev && favDevLower.has(c.dev.toLowerCase())) {
        c.matchedDev = favDevLower.get(c.dev.toLowerCase());
        c.devScore = Math.max(c.devScore, 22);
      }

      // Multi-source & multi-anchor synergy bonuses
      const multiAnchorBonus = c.matchedAnchors.length > 1 ? (c.matchedAnchors.length - 1) * 15 : 0;
      const multiTagBonus = c.matchedTags.length > 1 ? (c.matchedTags.length - 1) * 6.5 : 0;
      const crossSourceBonus = (c.matchedAnchors.length > 0 && c.matchedTags.length > 0) ? 12 : 0;

      // Bayesian review quality bonus
      let qualityScore = 0;
      if (totalRev > 0) {
        const bayes = (c.pos + 25 * 0.72) / (totalRev + 25);
        qualityScore = (bayes - 0.68) * 42;
      }

      const rawScore = c.moreLikeScore + c.tagScore + c.devScore + multiAnchorBonus + multiTagBonus + crossSourceBonus + qualityScore;
      if (rawScore < 12) continue;

      const isGem = (
        c.rating !== null && c.rating >= 83 &&
        totalRev >= 60 &&
        ((c.ownersMin > 0 && c.ownersMin <= 500000) || totalRev <= 12000)
      );

      scored.push({ ...c, rawScore, totalRev, isGem });
    }

    scored.sort((a, b) => b.rawScore - a.rawScore);

    // Normalize match percentage cleanly (60% – 99%)
    const topRaw = Math.max(scored[0]?.rawScore || 65, 55);
    candidates = scored.slice(0, 160).map(c => ({
      ...c,
      matchPct: Math.min(99, Math.max(58, Math.round(56 + 43 * Math.min(1, c.rawScore / topRaw)))),
    }));

    isBuilding = false;
    if (prog) prog.classList.add("hidden");
    renderView(root, state);

    // Fetch live regional prices & discounts + enrich top missing metadata in background
    loadCandidatePrices(root, state, candidates);
    enrichTopMissingMeta(root, state, candidates);
  }

  async function openRecDetailModal(c) {
    const { esc, headerUrl } = window.SteamHub.utils;
    const isCrt = Boolean(currentState && currentState.isCrt);
    const clr = isCrt ? "#80FFB2" : "#38BDF8";
    document.getElementById("modalCard").style.borderColor = clr;

    const renderBody = (meta) => {
      const bp = candidatePrices[String(c.appid)];
      const desc = meta?.desc || c.desc || "Загружаю описание из Steam Store...";
      const shots = (meta?.shots && meta.shots.length ? meta.shots : c.shots) || [];
      const allTags = meta?.tags
        ? Object.entries(meta.tags).sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0])
        : (c.extraTags.length ? c.extraTags : c.matchedTags);

      let priceStr = "Нет данных";
      if (bp) {
        priceStr = bp.final > 0
          ? fmtMoney(bp.final) + (bp.discount > 0 ? ` (-${bp.discount}%)` : "")
          : (bp.initial > 0 ? fmtMoney(bp.initial) : "Free / Н/Д");
      } else if (meta?.priceStatus === "Бесплатно") {
        priceStr = "Бесплатно";
      } else if (typeof meta?.price === "number" && meta.price > 0) {
        priceStr = fmtMoney(meta.price);
      }

      const rat = meta?.rating ?? c.rating;
      const reasons = [];
      if (c.matchedAnchors.length) reasons.push(`🔗 Похожа на: <b>${esc(c.matchedAnchors.slice(0, 4).join(", "))}</b>`);
      if (c.matchedDev) reasons.push(`🏢 Любимая студия: <b>${esc(c.matchedDev)}</b>`);
      if (c.matchedTags.length) reasons.push(`🏷️ Совпавшие теги: <b>${esc(c.matchedTags.join(", "))}</b>`);

      document.getElementById("modalContent").innerHTML = `
        <div class="modal-banner">
          <button type="button" class="modal-close" onclick="window.SteamHub.ui.closeModal()">✕</button>
          <img src="${headerUrl(c.appid)}" alt="${esc(c.name)}" onerror="this.style.display='none'">
          <div class="modal-head-ov">
            <div class="m-sym-box" style="border-color:${clr}">
              <span style="font-size:10px;font-weight:800;color:${clr}">MATCH</span>
              <span style="font-size:20px;font-weight:900;color:#fff;line-height:1">${c.matchPct}%</span>
            </div>
            <div>
              <div style="font-size:19px;font-weight:800;color:#fff;line-height:1.2">${esc(meta?.name || c.name)}</div>
              <div style="font-size:12px;font-weight:700;color:${clr};margin-top:3px">${esc(meta?.dev || c.dev || "Steam")}${meta?.year ? " • " + meta.year : ""}${wishlistSet.has(c.appid) ? " • ⭐ В желаемом" : ""}</div>
            </div>
          </div>
        </div>
        <div class="m-body">
          <div class="m-stats">
            <div class="m-st"><div class="m-st-l">Совпадение</div><div class="m-st-v">${c.matchPct}%</div></div>
            <div class="m-st"><div class="m-st-l">Рейтинг Steam</div><div class="m-st-v">${rat != null ? "★ " + rat + "%" : "Н/Д"}</div></div>
            <div class="m-st"><div class="m-st-l">Цена (${getReg().currency})</div><div class="m-st-v">${esc(priceStr)}</div></div>
          </div>
          ${reasons.length ? `<div class="rec-reasons" style="margin-bottom:10px">${reasons.map(r => `<div class="rec-reason">${r}</div>`).join("")}</div>` : ""}
          <div class="m-desc">${esc(desc)}</div>
          ${allTags.length ? `<div class="m-tags">${allTags.map(t => `<span class="m-tag">#${esc(t)}</span>`).join("")}</div>` : ""}
          ${shots.length ? `<div class="rec-shots">${shots.slice(0, 2).map(s => `<img src="${s}" alt="" loading="lazy">`).join("")}</div>` : ""}
          <div class="m-links">
            <a class="m-btn-st" href="https://store.steampowered.com/app/${c.appid}/" target="_blank" rel="noopener">Открыть в Steam ↗</a>
            <a class="m-btn-db" href="https://steamdb.info/app/${c.appid}/" target="_blank" rel="noopener">Открыть на SteamDB ↗</a>
          </div>
        </div>`;
    };

    renderBody(null);
    document.getElementById("modalBackdrop").classList.add("open");

    const meta = await window.SteamHub.api.fetchAppMeta(c.appid);
    if (meta && document.getElementById("modalBackdrop").classList.contains("open")) {
      if (meta.name) c.name = meta.name;
      if (meta.dev && !c.dev) c.dev = meta.dev;
      if (meta.desc) c.desc = meta.desc;
      if (Array.isArray(meta.shots) && meta.shots.length) c.shots = meta.shots;
      if (meta.rating != null && c.rating == null) c.rating = meta.rating;
      renderBody(meta);
    }
  }

  function renderView(root, state) {
    const { esc, headerUrl } = window.SteamHub.utils;
    const reg = getReg();

    const regSel = root.querySelector("#recRegion");
    if (regSel && regSel.value !== reg.id) regSel.value = reg.id;

    // 1) Anchors bar
    const anchorPool = getAnchorPool(state);
    const anchorsEl = root.querySelector("#recAnchors");
    if (anchorsEl) {
      anchorsEl.innerHTML = anchorPool.map(g => {
        const off = disabledAnchors.has(g.appid);
        return `<button type="button" class="rec-anchor ${off ? 'off' : ''}" data-aid="${g.appid}" title="${off ? 'Нажмите, чтобы включить в подбор' : 'Нажмите, чтобы исключить из подбора'}">
          <span>${off ? '○' : '✓'} ${esc(g.shortName.slice(0, 22))}</span>
          <span class="hrs">${Math.round(g.hours)}ч</span>
        </button>`;
      }).join("");
      anchorsEl.querySelectorAll(".rec-anchor").forEach(btn => {
        btn.onclick = () => {
          const id = Number(btn.dataset.aid);
          if (disabledAnchors.has(id)) disabledAnchors.delete(id);
          else disabledAnchors.add(id);
          displayLimit = 24;
          buildRecommendations(root, state);
        };
      });
    }

    const btnRestore = root.querySelector("#recBtnRestore");
    if (btnRestore) {
      btnRestore.classList.toggle("hidden", hiddenAppIds.size === 0);
      btnRestore.textContent = `👁 Вернуть скрытые (${hiddenAppIds.size})`;
    }

    // 2) Taste DNA (Tags & Studios)
    const tagsEl = root.querySelector("#recDnaTags");
    if (tagsEl) {
      tagsEl.innerHTML = tasteTags.length
        ? tasteTags.slice(0, 8).map(t => `
            <button type="button" class="rec-tag-pill ${activeTagFilter === t.tag ? 'active' : ''}" data-tag="${esc(t.tag)}">
              <span>#${esc(t.tag)}</span><span class="sub">${t.pct}%</span>
            </button>`).join("")
        : `<span style="font-size:11.5px;color:var(--text-sub)">Подгружаются теги из SteamSpy (${state.metaLoaded}/${state.metaTotal})...</span>`;
      tagsEl.querySelectorAll(".rec-tag-pill").forEach(b => {
        b.onclick = () => {
          activeTagFilter = activeTagFilter === b.dataset.tag ? "" : b.dataset.tag;
          activeDevFilter = "";
          displayLimit = 24;
          renderView(root, state);
        };
      });
    }

    const devsEl = root.querySelector("#recDnaDevs");
    if (devsEl) {
      devsEl.innerHTML = tasteDevs.length
        ? tasteDevs.map(d => `
            <button type="button" class="rec-tag-pill ${activeDevFilter === d.dev ? 'active' : ''}" data-dev="${esc(d.dev)}">
              <span>🏢 ${esc(d.dev)}</span><span class="sub">${d.count} игр</span>
            </button>`).join("")
        : `<span style="font-size:11.5px;color:var(--text-sub)">Определяются любимые студии...</span>`;
      devsEl.querySelectorAll(".rec-tag-pill").forEach(b => {
        b.onclick = () => {
          activeDevFilter = activeDevFilter === b.dataset.dev ? "" : b.dataset.dev;
          activeTagFilter = "";
          displayLimit = 24;
          renderView(root, state);
        };
      });
    }

    // 3) Mode counts & filtering
    const baseVisible = candidates.filter(c => {
      if (hiddenAppIds.has(c.appid)) return false;
      if (hideWishlisted && wishlistSet.has(c.appid)) return false;
      return true;
    });

    const enriched = baseVisible.map(c => {
      const bp = candidatePrices[String(c.appid)] || null;
      return {
        ...c,
        priceFinal: bp ? bp.final : null,
        priceInitial: bp ? bp.initial : null,
        discount: bp ? (bp.discount || 0) : 0,
        inWish: wishlistSet.has(c.appid),
      };
    });

    const modeSets = {
      top:  enriched,
      gems: enriched.filter(c => c.isGem),
      devs: enriched.filter(c => Boolean(c.matchedDev)),
      sale: enriched.filter(c => c.discount > 0),
    };

    const modesEl = root.querySelector("#recModes");
    const modeDefs = [
      { id: "top",  label: "🔥 Точное попадание",  cnt: modeSets.top.length },
      { id: "gems", label: "💎 Скрытые жемчужины", cnt: modeSets.gems.length },
      { id: "devs", label: "🏢 От любимых студий", cnt: modeSets.devs.length },
      { id: "sale", label: "🏷️ Сейчас по скидке",  cnt: modeSets.sale.length },
    ];
    modesEl.innerHTML = modeDefs.map(m => `
      <button type="button" class="rec-mtab ${activeMode === m.id ? 'active' : ''}" data-mode="${m.id}">
        <span>${m.label}</span><span class="cnt">(${m.cnt})</span>
      </button>`).join("");
    modesEl.querySelectorAll(".rec-mtab").forEach(b => {
      b.onclick = () => {
        activeMode = b.dataset.mode;
        displayLimit = 24;
        renderView(root, state);
      };
    });

    const wishCount = enriched.filter(c => c.inWish).length;
    const btnWish = root.querySelector("#recBtnWish");
    if (btnWish) {
      btnWish.classList.toggle("active", hideWishlisted);
      btnWish.textContent = hideWishlisted
        ? `⭐ Желаемое скрыто (${wishCount})`
        : (wishCount > 0 ? `⭐ Скрыть желаемое (${wishCount})` : "⭐ Желаемое");
    }

    const q = searchQ.trim().toLowerCase();
    let list = (modeSets[activeMode] || enriched).filter(c => {
      if (activeTagFilter && !c.matchedTags.includes(activeTagFilter) && !(c.extraTags || []).includes(activeTagFilter)) return false;
      if (activeDevFilter && c.matchedDev !== activeDevFilter && c.dev !== activeDevFilter) return false;
      if (!q) return true;
      return c.name.toLowerCase().includes(q)
        || (c.dev || "").toLowerCase().includes(q)
        || c.matchedTags.some(t => t.toLowerCase().includes(q))
        || c.matchedAnchors.some(a => a.toLowerCase().includes(q));
    });

    list.sort((a, b) => {
      if (sortBy === "rating") return (b.rating ?? -1) - (a.rating ?? -1) || b.rawScore - a.rawScore;
      if (sortBy === "discount") return (b.discount || 0) - (a.discount || 0) || b.rawScore - a.rawScore;
      if (sortBy === "priceAsc") {
        const pa = a.priceFinal === null ? 1e9 : a.priceFinal;
        const pb = b.priceFinal === null ? 1e9 : b.priceFinal;
        return pa - pb || b.rawScore - a.rawScore;
      }
      if (activeMode === "gems") {
        return ((b.rating || 0) * 1.4 + b.rawScore * 0.5) - ((a.rating || 0) * 1.4 + a.rawScore * 0.5);
      }
      return b.rawScore - a.rawScore;
    });

    const visible = list.slice(0, displayLimit);
    const filterNote = activeTagFilter ? ` • тег #${activeTagFilter}` : (activeDevFilter ? ` • студия ${activeDevFilter}` : "");
    root.querySelector("#recCountLbl").textContent = `Показано ${visible.length} из ${list.length}${filterNote}`;

    const grid = root.querySelector("#recGrid");
    const moreBar = root.querySelector("#recMoreBar");

    if (!visible.length) {
      grid.innerHTML = `<div style="font-size:13px;color:var(--text-sub);grid-column:1/-1;padding:16px 6px">${
        isBuilding
          ? "⏳ Собираю персональный пул рекомендаций..."
          : (activeMode === "sale"
            ? "Среди текущих топ-рекомендаций сейчас нет активных скидок (или цены ещё подгружаются)."
            : "По выбранным фильтрам игр не нашлось. Попробуйте сбросить тег/поиск или включить больше якорных игр.")
      }</div>`;
      if (moreBar) moreBar.innerHTML = "";
      return;
    }

    grid.innerHTML = visible.map(c => {
      const mClr = c.matchPct >= 88 ? "#34D399" : (c.matchPct >= 75 ? "#38BDF8" : "#FACC15");

      const reasons = [];
      if (c.matchedAnchors.length) {
        const shown = c.matchedAnchors.slice(0, 2).join(", ") + (c.matchedAnchors.length > 2 ? ` +${c.matchedAnchors.length - 2}` : "");
        reasons.push(`<div class="rec-reason" style="--r-clr:#38BDF8">🔗 Похожа на: <b>${esc(shown)}</b></div>`);
      }
      if (c.matchedDev) {
        reasons.push(`<div class="rec-reason" style="--r-clr:#FACC15">🏢 Студия: <b>${esc(c.matchedDev)}</b></div>`);
      }
      if (c.matchedTags.length) {
        reasons.push(`<div class="rec-reason" style="--r-clr:#A855F7">🏷️ Теги: <b>${esc(c.matchedTags.slice(0, 3).join(" · "))}</b></div>`);
      }

      let priceHtml = `<span class="rec-price muted">Открыть в Steam</span>`;
      if (c.priceFinal !== null) {
        if (c.priceFinal > 0) {
          priceHtml = `<span class="rec-price">${esc(fmtMoney(c.priceFinal))}</span>`
            + (c.discount > 0 && c.priceInitial > c.priceFinal
              ? `<span class="rec-price-old">${esc(fmtMoney(c.priceInitial))}</span>`
              : "");
        } else {
          priceHtml = `<span class="rec-price free">Free / Н/Д</span>`;
        }
      }

      return `
        <div class="rec-item" data-cid="${c.appid}">
          <div>
            <div class="rec-img-wrap" data-open="${c.appid}">
              <img src="${headerUrl(c.appid)}" alt="${esc(c.name)}" loading="lazy" onerror="this.style.opacity='0.15'">
              <div class="rec-img-grad"></div>
              <span class="rec-badge-match" style="--m-clr:${mClr}">${c.matchPct}%</span>
              <div class="rec-top-right">
                ${c.inWish ? `<span class="rec-badge-wish" title="Уже в вашем списке желаемого Steam">⭐ Желаемое</span>` : ""}
                <button type="button" class="rec-hide-btn" data-hide="${c.appid}" title="Скрыть / Уже играл">✕</button>
              </div>
              <div class="rec-bot-left">
                ${c.rating != null ? `<span class="rec-badge-rat">★ ${c.rating}%${c.totalRev ? " · " + fmtCompactNum(c.totalRev) : ""}</span>` : ""}
                ${c.isGem ? `<span class="rec-badge-gem">💎 Gem</span>` : ""}
              </div>
              ${c.discount > 0 ? `<span class="rec-badge-disc">-${c.discount}%</span>` : ""}
            </div>
            <div class="rec-body">
              <div class="rec-name" data-open="${c.appid}" title="${esc(c.name)}">${esc(c.name)}</div>
              ${c.dev ? `<div class="rec-dev">${esc(c.dev)}${c.owners ? " • " + esc(c.owners) : ""}</div>` : ""}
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
    }).join("");

    // Bind card interactions
    grid.querySelectorAll("[data-open]").forEach(el => {
      el.onclick = (e) => {
        if (e.target.closest("[data-hide]")) return;
        const id = Number(el.dataset.open);
        const cand = candidates.find(x => x.appid === id);
        if (cand) openRecDetailModal(cand);
      };
    });
    grid.querySelectorAll("[data-hide]").forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        hiddenAppIds.add(Number(btn.dataset.hide));
        saveHidden();
        renderView(root, state);
      };
    });

    if (moreBar) {
      if (list.length > visible.length) {
        const left = list.length - visible.length;
        moreBar.innerHTML = `<button type="button" id="recShowMore" class="rec-btn">Показать ещё (${Math.min(24, left)} из ${left})</button>`;
        moreBar.querySelector("#recShowMore").onclick = () => {
          displayLimit += 24;
          renderView(root, state);
        };
      } else {
        moreBar.innerHTML = "";
      }
    }
  }

  window.SteamHub.registerView("recommend", {
    mount(root, state) {
      ensureStyles();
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

      const { esc } = window.SteamHub.utils;
      const regionsObj = window.SteamHub.REGIONS || { ua: getReg() };
      const regionOpts = Object.values(regionsObj)
        .map(r => `<option value="${esc(r.id)}">${esc(r.label)}</option>`)
        .join("");

      root.innerHTML = `
        <div class="rec-wrap">
          <div class="rec-card">
            <div class="rec-top">
              <div>
                <div class="rec-title">🎯 Умные рекомендации — ${esc(state.nickname)}</div>
                <div class="rec-sub">Игры, которых нет на аккаунте: связки More Like This от Valve + редкие теги + любимые студии + скидки</div>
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

      const regSel = root.querySelector("#recRegion");
      regSel.value = getReg().id;
      regSel.onchange = e => {
        if (window.SteamHub.setRegion) window.SteamHub.setRegion(e.target.value);
      };

      root.querySelector("#recSort").value = sortBy;
      root.querySelector("#recSearch").oninput = e => { searchQ = e.target.value; displayLimit = 24; renderView(root, state); };
      root.querySelector("#recSort").onchange = e => { sortBy = e.target.value; renderView(root, state); };

      root.querySelector("#recBtnWish").onclick = () => {
        hideWishlisted = !hideWishlisted;
        displayLimit = 24;
        renderView(root, state);
      };
      root.querySelector("#recBtnRebuild").onclick = () => buildRecommendations(root, state);

      root.querySelector("#recPresetAll").onclick = () => {
        disabledAnchors.clear();
        displayLimit = 24;
        buildRecommendations(root, state);
      };
      root.querySelector("#recPresetSingle").onclick = () => {
        disabledAnchors.clear();
        getAnchorPool(state).forEach(g => {
          if (isSessionGame(g)) disabledAnchors.add(g.appid);
        });
        displayLimit = 24;
        buildRecommendations(root, state);
      };
      root.querySelector("#recBtnRestore").onclick = () => {
        hiddenAppIds.clear();
        saveHidden();
        renderView(root, state);
      };

      computeTasteProfile(state);
      renderView(root, state);

      if (!candidates.length || lastBuiltMetaCount < (state.metaLoaded || 0)) {
        buildRecommendations(root, state);
      } else {
        loadCandidatePrices(root, state, candidates);
      }
    },

    onRegionChange(reg, state) {
      currentState = state;
      if (!currentRoot) return;
      candidatePrices = {};
      renderView(currentRoot, state);
      if (candidates.length) loadCandidatePrices(currentRoot, state, candidates);
    },

    onDataUpdate(state) {
      currentState = state;
      if (!currentRoot) return;
      computeTasteProfile(state);
      renderView(currentRoot, state);
      // Auto-rebuild once background metadata finishes loading so tags & devs are included
      if (!isBuilding && state.metaTotal > 0 && state.metaLoaded >= state.metaTotal && lastBuiltMetaCount < state.metaTotal) {
        buildRecommendations(currentRoot, state);
      }
    },

    onThemeChange() {},

    unmount() {
      buildSess++;
      priceSess++;
      metaSess++;
      isBuilding = false;
      currentRoot = null;
    }
  });
})();
