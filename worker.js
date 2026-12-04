const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8",
};

const CURRENCY_FALLBACK_RATES = {
  USD: 1,
  UAH: 43.0,
  EUR: 0.92,
  PLN: 4.0,
  KZT: 495.0,
};

const STEAM_MARKET_CURRENCY_IDS = {
  USD: 1,
  EUR: 3,
  PLN: 6,
  UAH: 18,
  KZT: 37,
};

const STEAM_MATURE_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
  "Accept": "text/html,application/json,text/plain,*/*",
  "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
  "Cookie": "birthtime=568022401; lastagecheckage=1-January-1988; wants_mature_content=1; mature_content=1",
};

function jsonResponse(data, status = 200, cacheSec = 0) {
  const headers = { ...CORS_HEADERS };
  if (cacheSec > 0) {
    headers["Cache-Control"] = `public, max-age=${cacheSec}`;
  }
  return new Response(JSON.stringify(data), { status, headers });
}

function cleanHtml(str) {
  return String(str || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&trade;/g, "™")
    .replace(/&reg;/g, "®")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeReview(raw) {
  if (!raw) return null;
  let s = String(raw)
    .replace(/\[(?:\/)?(?:b|i|u|h1|h2|h3|spoiler|strike|quote|code|list|\*|url(?:=[^\]]+)?|noparse|table|tr|td|th)\]/gi, " ")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (s.length < 25) return null;
  if (/[☐☑█▓░▄▀⣿⣶]/.test(s)) return null;
  const letters = (s.match(/[A-Za-zА-Яа-яЁёІіЇїЄє]/g) || []).length;
  if (letters / Math.max(s.length, 1) < 0.48) return null;
  if (s.length > 320) {
    const cut = s.slice(0, 315);
    const lastSent = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
    if (lastSent >= 110) {
      s = cut.slice(0, lastSent + 1).trim();
    } else {
      const lastSp = cut.lastIndexOf(" ");
      s = (lastSp > 80 ? cut.slice(0, lastSp) : cut).replace(/[ ,;:-]+$/, "") + "…";
    }
  }
  return s;
}

function parseSteamPrice(str) {
  if (!str) return null;
  const cleaned = String(str).replace(/\s+/g, "").replace(/[^\d.,]/g, "");
  if (!cleaned) return null;
  const normalized = cleaned.includes(",") && !cleaned.includes(".")
    ? cleaned.replace(",", ".")
    : cleaned.replace(/,/g, "");
  const val = parseFloat(normalized);
  return Number.isFinite(val) ? Math.round(val * 100) / 100 : null;
}

function parseOwnersMin(ownersStr) {
  const m = String(ownersStr || "").match(/^([\d,]+)/);
  if (!m) return 0;
  return Number(m[1].replace(/,/g, "")) || 0;
}

function slugToTitle(slug) {
  if (!slug) return "";
  try {
    return decodeURIComponent(slug).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  } catch (_) {
    return String(slug).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 5500) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } finally {
    clearTimeout(id);
  }
}

async function getUsdRate(currency = "UAH") {
  const code = String(currency || "UAH").toUpperCase();
  if (code === "USD") return 1;
  try {
    const r = await fetchWithTimeout("https://open.er-api.com/v6/latest/USD", {}, 3500);
    if (r.ok) {
      const js = await r.json();
      const rate = Number(js?.rates?.[code]);
      if (Number.isFinite(rate) && rate > 0) return rate;
    }
  } catch (_) {}
  return CURRENCY_FALLBACK_RATES[code] || 43.0;
}

