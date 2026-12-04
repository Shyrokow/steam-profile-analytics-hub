(function () {
  const STYLE_ID = "style-view-periodic";

  const CSS = `
  .pt-toolbar {
    display: flex; flex-wrap: wrap; align-items: center; gap: 9px; margin-bottom: 14px;
    background: rgba(15, 23, 42, 0.82); border: 1.4px solid var(--border);
    border-radius: 14px; padding: 10px 14px;
  }
  .pt-search { flex: 1 1 240px; position: relative; }
  .pt-search input {
    width: 100%; background: #090E1A; border: 1.4px solid #26344F; border-radius: 9px;
    padding: 8px 12px 8px 34px; color: var(--text-main); font-size: 13px; outline: none;
  }
  .pt-search input:focus { border-color: var(--accent); }
  .pt-search::before { content: "🔍"; position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: 13px; opacity: 0.7; }

  .pt-btn {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 12px; border-radius: 9px; font-size: 12.5px; font-weight: 700;
    cursor: pointer; transition: all 0.16s; user-select: none;
  }
  .pt-btn:hover { border-color: var(--accent); background: #1A2847; }
  .pt-btn.active { background: rgba(56, 189, 248, 0.18); border-color: var(--accent); color: var(--accent); }

  .pt-scroll { overflow-x: auto; padding: 4px 2px 14px; }
  .pt-grid {
    display: grid; grid-template-columns: repeat(18, minmax(74px, 1fr));
    grid-template-rows: repeat(7, 88px) 16px repeat(2, 88px);
    gap: 6px; min-width: 1420px;
  }
  .pt-center {
    grid-column: 3 / 13; grid-row: 1 / 4;
    display: grid; grid-template-columns: 202px 1fr; gap: 12px; padding: 4px 6px;
  }
  .pt-sample {
    position: relative; border-radius: 12px; overflow: hidden;
    border: 2px solid var(--accent); background: #101B33;
    display: flex; flex-direction: column; justify-content: space-between; padding: 10px 12px;
  }
  .pt-sample img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; opacity: 0.44; }
  .pt-sc-ov { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(7,11,20,0.72) 0%, rgba(7,11,20,0.34) 50%, rgba(7,11,20,0.90) 100%); }
  .pt-sample > *:not(img):not(.pt-sc-ov) { position: relative; z-index: 2; }
  .pt-sc-top { display: flex; justify-content: space-between; font-size: 12px; font-weight: 800; }
  .pt-sc-sym { text-align: center; font-size: 44px; font-weight: 900; line-height: 1; text-shadow: 0 3px 12px #000; }
  .pt-sc-bot { text-align: center; }
  .pt-sc-nm { font-size: 12px; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pt-sc-ht { font-size: 10px; color: var(--text-sub); margin-top: 2px; }

  .pt-legend {
    background: rgba(15, 23, 42, 0.86); border: 1.4px solid var(--border);
    border-radius: 12px; padding: 10px 12px; display: flex; flex-direction: column; overflow: hidden;
  }
  .pt-leg-head {
    font-size: 10.5px; font-weight: 800; text-transform: uppercase; color: var(--text-sub);
    margin-bottom: 8px; display: flex; justify-content: space-between;
  }
  .pt-pills { display: flex; flex-wrap: wrap; gap: 5px; overflow-y: auto; align-content: flex-start; }
  .pt-pill {
    display: inline-flex; align-items: center; gap: 6px; padding: 4px 8px;
    border-radius: 6px; font-size: 11px; font-weight: 600;
    background: rgba(15, 23, 42, 0.92); border: 1px solid #26344F; color: #E2E8F0; cursor: pointer;
  }
  .pt-pill:hover { border-color: var(--pill-clr); }
  .pt-pill.selected { background: color-mix(in srgb, var(--pill-clr) 24%, #0F172A); border-color: var(--pill-clr); color: #fff; }
  .pt-dot { width: 9px; height: 9px; border-radius: 3px; background: var(--pill-clr); flex-shrink: 0; }

  .pt-tile {
    position: relative; border-radius: 9px; overflow: hidden;
    background: color-mix(in srgb, var(--el-clr) 18%, #0C1324);
    border: 1.5px solid color-mix(in srgb, var(--el-clr) 80%, #000);
    cursor: pointer; display: flex; flex-direction: column; justify-content: space-between;
    padding: 5px 6px; transition: transform 0.16s, box-shadow 0.16s, opacity 0.18s;
  }
  .pt-tile.titan { border-width: 2px; box-shadow: 0 0 10px color-mix(in srgb, var(--el-clr) 34%, transparent); }
  .pt-tile:hover {
    transform: translateY(-4px) scale(1.07); z-index: 30; border-color: var(--el-clr);
    box-shadow: 0 10px 26px rgba(0,0,0,0.75), 0 0 16px color-mix(in srgb, var(--el-clr) 70%, transparent);
  }
  .pt-tile.dimmed { opacity: 0.14; filter: grayscale(85%); }
  .pt-tile .pt-cov { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 30%; opacity: 0.62; transition: opacity 0.22s, transform 0.22s; }
  .pt-tile:hover .pt-cov { opacity: 0.82; transform: scale(1.06); }
  .pt-minimal .pt-tile .pt-cov { opacity: 0 !important; }
  .pt-vig { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(6,10,19,0.72) 0%, rgba(6,10,19,0.20) 45%, rgba(6,10,19,0.88) 100%); pointer-events: none; }
  .pt-t-top, .pt-t-sym, .pt-t-nm { position: relative; z-index: 2; }
  .pt-t-top { display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 800; text-shadow: 0 1px 4px #000; }
  .pt-t-num { color: #F8FAFC; } .pt-t-hrs { color: var(--el-clr); }
  .pt-t-sym { text-align: center; font-size: 23px; font-weight: 900; line-height: 1.02; color: #fff; text-shadow: 0 2px 8px #000; }
  .pt-t-nm { text-align: center; font-size: 9px; font-weight: 700; color: #F1F5F9; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 4px #000; }

  .pt-marker {
    border-radius: 9px; border: 1px dashed #334155; background: rgba(15, 23, 42, 0.55);
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    color: var(--text-sub); font-size: 11px; font-weight: 700;
  }
  .pt-marker span { font-size: 9.5px; color: var(--text-dim); margin-top: 2px; }
  .pt-series-lbl { grid-column: 1 / 4; display: flex; align-items: center; justify-content: flex-end; padding-right: 12px; font-size: 11px; font-weight: 700; color: var(--text-sub); }

  .pt-iso-sec { margin-top: 20px; padding-top: 14px; border-top: 1px dashed var(--border); }
  .pt-iso-head { font-size: 11.5px; font-weight: 800; text-transform: uppercase; color: var(--text-sub); margin-bottom: 10px; }
  .pt-iso-grid { display: grid; grid-template-columns: repeat(18, minmax(74px, 1fr)); grid-auto-rows: 84px; gap: 6px; min-width: 1420px; }

  /* Orbital Atom Modal Showcase */
  .pt-atom-showcase { display: grid; grid-template-columns: 182px 1fr; gap: 14px; align-items: center; margin-bottom: 14px; }
  @media (max-width: 580px) { .pt-atom-showcase { grid-template-columns: 1fr; } }
  .pt-atom-box {
    background: radial-gradient(circle at center, rgba(56,189,248,0.14) 0%, #090F1E 75%);
    border: 1px solid var(--border); border-radius: 14px; padding: 10px 8px 8px;
    display: flex; flex-direction: column; align-items: center;
  }
  .pt-atom-cap { margin-top: 4px; text-align: center; font-size: 10px; color: var(--text-sub); }
  .pt-atom-cap b { color: var(--accent); }
  @keyframes ptNucleusSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .pt-nuc-spin { transform-origin: 100px 100px; animation: ptNucleusSpin 14s linear infinite; }
  .pt-desc-box {
    background: #111B30; border: 1px solid var(--border); border-left: 3px solid var(--accent);
    border-radius: 12px; padding: 12px 14px; height: 100%; display: flex; flex-direction: column; justify-content: space-between; gap: 10px;
  }
  .pt-shells-pill { font-size: 11px; color: #CBD5E1; background: #0A1020; border: 1px solid var(--border); border-radius: 8px; padding: 6px 10px; }
  .pt-shells-pill span { color: var(--accent); font-weight: 700; }

  /* CRT Overrides */
  body.theme-crt .pt-toolbar,
  body.theme-crt .pt-legend,
  body.theme-crt .pt-atom-box,
  body.theme-crt .pt-desc-box,
  body.theme-crt .pt-shells-pill {
    background: #131C16 !important; border-color: #6DF5A4 !important;
  }
  body.theme-crt .pt-search input,
  body.theme-crt .pt-btn,
  body.theme-crt .pt-pill {
    background: #101813 !important; border-color: #4DBB7A !important; color: #9EFFC4 !important;
    font-family: 'Consolas', monospace;
  }
  body.theme-crt .pt-btn.active,
  body.theme-crt .pt-pill.selected { background: rgba(109,245,164,0.22) !important; border-color: #9EFFC4 !important; color: #E8FFF1 !important; }
  body.theme-crt .pt-tile,
  body.theme-crt .pt-sample,
  body.theme-crt .pt-marker {
    background: #121B15 !important; border-color: #6DF5A4 !important;
    box-shadow: 0 0 8px rgba(109, 245, 164, 0.20);
  }
  body.theme-crt .pt-t-num,
  body.theme-crt .pt-t-hrs,
  body.theme-crt .pt-t-sym,
  body.theme-crt .pt-t-nm,
  body.theme-crt .pt-sc-sym,
  body.theme-crt .pt-sc-nm { color: #9EFFC4 !important; text-shadow: 0 0 7px rgba(109,245,164,0.6) !important; }
  body.theme-crt .pt-dot { background: #80FFB2 !important; }
  body.theme-crt .pt-atom-box svg { filter: grayscale(100%) sepia(100%) hue-rotate(84deg) saturate(340%); }
  `;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // Standard 18-column Periodic Table coordinates for Z = 1..118
  const PT_POS = { 1: [1, 1], 2: [1, 18], 55: [6, 1], 56: [6, 2], 87: [7, 1], 88: [7, 2] };
  [3, 4].forEach((z, i) => { PT_POS[z] = [2, 1 + i]; });
  for (let z = 5; z <= 10; z++) PT_POS[z] = [2, 13 + (z - 5)];
  [11, 12].forEach((z, i) => { PT_POS[z] = [3, 1 + i]; });
  for (let z = 13; z <= 18; z++) PT_POS[z] = [3, 13 + (z - 13)];
  for (let z = 19; z <= 36; z++) PT_POS[z] = [4, 1 + (z - 19)];
  for (let z = 37; z <= 54; z++) PT_POS[z] = [5, 1 + (z - 37)];
  for (let z = 72; z <= 86; z++) PT_POS[z] = [6, 4 + (z - 72)];
  for (let z = 104; z <= 118; z++) PT_POS[z] = [7, 4 + (z - 104)];
  for (let z = 57; z <= 71; z++) PT_POS[z] = [9, 4 + (z - 57)];
  for (let z = 89; z <= 103; z++) PT_POS[z] = [10, 4 + (z - 89)];

  function computeShells(z) {
    const caps = [2, 8, 18, 32, 32, 18, 8], out = [];
    let rem = Math.max(1, z);
    for (let i = 0; i < caps.length && rem > 0; i++) {
      const t = Math.min(rem, caps[i]);
      out.push(t); rem -= t;
    }
    if (rem > 0) out.push(rem);
    return out;
  }

  function buildAtomSVG(g) {
    const clr = g.color || "#38BDF8", z = g.rank, shells = computeShells(z);
    const orbitCount = Math.min(Math.max(shells.length, 2), 4);
    const angles = orbitCount === 2 ? [-32, 32] : (orbitCount === 3 ? [0, 60, 120] : [0, 45, 90, 135]);
    const uid = `pt_a_${g.appid}_${Date.now()}`;
    const nucN = Math.min(4 + Math.floor(Math.log2(z + 1) * 2.2), 14);
    let nuc = "";
    for (let i = 0; i < nucN; i++) {
      const ring = i === 0 ? 0 : (i < 7 ? 7.5 : 13.5), th = i === 0 ? 0 : (i * 2.39996);
      const nx = (100 + ring * Math.cos(th)).toFixed(1), ny = (100 + ring * Math.sin(th)).toFixed(1);
      const isP = (i % 2 === 0);
      nuc += `<circle cx="${nx}" cy="${ny}" r="5.1" fill="${isP ? clr : '#94A3B8'}" stroke="${isP ? '#FFFFFF' : '#334155'}" stroke-width="0.7" opacity="0.95"/>`;
    }
    let orb = "", ele = "";
    angles.forEach((deg, idx) => {
      const rx = 74 - idx * 3, ry = 27 + (idx % 2) * 5, pid = `${uid}_o_${idx}`;
      const d = `M ${100 - rx},100 A ${rx},${ry} 0 1,0 ${100 + rx},100 A ${rx},${ry} 0 1,0 ${100 - rx},100`;
      orb += `<g transform="rotate(${deg} 100 100)"><path id="${pid}" d="${d}" fill="none" stroke="${clr}" stroke-opacity="0.35" stroke-width="1.4" stroke-dasharray="${idx % 2 ? '3 2' : 'none'}"/></g>`;
      const cnt = Math.min(Math.max(1, Math.ceil((shells[idx] || 1) / 6)), 3);
      const dur = (3.4 + idx * 1.05).toFixed(2);
      for (let e = 0; e < cnt; e++) {
        const beg = (-e * (parseFloat(dur) / cnt)).toFixed(2);
        ele += `<g transform="rotate(${deg} 100 100)"><circle r="4.2" fill="#FFFFFF" stroke="${clr}" stroke-width="1.6" filter="url(#${uid}_g)"><animateMotion dur="${dur}s" repeatCount="indefinite" begin="${beg}s"><mpath href="#${pid}"/></animateMotion></circle></g>`;
      }
    });
    return `<svg viewBox="0 0 200 200" width="154" height="154" xmlns="http://www.w3.org/2000/svg">
      <defs><filter id="${uid}_g" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      ${orb}<g class="pt-nuc-spin" filter="url(#${uid}_g)">${nuc}</g>
      <circle cx="100" cy="100" r="14" fill="rgba(7,11,20,0.72)" stroke="${clr}" stroke-width="1"/>
      <text x="100" y="105" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="900">${g.symbol}</text>
      ${ele}
    </svg>`;
  }

  function openElementModal(g, state) {
    const { esc, headerUrl } = window.SteamHub.utils;
    const totalH = state.games.reduce((s, x) => s + x.hours, 0);
    const pct = totalH > 0 ? ((g.hours / totalH) * 100).toFixed(2) : "0.00";
    const clr = state.isCrt ? "#80FFB2" : (g.color || "#38BDF8");
    const shells = computeShells(g.rank), neutrons = Math.round(g.rank * 1.15);
    const tagsHtml = (g.tags || []).map(t => `<span class="m-tag">#${esc(t)}</span>`).join("");

    document.getElementById("modalCard").style.borderColor = clr;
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
            <div style="font-size:12px;font-weight:700;color:${clr};margin-top:3px">${esc(g.genre)} • Тир ${g.tier}</div>
          </div>
        </div>
      </div>
      <div class="m-body">
        <div class="pt-atom-showcase">
          <div class="pt-atom-box">
            ${buildAtomSVG(g)}
            <div class="pt-atom-cap"><b>p⁺ = ${g.rank}</b> • n⁰ ≈ ${neutrons} • <b>e⁻ = ${g.rank}</b></div>
          </div>
          <div class="pt-desc-box">
            <div>
              <div style="font-size:10px;font-weight:800;color:var(--accent);text-transform:uppercase;margin-bottom:5px">Описание из Steam</div>
              <div class="m-desc" style="margin-bottom:0">${g.desc ? esc(g.desc) : "Описание подгружается из Steam Store API или отсутствует."}</div>
            </div>
            <div class="pt-shells-pill">Оболочки: <span>${shells.join(" · ")}</span> | Масса: <span>${g.hours.toFixed(1)} ч</span></div>
          </div>
        </div>
        <div class="m-stats">
          <div class="m-st"><div class="m-st-l">Наиграно</div><div class="m-st-v">${esc(g.prettyTime)}</div></div>
          <div class="m-st"><div class="m-st-l">Доля времени</div><div class="m-st-v">${pct}%</div></div>
          <div class="m-st"><div class="m-st-l">Цена / Рейтинг</div><div class="m-st-v">${g.rating ? "★ " + g.rating + "%" : (g.price !== null ? (g.price === 0 ? "Free" : Math.round(g.price) + " ₴") : "Н/Д")}</div></div>
        </div>
        ${tagsHtml ? `<div class="m-tags">${tagsHtml}</div>` : ""}
        <div class="m-links">
          <a class="m-btn-st" href="https://store.steampowered.com/app/${g.appid}/" target="_blank" rel="noopener">Открыть в Steam ↗</a>
          <a class="m-btn-db" href="https://steamdb.info/app/${g.appid}/" target="_blank" rel="noopener">Открыть на SteamDB ↗</a>
        </div>
      </div>`;
    document.getElementById("modalBackdrop").classList.add("open");
  }

  let currentRoot = null, currentState = null;
  let activeGenre = null, onlyTitans = false, showIsotopes = true, minimalMode = false, searchQ = "";

  function fmtShortH(g) {
    return g.hours >= 100 ? `${Math.round(g.hours)}ч` : (g.hours >= 1 ? `${g.hours.toFixed(1)}ч` : `${g.mins}м`);
  }

  function renderTable(root, state) {
    const { esc, coverUrls, attachCoverFallback } = window.SteamHub.utils;
    const played = state.games.filter(g => g.mins > 0);
    const titansCnt = played.filter(g => g.hours >= 100).length;

    root.innerHTML = `
      <div class="pt-toolbar">
        <div class="pt-search"><input id="ptSearch" type="text" value="${esc(searchQ)}" placeholder="Поиск по названию, 2-буквенному символу (Bg, Do, Ck) или тегу..."></div>
        <button type="button" id="ptBtnCov" class="pt-btn ${!minimalMode ? 'active' : ''}">${minimalMode ? '⚗️ Химический режим' : '🖼️ Обложки: ВКЛ'}</button>
        <button type="button" id="ptBtnIso" class="pt-btn ${showIsotopes ? 'active' : ''}">${showIsotopes ? '⚛️ Все игры (' + played.length + ')' : '🧪 Только 118 элементов'}</button>
        <button type="button" id="ptBtnTit" class="pt-btn ${onlyTitans ? 'active' : ''}">🌟 Титаны 100+ ч (${titansCnt})</button>
        <button type="button" id="ptBtnRst" class="pt-btn">↺ Сбросить</button>
      </div>

      <div id="ptWrap" class="pt-scroll ${minimalMode ? 'pt-minimal' : ''}">
        <div id="ptGrid" class="pt-grid">
          <div class="pt-center">
            <div id="ptSample" class="pt-sample"></div>
            <div class="pt-legend">
              <div class="pt-leg-head"><span>Семейства элементов (Жанры)</span><span id="ptVisCnt" style="color:var(--accent)"></span></div>
              <div id="ptPills" class="pt-pills"></div>
            </div>
          </div>
          <div class="pt-marker" style="grid-row:6;grid-column:3">57–71<span>La–Lu</span></div>
          <div class="pt-marker" style="grid-row:7;grid-column:3">89–103<span>Ac–Lr</span></div>
          <div class="pt-series-lbl" style="grid-row:9">Лантаноиды (#57–#71) →</div>
          <div class="pt-series-lbl" style="grid-row:10">Актиноиды (#89–#103) →</div>
        </div>
        <div id="ptIsoSec" class="pt-iso-sec ${!showIsotopes ? 'hidden' : ''}">
          <div id="ptIsoHead" class="pt-iso-head"></div>
          <div id="ptIsoGrid" class="pt-iso-grid"></div>
        </div>
      </div>
    `;

    const grid = root.querySelector("#ptGrid");
    const isoGrid = root.querySelector("#ptIsoGrid");
    const sample = root.querySelector("#ptSample");

    function updateSample(g) {
      sample.style.borderColor = g.color;
      sample.innerHTML = `<img id="ptScImg" alt=""><div class="pt-sc-ov"></div><div class="pt-sc-top"><span>#${g.rank}</span><span style="color:${g.color}">${g.hours.toFixed(1)} ч</span></div><div class="pt-sc-sym">${esc(g.symbol)}</div><div class="pt-sc-bot"><div class="pt-sc-nm">${esc(g.shortName)}</div><div class="pt-sc-ht">${esc(g.genre)}</div></div>`;
      attachCoverFallback(sample.querySelector("#ptScImg"), coverUrls(g.appid));
    }

    let isoCnt = 0, isoHrs = 0;
    played.forEach(g => {
      const z = g.rank;
      const isIso = z > 118;
      const el = document.createElement("div");
      el.className = "pt-tile" + (g.hours >= 100 ? " titan" : "");
      el.style.setProperty("--el-clr", g.color);
      el.dataset.appid = g.appid;
      if (!isIso && PT_POS[z]) { el.style.gridRow = PT_POS[z][0]; el.style.gridColumn = PT_POS[z][1]; }

      const img = document.createElement("img");
      img.className = "pt-cov"; img.loading = "lazy"; img.alt = g.shortName;
      attachCoverFallback(img, coverUrls(g.appid));

      el.innerHTML = `<div class="pt-vig"></div><div class="pt-t-top"><span class="pt-t-num">${z}</span><span class="pt-t-hrs">${fmtShortH(g)}</span></div><div class="pt-t-sym">${esc(g.symbol)}</div><div class="pt-t-nm" title="${esc(g.name)}">${esc(g.shortName)}</div>`;
      el.prepend(img);
      el.onmouseenter = () => updateSample(g);
      el.onclick = () => openElementModal(g, state);

      if (isIso) { isoGrid.appendChild(el); isoCnt++; isoHrs += g.hours; }
      else grid.appendChild(el);
    });

    if (isoCnt === 0) root.querySelector("#ptIsoSec").classList.add("hidden");
    else root.querySelector("#ptIsoHead").textContent = `Короткоживущие изотопы (#119–#${118 + isoCnt} • ${isoCnt} игр • ${isoHrs.toFixed(1)} ч)`;
    if (played.length) updateSample(played[0]);

    // Genre Pills
    const pillsWrap = root.querySelector("#ptPills");
    const playedGenres = (state.genres || []).filter(gr => gr.played > 0);
    playedGenres.forEach(gr => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "pt-pill" + (activeGenre === gr.name ? " selected" : "");
      b.style.setProperty("--pill-clr", gr.color); b.dataset.genre = gr.name;
      b.innerHTML = `<span class="pt-dot"></span><span>${esc(gr.name)}</span><span style="opacity:0.65;font-size:10px">(${gr.played})</span>`;
      b.onclick = () => { activeGenre = (activeGenre === gr.name) ? null : gr.name; applyFilters(); };
      pillsWrap.appendChild(b);
    });

    const gameByAppid = new Map(played.map(g => [g.appid, g]));
    function applyFilters() {
      const q = searchQ.trim().toLowerCase();
      let matched = 0;
      root.querySelectorAll(".pt-pill").forEach(p => p.classList.toggle("selected", p.dataset.genre === activeGenre));
      root.querySelectorAll(".pt-tile").forEach(tile => {
        const g = gameByAppid.get(Number(tile.dataset.appid));
        if (!g) return;
        const vis = (!activeGenre || g.genre === activeGenre)
          && (!onlyTitans || g.hours >= 100)
          && (!q || g.name.toLowerCase().includes(q) || g.symbol.toLowerCase() === q || g.genre.toLowerCase().includes(q) || (g.tags || []).some(t => t.toLowerCase().includes(q)));
        tile.classList.toggle("dimmed", !vis);
        if (vis && (showIsotopes || g.rank <= 118)) matched++;
      });
      root.querySelector("#ptVisCnt").textContent = `Выбрано: ${matched}`;
    }

    root.querySelector("#ptSearch").oninput = e => { searchQ = e.target.value; applyFilters(); };
    root.querySelector("#ptBtnCov").onclick = e => {
      minimalMode = !minimalMode;
      root.querySelector("#ptWrap").classList.toggle("pt-minimal", minimalMode);
      e.target.classList.toggle("active", !minimalMode);
      e.target.textContent = minimalMode ? "⚗️ Химический режим" : "🖼️ Обложки: ВКЛ";
    };
    root.querySelector("#ptBtnIso").onclick = e => {
      showIsotopes = !showIsotopes;
      root.querySelector("#ptIsoSec").classList.toggle("hidden", !showIsotopes || isoCnt === 0);
      e.target.classList.toggle("active", showIsotopes);
      e.target.textContent = showIsotopes ? `⚛️ Все игры (${played.length})` : "🧪 Только 118 элементов";
      applyFilters();
    };
    root.querySelector("#ptBtnTit").onclick = e => {
      onlyTitans = !onlyTitans;
      e.target.classList.toggle("active", onlyTitans);
      applyFilters();
    };
    root.querySelector("#ptBtnRst").onclick = () => {
      activeGenre = null; onlyTitans = false; searchQ = "";
      root.querySelector("#ptSearch").value = "";
      root.querySelector("#ptBtnTit").classList.remove("active");
      applyFilters();
    };

    applyFilters();
  }

  window.SteamHub.registerView("periodic", {
    mount(root, state) {
      ensureStyles();
      currentRoot = root;
      currentState = state;
      renderTable(root, state);
    },
    onDataUpdate(state) {
      currentState = state;
      if (currentRoot) renderTable(currentRoot, state);
    },
    onThemeChange() {},
    unmount() { currentRoot = null; }
  });
})();
