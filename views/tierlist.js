(function () {
  const STYLE_ID = "style-view-tierlist";

  const CSS = `
  .tl-power-wrap {
    background: rgba(15, 23, 42, 0.84); border: 1.4px solid var(--border);
    border-radius: 14px; padding: 10px 14px; margin-bottom: 12px;
  }
  .tl-power-head {
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    font-size: 11px; font-weight: 800; color: var(--text-sub);
    margin-bottom: 7px; text-transform: uppercase; letter-spacing: 0.5px;
  }
  .tl-power-bar { height: 14px; border-radius: 99px; overflow: hidden; display: flex; background: #090E1A; gap: 2px; }
  .tl-pb-seg { height: 100%; transition: width 0.3s ease; cursor: pointer; }
  .tl-pb-seg:hover { filter: brightness(1.22); }
  .tl-power-leg { display: flex; flex-wrap: wrap; gap: 11px; margin-top: 8px; font-size: 11.5px; color: var(--text-sub); }
  .tl-pl-it { display: inline-flex; align-items: center; gap: 5px; }
  .tl-pl-dot { width: 9px; height: 9px; border-radius: 3px; }

  .tl-toolbar {
    display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 14px;
    background: rgba(15, 23, 42, 0.84); border: 1.4px solid var(--border);
    border-radius: 14px; padding: 10px 14px;
  }
  .tl-search { flex: 1 1 220px; position: relative; }
  .tl-search input {
    width: 100%; background: #090E1A; border: 1.4px solid #26344F; border-radius: 9px;
    padding: 7px 12px 7px 32px; color: var(--text-main); font-size: 13px; outline: none;
  }
  .tl-search input:focus { border-color: var(--accent); }
  .tl-search::before { content: "🔍"; position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: 13px; opacity: 0.7; }

  .tl-select {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 10px; border-radius: 9px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }
  .tl-btn {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 11px; border-radius: 9px; font-size: 12.5px; font-weight: 700;
    cursor: pointer; transition: all 0.15s; user-select: none;
  }
  .tl-btn:hover { border-color: var(--accent); background: #1A2847; }
  .tl-btn.active { background: rgba(56, 189, 248, 0.18); border-color: var(--accent); color: var(--accent); }
  .tl-size-grp { display: inline-flex; border-radius: 9px; overflow: hidden; border: 1.4px solid #26344F; }
  .tl-size-grp .tl-btn { border: none; border-radius: 0; padding: 7px 10px; }
  .tl-size-grp .tl-btn + .tl-btn { border-left: 1px solid #26344F; }

  .tl-board { --card-w: 112px; --card-h: 152px; display: flex; flex-direction: column; gap: 10px; }
  .tl-board.size-sm { --card-w: 84px; --card-h: 114px; }
  .tl-board.size-lg { --card-w: 142px; --card-h: 194px; }

  .tl-row {
    display: grid; grid-template-columns: 142px 1fr; min-height: calc(var(--card-h) + 22px);
    background: rgba(12, 19, 36, 0.90); border: 1.4px solid var(--border);
    border-radius: 14px; overflow: hidden; transition: border-color 0.16s, box-shadow 0.16s;
  }
  .tl-row.drag-over {
    border-color: var(--tier-clr);
    box-shadow: 0 0 0 2px color-mix(in srgb, var(--tier-clr) 55%, transparent);
  }
  @media (max-width: 700px) { .tl-row { grid-template-columns: 1fr; } }

  .tl-badge {
    background: var(--tier-grad); padding: 14px 10px;
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    text-align: center; color: #090D16; user-select: none;
  }
  .tl-row[data-tier="S"] .tl-badge,
  .tl-row[data-tier="E"] .tl-badge,
  .tl-row[data-tier="F"] .tl-badge { color: #fff; text-shadow: 0 2px 8px rgba(0, 0, 0, 0.35); }
  .tl-b-let { font-size: 44px; font-weight: 900; line-height: 0.95; }
  .tl-b-ttl { font-size: 11px; font-weight: 800; text-transform: uppercase; margin-top: 5px; }
  .tl-b-rng { font-size: 10.5px; font-weight: 700; margin-top: 2px; padding: 2px 8px; border-radius: 99px; background: rgba(0,0,0,0.22); }
  .tl-b-st  { font-size: 10.5px; font-weight: 700; margin-top: 7px; line-height: 1.3; }

  .tl-content { padding: 11px 12px; display: flex; flex-direction: column; justify-content: center; gap: 10px; }
  .tl-cards { display: flex; flex-wrap: wrap; gap: 9px; align-items: flex-start; }
  .tl-empty { color: var(--text-dim); font-size: 12.5px; font-style: italic; padding: 10px 6px; }

  .tl-card {
    position: relative; width: var(--card-w); height: var(--card-h);
    border-radius: 10px; overflow: hidden;
    background: color-mix(in srgb, var(--g-clr) 22%, #0F172A);
    border: 1.5px solid #26344F; cursor: pointer; flex-shrink: 0;
    display: flex; flex-direction: column; justify-content: space-between;
    transition: transform 0.15s, box-shadow 0.15s, border-color 0.15s, opacity 0.15s;
  }
  .tl-card[draggable="true"] { cursor: grab; }
  .tl-card.dragging { opacity: 0.35; transform: scale(0.95); }
  .tl-card:hover {
    transform: translateY(-4px) scale(1.05); z-index: 20; border-color: var(--tier-clr);
    box-shadow: 0 12px 26px rgba(0,0,0,0.75), 0 0 14px color-mix(in srgb, var(--tier-clr) 55%, transparent);
  }
  .tl-card img.tl-cov { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 25%; transition: transform 0.22s; }
  .tl-card:hover img.tl-cov { transform: scale(1.07); }
  .tl-vig { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(6,10,19,0.72) 0%, rgba(6,10,19,0.06) 42%, rgba(6,10,19,0.92) 100%); pointer-events: none; }
  .tl-top { position: relative; z-index: 2; display: flex; justify-content: space-between; padding: 5px 5px 0; gap: 3px; }
  .tl-hrs { background: rgba(7,11,20,0.84); border: 1px solid color-mix(in srgb, var(--tier-clr) 70%, transparent); color: #fff; font-size: 10px; font-weight: 800; padding: 2px 6px; border-radius: 6px; margin-left: auto; }
  .tl-rate { background: rgba(7,11,20,0.78); color: #FACC15; font-size: 9px; font-weight: 700; padding: 2px 5px; border-radius: 5px; }
  .tl-board.size-sm .tl-rate { display: none; }
  .tl-bot { position: relative; z-index: 2; padding: 5px 6px 6px; border-bottom: 3px solid var(--g-clr); }
  .tl-title { font-size: 10.5px; font-weight: 700; color: #F8FAFC; line-height: 1.2; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; text-shadow: 0 1px 4px #000; }
  .tl-board.size-sm .tl-title { font-size: 9px; -webkit-line-clamp: 1; }
  .tl-genre { font-size: 8.5px; font-weight: 700; color: var(--g-clr); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }
  .tl-board.size-sm .tl-genre { display: none; }

  .tl-expand-btn {
    align-self: flex-start; background: rgba(30, 41, 59, 0.82); border: 1px dashed #475569;
    color: #E2E8F0; padding: 7px 14px; border-radius: 8px; font-size: 12px; font-weight: 700; cursor: pointer;
  }
  .tl-expand-btn:hover { border-color: var(--accent); color: var(--accent); }

  .tl-move-bar {
    display: flex; align-items: center; gap: 6px; flex-wrap: wrap;
    background: #0A1020; border: 1px solid var(--border); border-radius: 10px;
    padding: 8px 10px; margin-bottom: 14px;
  }
  .tl-move-bar span { font-size: 11px; font-weight: 700; color: var(--text-sub); margin-right: 4px; }
  .tl-mt-btn {
    width: 30px; height: 28px; border-radius: 7px; border: 1px solid #334155;
    background: #131D33; color: #fff; font-weight: 800; font-size: 12px; cursor: pointer;
  }
  .tl-mt-btn.cur { background: var(--mt-clr); border-color: #fff; color: #090D16; }

  /* CRT Overrides */
  body.theme-crt .tl-power-wrap,
  body.theme-crt .tl-toolbar,
  body.theme-crt .tl-row,
  body.theme-crt .tl-move-bar {
    background: #131C16 !important; border-color: #6DF5A4 !important;
  }
  body.theme-crt .tl-search input,
  body.theme-crt .tl-select,
  body.theme-crt .tl-btn,
  body.theme-crt .tl-expand-btn,
  body.theme-crt .tl-mt-btn {
    background: #101813 !important; border-color: #4DBB7A !important; color: #9EFFC4 !important;
    font-family: 'Consolas', monospace;
  }
  body.theme-crt .tl-btn.active,
  body.theme-crt .tl-mt-btn.cur { background: rgba(109,245,164,0.24) !important; border-color: #9EFFC4 !important; color: #E8FFF1 !important; }
  body.theme-crt .tl-badge {
    background: #16291E !important; border-right: 1.6px solid #6DF5A4 !important;
    color: #9EFFC4 !important; text-shadow: 0 0 8px rgba(109,245,164,0.6) !important;
  }
  body.theme-crt .tl-row[data-tier="S"] .tl-badge { background: #1E3E2B !important; }
  body.theme-crt .tl-row[data-tier="F"] .tl-badge { background: #111814 !important; opacity: 0.85; }
  body.theme-crt .tl-card { background: #111914 !important; border-color: #4DBB7A !important; }
  body.theme-crt .tl-card:hover { border-color: #9EFFC4 !important; box-shadow: 0 0 16px rgba(128,255,178,0.55) !important; }
  body.theme-crt .tl-bot { border-bottom-color: #6DF5A4 !important; }
  body.theme-crt .tl-hrs, body.theme-crt .tl-rate, body.theme-crt .tl-title, body.theme-crt .tl-genre { color: #9EFFC4 !important; border-color: #6DF5A4 !important; }
  body.theme-crt .tl-pb-seg { background: #6DF5A4 !important; border-right: 2px solid #0E1511; opacity: 0.85; }
  body.theme-crt .tl-pb-seg:nth-child(2) { opacity: 0.68; }
  body.theme-crt .tl-pb-seg:nth-child(3) { opacity: 0.54; }
  body.theme-crt .tl-pb-seg:nth-child(4) { opacity: 0.42; }
  body.theme-crt .tl-pb-seg:nth-child(5) { opacity: 0.30; }
  body.theme-crt .tl-pl-dot { background: #80FFB2 !important; }
  `;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const TIERS = [
    { id: "S", title: "Легенды",       range: "100+ ч",   grad: "linear-gradient(135deg, #FF4D6D 0%, #F59E0B 100%)", color: "#FF5E78" },
    { id: "A", title: "Фавориты",      range: "40–100 ч", grad: "linear-gradient(135deg, #FB923C 0%, #EA580C 100%)", color: "#FB923C" },
    { id: "B", title: "Отлично зашло", range: "15–40 ч",  grad: "linear-gradient(135deg, #FACC15 0%, #CA8A04 100%)", color: "#FACC15" },
    { id: "C", title: "Поиграл",       range: "5–15 ч",   grad: "linear-gradient(135deg, #34D399 0%, #059669 100%)", color: "#34D399" },
    { id: "D", title: "Попробовал",    range: "1–5 ч",    grad: "linear-gradient(135deg, #38BDF8 0%, #0284C7 100%)", color: "#38BDF8" },
    { id: "E", title: "Заглянул",      range: "< 1 ч",    grad: "linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)", color: "#A855F7" },
    { id: "F", title: "Не запускал",   range: "0 ч",      grad: "linear-gradient(135deg, #64748B 0%, #334155 100%)", color: "#94A3B8" },
  ];

  let currentRoot = null, currentState = null;
  let searchQ = "", activeGenre = "", sortBy = "hours", cardSize = "size-md";
  let showF = true, dragOn = true, fExpanded = false, draggedAppid = null;
  let customOverrides = {};
  const F_PREVIEW_LIMIT = 28;

  function storageKey(steamId) { return `steam_tiers_${steamId}`; }

  function loadOverrides(steamId) {
    try {
      const raw = localStorage.getItem(storageKey(steamId));
      return raw ? JSON.parse(raw) : {};
    } catch (_) { return {}; }
  }

  function saveOverrides(steamId) {
    try { localStorage.setItem(storageKey(steamId), JSON.stringify(customOverrides)); } catch (_) {}
  }

  function getTierOf(g) {
    return customOverrides[String(g.appid)] || g.tier;
  }

  function setTierOf(g, newTier) {
    if (newTier === g.tier) delete customOverrides[String(g.appid)];
    else customOverrides[String(g.appid)] = newTier;
    saveOverrides(currentState.steamId);
  }

  function fmtPillH(g) {
    return g.mins <= 0 ? "0 ч" : (g.hours >= 100 ? `${Math.round(g.hours)} ч` : (g.hours >= 1 ? `${g.hours.toFixed(1)} ч` : `${g.mins} м`));
  }

  function openTierModal(g, state, onMoved) {
    const { esc, headerUrl } = window.SteamHub.utils;
    const curTier = getTierOf(g);
    const tm = TIERS.find(t => t.id === curTier) || TIERS[6];
    const totalH = state.games.reduce((s, x) => s + x.hours, 0);
    const pct = totalH > 0 ? ((g.hours / totalH) * 100).toFixed(2) : "0.00";
    const clr = state.isCrt ? "#80FFB2" : (g.color || "#38BDF8");
    const tagsHtml = (g.tags || []).map(t => `<span class="m-tag">#${esc(t)}</span>`).join("");

    document.getElementById("modalCard").style.borderColor = clr;
    document.getElementById("modalContent").innerHTML = `
      <div class="modal-banner">
        <button type="button" class="modal-close" onclick="window.SteamHub.ui.closeModal()">✕</button>
        <img src="${headerUrl(g.appid)}" alt="${esc(g.name)}" onerror="this.style.display='none'">
        <div class="modal-head-ov">
          <div class="m-sym-box" style="background:${tm.grad};border-color:#fff">
            <span style="font-size:26px;font-weight:900;color:#fff;line-height:1">${curTier}</span>
          </div>
          <div>
            <div style="font-size:19px;font-weight:800;color:#fff;line-height:1.2">${esc(g.name)}</div>
            <div style="font-size:12px;font-weight:700;color:${clr};margin-top:3px">${esc(g.genre)} • ${curTier}-тир (${tm.title})</div>
          </div>
        </div>
      </div>
      <div class="m-body">
        <div id="tlMoveBar" class="tl-move-bar"><span>Переместить в тир:</span></div>
        <div class="m-stats">
          <div class="m-st"><div class="m-st-l">Наиграно</div><div class="m-st-v">${esc(g.prettyTime)}</div></div>
          <div class="m-st"><div class="m-st-l">Доля времени</div><div class="m-st-v">${pct}%</div></div>
          <div class="m-st"><div class="m-st-l">Цена / Рейтинг</div><div class="m-st-v">${g.rating ? "★ " + g.rating + "%" : (g.price !== null ? (g.price === 0 ? "Free" : Math.round(g.price) + " ₴") : "Н/Д")}</div></div>
        </div>
        <div class="m-desc">${g.desc ? esc(g.desc) : "Описание подгружается из Steam Store API или отсутствует."}</div>
        ${tagsHtml ? `<div class="m-tags">${tagsHtml}</div>` : ""}
        <div class="m-links">
          <a class="m-btn-st" href="https://store.steampowered.com/app/${g.appid}/" target="_blank" rel="noopener">Открыть в Steam ↗</a>
          <a class="m-btn-db" href="https://steamdb.info/app/${g.appid}/" target="_blank" rel="noopener">Открыть на SteamDB ↗</a>
        </div>
      </div>`;

    const mb = document.getElementById("tlMoveBar");
    TIERS.forEach(t => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tl-mt-btn" + (curTier === t.id ? " cur" : "");
      b.style.setProperty("--mt-clr", t.color);
      b.textContent = t.id;
      b.onclick = () => {
        setTierOf(g, t.id);
        onMoved();
        openTierModal(g, state, onMoved);
      };
      mb.appendChild(b);
    });
    document.getElementById("modalBackdrop").classList.add("open");
  }

  function renderBoard(root, state) {
    const { esc, coverUrls, attachCoverFallback } = window.SteamHub.utils;
    const board = root.querySelector("#tlBoard");
    const powerBar = root.querySelector("#tlPowerBar");
    const powerLeg = root.querySelector("#tlPowerLeg");
    if (!board) return;

    const q = searchQ.trim().toLowerCase();
    const filtered = state.games.filter(g => {
      if (activeGenre && g.genre !== activeGenre) return false;
      if (!q) return true;
      return g.name.toLowerCase().includes(q)
        || g.genre.toLowerCase().includes(q)
        || (g.tags || []).some(t => t.toLowerCase().includes(q));
    });

    const shownCnt = showF ? filtered.length : filtered.filter(g => getTierOf(g) !== "F").length;
    root.querySelector("#tlVisBadge").textContent = `Показано игр: ${shownCnt} из ${state.games.length}`;

    // Power Bar
    powerBar.innerHTML = ""; powerLeg.innerHTML = "";
    const totalH = filtered.reduce((s, g) => s + g.hours, 0);
    TIERS.forEach(t => {
      const list = filtered.filter(g => getTierOf(g) === t.id);
      const hrs = list.reduce((s, g) => s + g.hours, 0);
      const pct = totalH > 0 ? (hrs / totalH * 100) : 0;
      if (t.id !== "F" && pct > 0.15) {
        const seg = document.createElement("div");
        seg.className = "tl-pb-seg"; seg.style.width = `${pct}%`; seg.style.background = t.grad;
        seg.title = `${t.id}-тир: ${list.length} игр • ${hrs.toFixed(1)} ч (${pct.toFixed(1)}%)`;
        seg.onclick = () => {
          const r = board.querySelector(`.tl-row[data-tier="${t.id}"]`);
          if (r) r.scrollIntoView({ behavior: "smooth", block: "center" });
        };
        powerBar.appendChild(seg);
      }
      const it = document.createElement("span");
      it.className = "tl-pl-it";
      it.innerHTML = `<span class="tl-pl-dot" style="background:${t.color}"></span><b>${t.id}</b>: ${list.length}` + (t.id !== "F" ? ` (${pct.toFixed(1)}%)` : "");
      powerLeg.appendChild(it);
    });

    function sortList(arr, tid) {
      return arr.slice().sort((a, b) => {
        if (sortBy === "hours") return tid === "F" ? (b.rating ?? -1) - (a.rating ?? -1) : (b.mins - a.mins || (b.rating ?? -1) - (a.rating ?? -1));
        if (sortBy === "rating") return (b.rating ?? -1) - (a.rating ?? -1) || b.mins - a.mins;
        if (sortBy === "price") return (b.price ?? -1) - (a.price ?? -1) || b.mins - a.mins;
        return a.shortName.localeCompare(b.shortName);
      });
    }

    board.innerHTML = "";
    TIERS.forEach(t => {
      if (t.id === "F" && !showF) return;
      const tGames = sortList(filtered.filter(g => getTierOf(g) === t.id), t.id);
      const tHrs = tGames.reduce((s, g) => s + g.hours, 0);

      const row = document.createElement("div");
      row.className = "tl-row"; row.dataset.tier = t.id;
      row.style.setProperty("--tier-grad", t.grad);
      row.style.setProperty("--tier-clr", t.color);

      row.ondragover = e => { if (!dragOn) return; e.preventDefault(); row.classList.add("drag-over"); };
      row.ondragleave = () => row.classList.remove("drag-over");
      row.ondrop = e => {
        e.preventDefault(); row.classList.remove("drag-over");
        const aid = Number(e.dataTransfer.getData("text/plain") || draggedAppid);
        const gm = state.games.find(x => x.appid === aid);
        if (gm && getTierOf(gm) !== t.id) {
          setTierOf(gm, t.id);
          renderBoard(root, state);
        }
      };

      const badge = document.createElement("div");
      badge.className = "tl-badge";
      badge.innerHTML = `<div class="tl-b-let">${t.id}</div><div class="tl-b-ttl">${t.title}</div><div class="tl-b-rng">${t.range}</div><div class="tl-b-st">${t.id === "F" ? tGames.length + " игр" : tGames.length + " игр<br>" + tHrs.toFixed(1) + " ч"}</div>`;

      const content = document.createElement("div");
      content.className = "tl-content";
      const cw = document.createElement("div");
      cw.className = "tl-cards";

      if (tGames.length === 0) {
        cw.innerHTML = `<div class="tl-empty">Нет игр по текущим фильтрам (можно перетащить сюда игру мышкой)</div>`;
        content.appendChild(cw);
      } else {
        const trunc = (t.id === "F" && !fExpanded && !q && !activeGenre && tGames.length > F_PREVIEW_LIMIT);
        const slice = trunc ? tGames.slice(0, F_PREVIEW_LIMIT) : tGames;
        slice.forEach(g => {
          const card = document.createElement("div");
          card.className = "tl-card";
          card.style.setProperty("--g-clr", g.color);
          card.style.setProperty("--tier-clr", t.color);
          card.draggable = dragOn;

          const img = document.createElement("img");
          img.className = "tl-cov"; img.loading = "lazy"; img.alt = g.shortName;
          attachCoverFallback(img, coverUrls(g.appid));

          const rateHtml = g.rating ? `<span class="tl-rate">★${Math.round(g.rating)}%</span>` : "";
          card.innerHTML = `<div class="tl-vig"></div><div class="tl-top">${rateHtml}<span class="tl-hrs">${fmtPillH(g)}</span></div><div class="tl-bot"><div class="tl-title" title="${esc(g.name)}">${esc(g.shortName)}</div><div class="tl-genre">${esc(g.genre)}</div></div>`;
          card.prepend(img);

          card.onclick = () => openTierModal(g, state, () => renderBoard(root, state));
          card.ondragstart = e => {
            if (!dragOn) { e.preventDefault(); return; }
            draggedAppid = g.appid;
            card.classList.add("dragging");
            e.dataTransfer.setData("text/plain", String(g.appid));
          };
          card.ondragend = () => {
            card.classList.remove("dragging");
            draggedAppid = null;
            board.querySelectorAll(".tl-row.drag-over").forEach(r => r.classList.remove("drag-over"));
          };
          cw.appendChild(card);
        });
        content.appendChild(cw);

        if (trunc) {
          const eb = document.createElement("button");
          eb.type = "button"; eb.className = "tl-expand-btn";
          eb.textContent = `▼ Показать все ${tGames.length} игр в F-тире (сейчас первые ${F_PREVIEW_LIMIT})`;
          eb.onclick = () => { fExpanded = true; renderBoard(root, state); };
          content.appendChild(eb);
        } else if (t.id === "F" && fExpanded && !q && !activeGenre && tGames.length > F_PREVIEW_LIMIT) {
          const cb = document.createElement("button");
          cb.type = "button"; cb.className = "tl-expand-btn";
          cb.textContent = `▲ Свернуть F-тир до ${F_PREVIEW_LIMIT} игр`;
          cb.onclick = () => { fExpanded = false; renderBoard(root, state); };
          content.appendChild(cb);
        }
      }

      row.appendChild(badge);
      row.appendChild(content);
      board.appendChild(row);
    });
  }

  function populateGenreSelect(root, state) {
    const sel = root.querySelector("#tlGenreSel");
    if (!sel) return;
    const prev = activeGenre;
    sel.innerHTML = `<option value="">Все жанры (${(state.genres || []).length})</option>`;
    (state.genres || []).forEach(gr => {
      const o = document.createElement("option");
      o.value = gr.name;
      o.textContent = `${gr.name} (${gr.total})`;
      sel.appendChild(o);
    });
    sel.value = prev;
  }

  window.SteamHub.registerView("tierlist", {
    mount(root, state) {
      ensureStyles();
      currentRoot = root;
      currentState = state;
      customOverrides = loadOverrides(state.steamId);

      const { esc } = window.SteamHub.utils;
      root.innerHTML = `
        <div class="tl-power-wrap">
          <div class="tl-power-head">
            <span>Распределение наигранных часов по тирам (S → E)</span>
            <span id="tlVisBadge" style="color:var(--accent)"></span>
          </div>
          <div id="tlPowerBar" class="tl-power-bar"></div>
          <div id="tlPowerLeg" class="tl-power-leg"></div>
        </div>

        <div class="tl-toolbar">
          <div class="tl-search"><input id="tlSearch" type="text" value="${esc(searchQ)}" placeholder="Поиск по названию, жанру или тегам..."></div>
          <select id="tlGenreSel" class="tl-select"></select>
          <select id="tlSortSel" class="tl-select">
            <option value="hours">Сортировка: По часам ↓</option>
            <option value="rating">Сортировка: По рейтингу ↓</option>
            <option value="price">Сортировка: По цене (₴) ↓</option>
            <option value="name">Сортировка: По алфавиту A–Z</option>
          </select>
          <div class="tl-size-grp">
            <button type="button" class="tl-btn ${cardSize === 'size-sm' ? 'active' : ''}" data-sz="size-sm">S</button>
            <button type="button" class="tl-btn ${cardSize === 'size-md' ? 'active' : ''}" data-sz="size-md">M</button>
            <button type="button" class="tl-btn ${cardSize === 'size-lg' ? 'active' : ''}" data-sz="size-lg">L</button>
          </div>
          <button type="button" id="tlBtnF" class="tl-btn ${showF ? 'active' : ''}">${showF ? '📦 F-тир: Виден' : '📦 F-тир: Скрыт'}</button>
          <button type="button" id="tlBtnDrag" class="tl-btn ${dragOn ? 'active' : ''}">${dragOn ? '✋ Перетаскивание: ВКЛ' : '🔒 Перетаскивание: ВЫКЛ'}</button>
          <button type="button" id="tlBtnRst" class="tl-btn">↺ Сбросить</button>
        </div>

        <div id="tlBoard" class="tl-board ${cardSize}"></div>
      `;

      populateGenreSelect(root, state);
      root.querySelector("#tlSortSel").value = sortBy;

      root.querySelector("#tlSearch").oninput = e => { searchQ = e.target.value; renderBoard(root, state); };
      root.querySelector("#tlGenreSel").onchange = e => { activeGenre = e.target.value; renderBoard(root, state); };
      root.querySelector("#tlSortSel").onchange = e => { sortBy = e.target.value; renderBoard(root, state); };

      root.querySelectorAll(".tl-size-grp .tl-btn").forEach(btn => {
        btn.onclick = () => {
          cardSize = btn.dataset.sz;
          const b = root.querySelector("#tlBoard");
          b.classList.remove("size-sm", "size-md", "size-lg");
          b.classList.add(cardSize);
          root.querySelectorAll(".tl-size-grp .tl-btn").forEach(x => x.classList.remove("active"));
          btn.classList.add("active");
        };
      });

      root.querySelector("#tlBtnF").onclick = e => {
        showF = !showF;
        e.target.classList.toggle("active", showF);
        e.target.textContent = showF ? "📦 F-тир: Виден" : "📦 F-тир: Скрыт";
        renderBoard(root, state);
      };

      root.querySelector("#tlBtnDrag").onclick = e => {
        dragOn = !dragOn;
        e.target.classList.toggle("active", dragOn);
        e.target.textContent = dragOn ? "✋ Перетаскивание: ВКЛ" : "🔒 Перетаскивание: ВЫКЛ";
        renderBoard(root, state);
      };

      root.querySelector("#tlBtnRst").onclick = () => {
        customOverrides = {};
        saveOverrides(state.steamId);
        searchQ = ""; activeGenre = ""; sortBy = "hours"; showF = true; fExpanded = false;
        root.querySelector("#tlSearch").value = "";
        root.querySelector("#tlGenreSel").value = "";
        root.querySelector("#tlSortSel").value = "hours";
        const bf = root.querySelector("#tlBtnF");
        bf.classList.add("active"); bf.textContent = "📦 F-тир: Виден";
        renderBoard(root, state);
      };

      renderBoard(root, state);
    },

    onDataUpdate(state) {
      currentState = state;
      if (currentRoot) {
        populateGenreSelect(currentRoot, state);
        renderBoard(currentRoot, state);
      }
    },

    onThemeChange() {},
    unmount() { currentRoot = null; }
  });
})();