async function resolveSteamId64(rawInput, apiKey) {
  const s = String(rawInput || "").trim();
  const m64 = s.match(/(7656119\d{10})/);
  if (m64) return m64[1];

  const mId = s.match(/steamcommunity\.com\/id\/([^/?#]+)/i);
  const vanity = (mId ? mId[1] : s).replace(/^\/+|\/+$/g, "");
  if (!vanity) return "";

  const r = await fetch(
    `https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${encodeURIComponent(apiKey)}&vanityurl=${encodeURIComponent(vanity)}`
  );
  if (!r.ok) return "";
  const js = await r.json();
  return js?.response?.success === 1 ? String(js.response.steamid) : "";
}

async function handleProfile(url, env) {
  const rawInput = url.searchParams.get("input") || url.searchParams.get("steamid") || "";
  if (!rawInput.trim()) return jsonResponse({ error: "Укажите SteamID64, ник или ссылку на профиль." }, 400);
  if (!env.STEAM_API_KEY) return jsonResponse({ error: "На сервере не настроен секрет STEAM_API_KEY." }, 500);

  const steamId = await resolveSteamId64(rawInput, env.STEAM_API_KEY);
  if (!steamId) {
    return jsonResponse({ error: "Профиль не найден. Проверьте SteamID64 или ссылку." }, 404);
  }

  const [profRes, gamesRes] = await Promise.all([
    fetch(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${env.STEAM_API_KEY}&steamids=${steamId}`),
    fetch(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${env.STEAM_API_KEY}&steamid=${steamId}&include_appinfo=1&include_played_free_games=1&format=json`)
  ]);

  if (!gamesRes.ok) {
    return jsonResponse({ error: `Ошибка Steam Web API: HTTP ${gamesRes.status}` }, 502);
  }

  const profJs = profRes.ok ? await profRes.json() : {};
  const gamesJs = await gamesRes.json();

  const p0 = profJs?.response?.players?.[0] || {};
  const rawGames = gamesJs?.response?.games || [];

  if (!rawGames.length) {
    return jsonResponse({
      error: "Steam вернул 0 игр. Убедитесь, что в настройках приватности Steam раздел «Сведения об играх» открыт для всех."
    }, 403);
  }

  const games = rawGames
    .filter(g => g.appid > 0)
    .map(g => ({
      appid: Number(g.appid),
      name: String(g.name || `App ${g.appid}`).trim(),
      mins: Number(g.playtime_forever || 0),
      mins2w: Number(g.playtime_2weeks || 0),
      lastPlayed: Number(g.rtime_last_played || 0),
    }))
    .sort((a, b) => b.mins - a.mins);

  return jsonResponse({
    steamId,
    nickname: p0.personaname || `Player ${steamId.slice(-6)}`,
    avatarUrl: p0.avatarfull || p0.avatarmedium || "",
    timecreated: Number(p0.timecreated || 0),
    games,
  }, 200, 600);
}

async function handleAppMeta(url) {
  const appid = Number(url.searchParams.get("appid"));
  const cc = (url.searchParams.get("cc") || "ua").toLowerCase().slice(0, 2);
  if (!appid || appid <= 0) return jsonResponse({ error: "Invalid appid" }, 400);

  const [spyRes, storeRes] = await Promise.allSettled([
    fetch(`https://steamspy.com/api.php?request=appdetails&appid=${appid}`, { headers: { "User-Agent": "Mozilla/5.0" } }),
    fetch(`https://store.steampowered.com/api/appdetails?appids=${appid}&cc=${cc}&l=russian`, { headers: { "User-Agent": "Mozilla/5.0" } })
  ]);

  let tags = {};
  let storeGenres = [];
  let avgMins = 0, medMins = 0, owners = "", spyName = "", spyDev = "", pos = 0, neg = 0;
  if (spyRes.status === "fulfilled" && spyRes.value.ok) {
    try {
      const sjs = await spyRes.value.json();
      if (sjs && typeof sjs.tags === "object" && !Array.isArray(sjs.tags)) {
        tags = sjs.tags;
      }
      if (sjs?.genre) {
        storeGenres = String(sjs.genre).split(",").map(x => x.trim()).filter(Boolean);
      }
      avgMins = Number(sjs?.average_forever || 0);
      medMins = Number(sjs?.median_forever || 0);
      owners = String(sjs?.owners || "").trim();
      spyName = String(sjs?.name || "").trim();
      spyDev = String(sjs?.developer || "").trim();
      pos = Number(sjs?.positive || 0);
      neg = Number(sjs?.negative || 0);
    } catch (_) {}
  }

  let name = spyName, desc = "", price = null, priceInitial = null, discount = 0, priceStatus = "Нет данных", dev = spyDev, year = null, shots = [];
  if (storeRes.status === "fulfilled" && storeRes.value.ok) {
    try {
      const payload = (await storeRes.value.json())?.[String(appid)];
      if (payload?.success && payload.data) {
        const d = payload.data;
        if (d.name) name = cleanHtml(d.name);
        desc = cleanHtml(d.short_description || "");
        if (!storeGenres.length && Array.isArray(d.genres)) {
          storeGenres = d.genres.map(g => g.description).filter(Boolean);
        }
        if (d.is_free) {
          price = 0;
          priceInitial = 0;
          discount = 0;
          priceStatus = "Бесплатно";
        } else if (d.price_overview && typeof d.price_overview.final === "number") {
          price = Math.round(d.price_overview.final) / 100;
          priceInitial = Math.round(d.price_overview.initial || d.price_overview.final) / 100;
          discount = Number(d.price_overview.discount_percent || 0);
          priceStatus = "Платная";
        }
        const devs = d.developers?.length ? d.developers : (d.publishers || []);
        if (devs.length) dev = String(devs[0]).trim();
        const mYr = String(d.release_date?.date || "").match(/(19\d{2}|20\d{2})/);
        if (mYr) year = Number(mYr[1]);
        shots = (d.screenshots || []).slice(0, 4).map(sc => sc.path_thumbnail || sc.path_full).filter(Boolean);
      }
    } catch (_) {}
  }

  const totalRev = pos + neg;
  const rating = totalRev > 0 ? Math.round((pos / totalRev) * 1000) / 10 : null;
  return jsonResponse({
    appid, cc, name, tags, storeGenres, avgMins, medMins, owners, ownersMin: parseOwnersMin(owners),
    pos, neg, rating, desc, price, priceInitial, discount, priceStatus, dev, year, shots
  }, 200, 604800);
}

async function handleBatchPrices(url) {
  const raw = String(url.searchParams.get("appids") || "");
  const cc = (url.searchParams.get("cc") || "ua").toLowerCase().slice(0, 2);
  const ids = raw
    .split(",")
    .map(s => Number(s.trim()))
    .filter(n => n > 0)
    .slice(0, 60);

  if (!ids.length) return jsonResponse({ cc, prices: {} }, 200, 60);

  try {
    const r = await fetchWithTimeout(
      `https://store.steampowered.com/api/appdetails?appids=${ids.join(",")}&cc=${cc}&filters=price_overview`,
      { headers: { "User-Agent": "Mozilla/5.0" } },
      6000
    );
    if (!r.ok) return jsonResponse({ cc, prices: {}, status: r.status }, 200, 60);
    const js = await r.json();
    const prices = {};
    let detectedCurrency = "";
    for (const id of ids) {
      const entry = js?.[String(id)];
      if (entry?.success && entry.data && !Array.isArray(entry.data) && entry.data.price_overview) {
        const po = entry.data.price_overview;
        if (!detectedCurrency && po.currency) detectedCurrency = String(po.currency);
        const fin = Number(po.final || 0);
        const init = Number(po.initial || fin);
        prices[String(id)] = {
          final: Math.round(fin) / 100,
          initial: Math.round(init) / 100,
          discount: Number(po.discount_percent || 0),
        };
      } else {
        prices[String(id)] = { final: 0, initial: 0, discount: 0 };
      }
    }
    return jsonResponse({ cc, currency: detectedCurrency, prices }, 200, 86400);
  } catch (_) {
    return jsonResponse({ cc, prices: {} }, 200, 60);
  }
}

async function callSteamReviewsV1(appid, languages, filterId, dayRange, apiKey) {
  const query = {
    appid,
    filter: filterId,
    languages,
    purchase_type: 1,
    num_per_page: 25,
    cursor: "*",
  };
  if (filterId === 0 && dayRange) query.day_range = dayRange;

  const qs = new URLSearchParams({ input_json: JSON.stringify(query) });
  if (apiKey) qs.set("key", apiKey);

  const r = await fetch(`https://api.steampowered.com/IUserReviewsService/GetAppReviews/v1/?${qs.toString()}`, {
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  if (!r.ok) return null;
  const js = await r.json();
  return js?.response || js || null;
}

async function handleReviews(url, env) {
  const appid = Number(url.searchParams.get("appid"));
  if (!appid || appid <= 0) return jsonResponse({ error: "Invalid appid" }, 400);

  const passes = [
    [["russian"], 0, 365],
    [["russian"], 1, 0],
    [["english"], 0, 365],
  ];

  const reviews = [];
  let ratingPct = null;

  for (const [langs, flt, dr] of passes) {
    if (reviews.length >= 4) break;
    try {
      const resp = await callSteamReviewsV1(appid, langs, flt, dr, env.STEAM_API_KEY);
      if (!resp) continue;

      if (ratingPct === null) {
        const tp = resp.total_positive ?? resp.query_summary?.total_positive;
        const tr = resp.total_reviews ?? resp.query_summary?.total_reviews;
        if (tp != null && tr > 0) ratingPct = Math.round((tp / tr) * 1000) / 10;
      }

      for (const rv of (resp.reviews || [])) {
        const txt = normalizeReview(rv.review);
        if (!txt) continue;
        if (reviews.some(x => x.text.slice(0, 28).toLowerCase() === txt.slice(0, 28).toLowerCase())) continue;
        const minsAuth = rv.author?.playtime_at_review || rv.author?.playtime_forever || 0;
        reviews.push({
          text: txt,
          up: Boolean(rv.voted_up),
          hrs: minsAuth ? Math.round((minsAuth / 60) * 10) / 10 : 0,
        });
        if (reviews.length >= 4) break;
      }
    } catch (_) {}
  }

  return jsonResponse({ appid, ratingPct, reviews }, 200, 259200);
}

async function handleAchievements(url, env) {
  const steamId = String(url.searchParams.get("steamid") || "").trim();
  const appid = Number(url.searchParams.get("appid"));
  if (!steamId || !appid || appid <= 0) {
    return jsonResponse({ error: "Invalid steamid or appid" }, 400);
  }
  if (!env.STEAM_API_KEY) {
    return jsonResponse({ error: "STEAM_API_KEY not configured" }, 500);
  }

  try {
    const r = await fetch(
      `https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v1/?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamid=${encodeURIComponent(steamId)}&appid=${appid}&l=russian`
    );
    if (!r.ok) {
      return jsonResponse({ appid, total: 0, unlocked: 0, items: [] }, 200, 86400);
    }
    const js = await r.json();
    const list = js?.playerstats?.achievements;
    if (!Array.isArray(list)) {
      return jsonResponse({ appid, total: 0, unlocked: 0, items: [] }, 200, 86400);
    }
    const items = [];
    for (const a of list) {
      if (a.achieved === 1 && Number(a.unlocktime) > 0) {
        items.push({
          t: Number(a.unlocktime),
          n: String(a.name || a.apiname || "Достижение").trim(),
        });
      }
    }
    return jsonResponse({ appid, total: list.length, unlocked: items.length, items }, 200, 86400);
  } catch (_) {
    return jsonResponse({ appid, total: 0, unlocked: 0, items: [] }, 200, 3600);
  }
}

async function handleBadges(url, env) {
  const steamId = String(url.searchParams.get("steamid") || "").trim();
  if (!steamId) return jsonResponse({ error: "Invalid steamid" }, 400);
  if (!env.STEAM_API_KEY) return jsonResponse({ error: "STEAM_API_KEY not configured" }, 500);

  try {
    const r = await fetch(
      `https://api.steampowered.com/IPlayerService/GetBadges/v1/?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamid=${encodeURIComponent(steamId)}`
    );
    if (!r.ok) return jsonResponse({ level: 0, xp: 0, badges: [] }, 200, 3600);
    const js = await r.json();
    const resp = js?.response || {};
    const badges = (resp.badges || [])
      .filter(b => Number(b.completion_time) > 0)
      .map(b => ({
        id: Number(b.badgeid || 0),
        lvl: Number(b.level || 1),
        t: Number(b.completion_time),
        appid: Number(b.appid || 0),
      }));
    return jsonResponse({
      level: Number(resp.player_level || 0),
      xp: Number(resp.player_xp || 0),
      badges,
    }, 200, 3600);
  } catch (_) {
    return jsonResponse({ level: 0, xp: 0, badges: [] }, 200, 1800);
  }
}

async function fetchInventoryPage(steamId, appid, contextid, count, startAssetId) {
  let targetUrl = `https://steamcommunity.com/inventory/${encodeURIComponent(steamId)}/${appid}/${encodeURIComponent(contextid)}?l=russian&count=${count}`;
  if (startAssetId) targetUrl += `&start_assetid=${encodeURIComponent(startAssetId)}`;

  const routes = [
    { name: "direct", url: targetUrl, unwrap: false },
    { name: "allorigins_raw", url: `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`, unwrap: false },
    { name: "allorigins_get", url: `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`, unwrap: true },
    { name: "corsproxy", url: `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`, unwrap: false },
  ];

  const diag = [];
  for (const rt of routes) {
    try {
      const r = await fetchWithTimeout(rt.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
          "Accept": "application/json, text/plain, */*",
          "Accept-Language": "ru-RU,ru;q=0.9,en;q=0.8",
        },
      }, 6000);
      diag.push(`${rt.name}:${r.status}`);
      if (rt.name === "direct" && r.status === 403) return { private: true };
      if (!r.ok) continue;

      let parsed = await r.json();
      if (rt.unwrap && parsed && typeof parsed.contents === "string") {
        parsed = JSON.parse(parsed.contents);
      }
      if (parsed && (Array.isArray(parsed.assets) || parsed.total_inventory_count === 0 || parsed.success === 1)) {
        return { data: parsed };
      }
    } catch (_) {
      diag.push(`${rt.name}:err`);
    }
  }
  return { failed: true, attempts: diag };
}

async function handleInventory(url) {
  const steamId = String(url.searchParams.get("steamid") || "").trim();
  const appid = Number(url.searchParams.get("appid"));
  const contextid = String(url.searchParams.get("contextid") || (appid === 753 ? "6" : "2"));
  const initialStartAssetId = String(url.searchParams.get("start_assetid") || "").trim();
  if (!steamId || !appid || appid <= 0) {
    return jsonResponse({ error: "Invalid steamid or appid" }, 400);
  }

  const pageSize = appid === 753 ? 75 : 100;
  const maxPages = appid === 753 ? 3 : 2;
  const allAssets = [];
  const descMap = new Map();
  let startAssetId = initialStartAssetId;
  let totalInventoryCount = 0;
  let moreItems = false;
  let partialError = false;

  for (let page = 0; page < maxPages; page++) {
    const res = await fetchInventoryPage(steamId, appid, contextid, pageSize, startAssetId);
    if (res.private) {
      return jsonResponse({ appid, private: true, totalCount: 0, loadedCount: 0, loadedAssets: 0, more: false, lastAssetId: "", items: [] }, 200, 300);
    }
    if (res.failed || !res.data) {
      if (page === 0) {
        return jsonResponse({
          appid,
          rateLimited: true,
          attempts: res.attempts || [],
          totalCount: 0,
          loadedCount: 0,
          loadedAssets: 0,
          more: Boolean(initialStartAssetId),
          lastAssetId: initialStartAssetId,
          items: [],
        }, 200, 0);
      }
      partialError = true;
      moreItems = Boolean(startAssetId);
      break;
    }

    const js = res.data;
    if (js.total_inventory_count != null) totalInventoryCount = Number(js.total_inventory_count);
    for (const d of (js.descriptions || [])) {
      descMap.set(`${d.classid}_${d.instanceid || "0"}`, d);
    }
    for (const a of (js.assets || [])) {
      allAssets.push(a);
    }

    moreItems = Boolean(js.more_items && js.last_assetid);
    if (!moreItems) {
      startAssetId = "";
      break;
    }
    startAssetId = String(js.last_assetid);
  }

  if (!allAssets.length || !descMap.size) {
    return jsonResponse({ appid, totalCount: totalInventoryCount, loadedCount: 0, loadedAssets: 0, more: false, lastAssetId: "", items: [] }, 200, 600);
  }

  const grouped = new Map();
  for (const a of allAssets) {
    const key = `${a.classid}_${a.instanceid || "0"}`;
    const d = descMap.get(key);
    if (!d) continue;
    const hashName = String(d.market_hash_name || d.market_name || d.name || "").trim();
    const groupKey = hashName || key;
    const amt = Math.max(1, Number(a.amount || 1));

    if (grouped.has(groupKey)) {
      grouped.get(groupKey).count += amt;
    } else {
      const rarityTag = (d.tags || []).find(t =>
        t.category === "Rarity" || t.category === "Quality" || t.category === "item_class"
      );
      const colorHex = (rarityTag?.color || d.name_color || "").replace(/^#/, "");
      grouped.set(groupKey, {
        appid,
        name: String(d.name || hashName).trim(),
        hashName,
        type: String(d.type || "").trim(),
        icon: String(d.icon_url_large || d.icon_url || ""),
        color: colorHex ? `#${colorHex}` : "",
        marketable: Boolean(d.marketable),
        tradable: Boolean(d.tradable),
        count: amt,
      });
    }
  }

  const items = Array.from(grouped.values());
  const loadedCount = items.reduce((s, x) => s + x.count, 0);
  return jsonResponse({
    appid,
    totalCount: Math.max(allAssets.length, totalInventoryCount),
    loadedCount,
    loadedAssets: allAssets.length,
    more: moreItems,
    lastAssetId: moreItems ? startAssetId : "",
    items,
  }, 200, partialError ? 0 : 1800);
}

async function handlePrices(url) {
  const appid = Number(url.searchParams.get("appid"));
  const reqCurr = String(url.searchParams.get("currency") || "UAH").toUpperCase();
  const currency = CURRENCY_FALLBACK_RATES[reqCurr] ? reqCurr : "UAH";

  const sources = {
    730:    "https://market.csgo.com/api/v2/prices/USD.json",
    570:    "https://market.dota2.net/api/v2/prices/USD.json",
    440:    "https://tf2.tm/api/v2/prices/USD.json",
    252490: "https://rust.tm/api/v2/prices/USD.json",
  };
  const srcUrl = sources[appid];
  if (!srcUrl) {
    const rate = await getUsdRate(currency);
    return jsonResponse({ appid, currency, rate, prices: {} }, 200, 3600);
  }

  try {
    const [rate, res] = await Promise.all([
      getUsdRate(currency),
      fetchWithTimeout(srcUrl, { headers: { "User-Agent": "Mozilla/5.0" } }, 7000),
    ]);

    if (!res.ok) {
      return jsonResponse({ appid, currency, rate, error: `HTTP ${res.status}`, prices: {} }, 200, 120);
    }

    const js = await res.json();
    const prices = {};
    const list = Array.isArray(js?.items) ? js.items : [];
    for (const it of list) {
      const usd = Number(it.price || 0);
      if (it.market_hash_name && usd > 0) {
        prices[it.market_hash_name] = Math.round(usd * rate * 100) / 100;
      }
    }

    return jsonResponse({ appid, currency, rate, count: Object.keys(prices).length, prices }, 200, 43200);
  } catch (_) {
    return jsonResponse({ appid, currency, rate: CURRENCY_FALLBACK_RATES[currency] || 43.0, prices: {} }, 200, 120);
  }
}

async function handleItemPrice(url) {
  const appid = Number(url.searchParams.get("appid"));
  const name = String(url.searchParams.get("name") || "").trim();
  const rawCurr = String(url.searchParams.get("currency") || "UAH").toUpperCase();
  const steamCurrId = STEAM_MARKET_CURRENCY_IDS[rawCurr] || (Number(rawCurr) > 0 ? Number(rawCurr) : 18);
  if (!appid || !name) return jsonResponse({ error: "Invalid appid or name" }, 400);

  const targetUrl = `https://steamcommunity.com/market/priceoverview/?appid=${appid}&currency=${steamCurrId}&market_hash_name=${encodeURIComponent(name)}`;
  const routes = [
    { name: "direct", url: targetUrl, unwrap: false },
    { name: "allorigins_raw", url: `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`, unwrap: false },
    { name: "allorigins_get", url: `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`, unwrap: true },
    { name: "corsproxy", url: `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`, unwrap: false },
  ];

  let anyRateLimited = false;
  for (const rt of routes) {
    try {
      const r = await fetchWithTimeout(rt.url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36",
          "Accept": "application/json, text/plain, */*",
        },
      }, 5000);
      if (r.status === 429) { anyRateLimited = true; continue; }
      if (!r.ok) continue;

      let js = await r.json();
      if (rt.unwrap && js && typeof js.contents === "string") {
        js = JSON.parse(js.contents);
      }
      if (js && js.success) {
        const price = parseSteamPrice(js.median_price) ?? parseSteamPrice(js.lowest_price);
        return jsonResponse({ appid, name, currency: rawCurr, price, volume: js.volume || "" }, 200, 86400);
      }
      if (js && js.success === false) {
        return jsonResponse({ appid, name, currency: rawCurr, price: null }, 200, 3600);
      }
    } catch (_) {}
  }

  return jsonResponse({ appid, name, currency: rawCurr, price: null, rateLimited: anyRateLimited }, 200, 0);
}

// ==================== RECOMMENDATION ENDPOINTS ====================
async function handleMoreLike(url) {
  const appid = Number(url.searchParams.get("appid"));
  if (!appid || appid <= 0) return jsonResponse({ error: "Invalid appid" }, 400);

  const targetUrl = `https://store.steampowered.com/recommended/morelike/app/${appid}/?l=russian`;
  let html = "";

  try {
    const r = await fetchWithTimeout(targetUrl, { headers: STEAM_MATURE_HEADERS }, 6000);
    if (r.ok) html = await r.text();
  } catch (_) {}

  if (!html || !html.includes("data-ds-appid")) {
    try {
      const r2 = await fetchWithTimeout(
        `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
        { headers: { "User-Agent": STEAM_MATURE_HEADERS["User-Agent"] } },
        6000
      );
      if (r2.ok) html = await r2.text();
    } catch (_) {}
  }

  if (!html) return jsonResponse({ appid, items: [] }, 200, 300);

  // Extract readable names from /app/{id}/{Slug}/ URLs
  const slugNames = new Map();
  const reSlug = /store\.steampowered\.com\/app\/(\d+)\/([^/"'?#<>]+)/gi;
  let ms;
  while ((ms = reSlug.exec(html)) !== null) {
    const id = Number(ms[1]);
    if (id > 0 && !slugNames.has(id)) {
      const nm = slugToTitle(ms[2]);
      if (nm && !/^\d+$/.test(nm)) slugNames.set(id, nm);
    }
  }

  // Extract ordered unique single appids from data-ds-appid
  const items = [];
  const seen = new Set([appid]);
  const reId = /data-ds-appid="(\d+)"/gi;
  let m;
  while ((m = reId.exec(html)) !== null) {
    const id = Number(m[1]);
    if (id > 0 && !seen.has(id)) {
      seen.add(id);
      items.push({ appid: id, name: slugNames.get(id) || `App ${id}` });
      if (items.length >= 22) break;
    }
  }

  // Fallback: pull from /app/{id}/ links if data-ds-appid wasn't present
  if (items.length < 4) {
    for (const [id, nm] of slugNames.entries()) {
      if (!seen.has(id)) {
        seen.add(id);
        items.push({ appid: id, name: nm });
        if (items.length >= 20) break;
      }
    }
  }

  return jsonResponse({ appid, count: items.length, items }, 200, items.length ? 604800 : 300);
}

async function handleTagGames(url) {
  const tag = String(url.searchParams.get("tag") || "").trim();
  if (!tag) return jsonResponse({ error: "Invalid tag" }, 400);

  try {
    const r = await fetchWithTimeout(
      `https://steamspy.com/api.php?request=tag&tag=${encodeURIComponent(tag)}`,
      { headers: { "User-Agent": "Mozilla/5.0" } },
      7500
    );
    if (!r.ok) return jsonResponse({ tag, count: 0, items: [] }, 200, 300);
    const js = await r.json();
    if (!js || typeof js !== "object") return jsonResponse({ tag, count: 0, items: [] }, 200, 300);

    const parsed = [];
    for (const raw of Object.values(js)) {
      const id = Number(raw?.appid || 0);
      const name = String(raw?.name || "").trim();
      if (!id || !name) continue;
      const pos = Number(raw?.positive || 0);
      const neg = Number(raw?.negative || 0);
      const total = pos + neg;
      if (total < 40) continue;

      const rating = Math.round((pos / total) * 1000) / 10;
      const bayes = (pos + 25 * 0.72) / (total + 25);
      const owners = String(raw?.owners || "").trim();
      const ownersMin = parseOwnersMin(owners);

      parsed.push({
        appid: id,
        name,
        dev: String(raw?.developer || "").split(",")[0].trim(),
        pos,
        neg,
        rating,
        owners,
        ownersMin,
        avgMins: Number(raw?.average_forever || 0),
        _pop: bayes * Math.log10(total + 10),
        _gem: (ownersMin > 0 && ownersMin <= 500000 && total >= 60 && rating >= 83)
          ? (bayes * 100 + Math.log10(total + 1) * 4)
          : 0,
      });
    }

    const topPop = [...parsed].sort((a, b) => b._pop - a._pop).slice(0, 120);
    const topGems = parsed.filter(x => x._gem > 0).sort((a, b) => b._gem - a._gem).slice(0, 45);

    const out = [];
    const seen = new Set();
    for (const it of [...topPop, ...topGems]) {
      if (seen.has(it.appid)) continue;
      seen.add(it.appid);
      out.push({
        appid: it.appid,
        name: it.name,
        dev: it.dev,
        pos: it.pos,
        neg: it.neg,
        rating: it.rating,
        owners: it.owners,
        ownersMin: it.ownersMin,
        avgMins: it.avgMins,
      });
    }

    return jsonResponse({ tag, count: out.length, items: out }, 200, out.length ? 259200 : 300);
  } catch (_) {
    return jsonResponse({ tag, count: 0, items: [] }, 200, 300);
  }
}

async function handleDevGames(url) {
  const dev = String(url.searchParams.get("dev") || "").trim();
  if (!dev) return jsonResponse({ error: "Invalid dev" }, 400);

  const items = [];
  const seen = new Set();

  // Primary: Steam Store infinite search (category1=998 -> Games only, no DLC/OST)
  try {
    const r = await fetchWithTimeout(
      `https://store.steampowered.com/search/results/?developer=${encodeURIComponent(dev)}&category1=998&infinite=1&l=russian`,
      { headers: STEAM_MATURE_HEADERS },
      6000
    );
    if (r.ok) {
      const js = await r.json();
      const html = String(js?.results_html || "");
      const reRow = /data-ds-appid="(\d+)"[\s\S]{0,2600}?<span class="title">([\s\S]*?)<\/span>/gi;
      let m;
      while ((m = reRow.exec(html)) !== null) {
        const id = Number(m[1]);
        const name = cleanHtml(m[2]);
        if (id > 0 && name && !seen.has(id)) {
          seen.add(id);
          items.push({ appid: id, name, dev });
          if (items.length >= 30) break;
        }
      }
    }
  } catch (_) {}

  // Fallback: json=1 format
  if (!items.length) {
    try {
      const r2 = await fetchWithTimeout(
        `https://store.steampowered.com/search/results/?developer=${encodeURIComponent(dev)}&category1=998&json=1&l=russian`,
        { headers: STEAM_MATURE_HEADERS },
        5500
      );
      if (r2.ok) {
        const js2 = await r2.json();
        for (const it of (js2?.items || [])) {
          const ml = String(it?.logo || "").match(/\/apps\/(\d+)\//);
          const id = ml ? Number(ml[1]) : 0;
          const name = cleanHtml(it?.name || "");
          if (id > 0 && name && !seen.has(id)) {
            seen.add(id);
            items.push({ appid: id, name, dev });
            if (items.length >= 30) break;
          }
        }
      }
    } catch (_) {}
  }

  return jsonResponse({ dev, count: items.length, items }, 200, items.length ? 604800 : 300);
}

async function handleWishlist(url, env) {
  const steamId = String(url.searchParams.get("steamid") || "").trim();
  if (!steamId) return jsonResponse({ error: "Invalid steamid" }, 400);
  if (!env.STEAM_API_KEY) return jsonResponse({ steamId, count: 0, appids: [] }, 200, 300);

  try {
    const r = await fetchWithTimeout(
      `https://api.steampowered.com/IWishlistService/GetWishlist/v1/?key=${encodeURIComponent(env.STEAM_API_KEY)}&steamid=${encodeURIComponent(steamId)}`,
      { headers: { "User-Agent": "Mozilla/5.0" } },
      5500
    );
    if (!r.ok) return jsonResponse({ steamId, count: 0, appids: [] }, 200, 600);
    const js = await r.json();
    const list = js?.response?.items;
    const appids = Array.isArray(list)
      ? list.map(x => Number(x?.appid || 0)).filter(n => n > 0)
      : [];
    return jsonResponse({ steamId, count: appids.length, appids }, 200, 900);
  } catch (_) {
    return jsonResponse({ steamId, count: 0, appids: [] }, 200, 300);
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "GET") {
      return jsonResponse({ error: "Method not allowed" }, 405);
    }

    const url = new URL(request.url);
    const cache = caches.default;
    const cacheKey = new Request(url.toString(), request);

    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    let response;
    if (url.pathname === "/api/profile") {
      response = await handleProfile(url, env);
    } else if (url.pathname === "/api/appmeta") {
      response = await handleAppMeta(url);
    } else if (url.pathname === "/api/batchprices") {
      response = await handleBatchPrices(url);
    } else if (url.pathname === "/api/reviews") {
      response = await handleReviews(url, env);
    } else if (url.pathname === "/api/achievements") {
      response = await handleAchievements(url, env);
    } else if (url.pathname === "/api/badges") {
      response = await handleBadges(url, env);
    } else if (url.pathname === "/api/inventory") {
      response = await handleInventory(url);
    } else if (url.pathname === "/api/prices") {
      response = await handlePrices(url);
    } else if (url.pathname === "/api/itemprice") {
      response = await handleItemPrice(url);
    } else if (url.pathname === "/api/morelike") {
      response = await handleMoreLike(url);
    } else if (url.pathname === "/api/taggames") {
      response = await handleTagGames(url);
    } else if (url.pathname === "/api/devgames") {
      response = await handleDevGames(url);
    } else if (url.pathname === "/api/wishlist") {
      response = await handleWishlist(url, env);
    } else {
      return jsonResponse({
        ok: true,
        service: "Steam Hub API Proxy",
        endpoints: [
          "/api/profile?input=...",
          "/api/appmeta?appid=...&cc=ua",
          "/api/batchprices?appids=...&cc=ua",
          "/api/reviews?appid=...",
          "/api/achievements?steamid=...&appid=...",
          "/api/badges?steamid=...",
          "/api/inventory?steamid=...&appid=...&start_assetid=...",
          "/api/prices?appid=...&currency=UAH",
          "/api/itemprice?appid=...&name=...&currency=UAH",
          "/api/morelike?appid=...",
          "/api/taggames?tag=...",
          "/api/devgames?dev=...",
          "/api/wishlist?steamid=..."
        ]
      }, 200, 60);
    }

    if (response.status === 200 && response.headers.get("Cache-Control")) {
      ctx.waitUntil(cache.put(cacheKey, response.clone()));
    }
    return response;
  }
};
