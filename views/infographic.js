(function () {
  const STYLE_ID = "style-view-infographic";

  const CSS = `
  .inf-subbar {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px;
    margin-bottom: 12px;
  }
  .inf-grp { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .inf-btn {
    display: inline-flex; align-items: center; gap: 6px;
    background: #131F38; border: 1.4px solid #2A3D61; color: #CBD5E1;
    padding: 6px 12px; border-radius: 99px; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: all 0.16s ease; user-select: none;
  }
  .inf-btn:hover { border-color: var(--accent); color: #fff; }
  .inf-btn.active {
    background: rgba(56, 189, 248, 0.18); border-color: var(--accent); color: #fff;
    box-shadow: 0 0 12px var(--glow);
  }
  .inf-select {
    background: #131F38; border: 1.4px solid #2A3D61; color: #CBD5E1;
    padding: 6px 11px; border-radius: 99px; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: all 0.16s ease; outline: none;
  }
  .inf-select:hover, .inf-select:focus { border-color: var(--accent); color: #fff; }
  .inf-filter-pill {
    display: none; align-items: center; gap: 6px; font-size: 12px; font-weight: 700; color: var(--accent);
  }
  .inf-filter-pill.visible { display: inline-flex; }

  .inf-dossier {
    background: rgba(15, 23, 42, 0.86); border: 1.8px solid var(--border);
    border-radius: 20px; padding: 14px; box-shadow: 0 20px 54px rgba(0, 0, 0, 0.48);
    margin-bottom: 22px;
  }
  .inf-card {
    background: var(--bg-card); border: 1.5px solid var(--border);
    border-radius: 14px; position: relative; overflow: hidden;
    transition: border-color 0.18s, box-shadow 0.18s, transform 0.18s;
  }

  .inf-head-row { display: grid; grid-template-columns: 1fr 1.12fr; gap: 10px; margin-bottom: 10px; }
  @media (max-width: 700px) { .inf-head-row { grid-template-columns: 1fr; } }
  .inf-head-pill {
    padding: 12px 18px; font-size: clamp(15px, 1.9vw, 21px); font-weight: 900;
    letter-spacing: 0.9px; display: flex; align-items: center; justify-content: space-between;
  }
  .inf-head-sub { font-size: 10.5px; font-weight: 700; color: var(--text-sub); }

  .inf-vis-row { display: grid; grid-template-columns: 1.62fr 1fr; gap: 10px; margin-bottom: 10px; }
  @media (max-width: 960px) { .inf-vis-row { grid-template-columns: 1fr; } }

  .inf-spec-card { padding: 12px 14px 10px; min-height: 290px; display: flex; flex-direction: column; }
  .inf-micro {
    display: flex; justify-content: space-between; align-items: center; gap: 8px;
    font-size: 10.5px; font-weight: 800; letter-spacing: 0.9px; text-transform: uppercase;
    color: var(--accent); margin-bottom: 6px; position: relative; z-index: 3;
  }
  .inf-spec-stage { position: relative; flex: 1; min-height: 236px; width: 100%; }
  .inf-spec-stage canvas { width: 100%; height: 100%; display: block; cursor: crosshair; }

  .inf-top5 {
    position: absolute; top: 4px; right: 6px; z-index: 4;
    display: flex; flex-direction: column; gap: 3px;
    background: rgba(7, 11, 20, 0.56); border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 10px; padding: 6px 9px; backdrop-filter: blur(4px); max-width: 245px;
  }
  .inf-t5-row {
    display: flex; justify-content: space-between; align-items: center; gap: 10px;
    font-size: 10.5px; font-weight: 700; color: var(--text-main);
    cursor: pointer; padding: 2px 5px; border-radius: 5px;
  }
  .inf-t5-row:hover, .inf-t5-row.hi { background: rgba(56, 189, 248, 0.22); }
  .inf-t5-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 155px; }
  .inf-t5-hrs { color: var(--accent); flex-shrink: 0; }

  .inf-tip {
    position: absolute; pointer-events: none; z-index: 15;
    background: rgba(9, 14, 27, 0.95); border: 1.5px solid var(--accent);
    border-radius: 11px; padding: 8px 10px; width: 224px;
    box-shadow: 0 12px 30px rgba(0, 0, 0, 0.65);
    display: none; gap: 9px; align-items: center;
  }
  .inf-tip.show { display: flex; }
  .inf-tip img { width: 54px; height: 34px; border-radius: 6px; object-fit: cover; flex-shrink: 0; background: #0B1222; }
  .inf-tip-t { font-size: 11.5px; font-weight: 800; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .inf-tip-m { font-size: 10.5px; color: var(--text-sub); margin-top: 2px; }

  .inf-globe-card { padding: 12px 14px 10px; min-height: 290px; display: flex; flex-direction: column; justify-content: space-between; }
  .inf-globe-grid { display: grid; grid-template-columns: minmax(112px, 0.9fr) 1.35fr; gap: 8px; align-items: center; flex: 1; }
  .inf-areal-title { font-size: 12.5px; font-weight: 900; line-height: 1.25; color: var(--text-main); margin-bottom: 6px; }
  .inf-areal-item {
    font-size: 10.5px; font-weight: 700; color: var(--text-sub);
    padding: 3px 6px; border-radius: 6px; cursor: pointer;
    display: flex; align-items: center; gap: 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
  }
  .inf-areal-item:hover, .inf-areal-item.active { background: rgba(56, 189, 248, 0.18); color: #fff; }
  .inf-areal-dot { width: 7px; height: 7px; border-radius: 50%; flex-shrink: 0; }
  .inf-globe-stage { position: relative; width: 100%; height: 212px; }
  .inf-globe-stage canvas { width: 100%; height: 100%; display: block; cursor: grab; }
  .inf-globe-stage canvas:active { cursor: grabbing; }
  .inf-globe-hint { position: absolute; bottom: 0; right: 4px; font-size: 9.5px; color: var(--text-dim); pointer-events: none; }
  .inf-ruler { margin-top: 6px; }
  .inf-ruler-lbl { display: flex; justify-content: space-between; font-size: 10px; font-weight: 800; color: var(--accent); margin-bottom: 3px; }
  .inf-ruler-ticks {
    height: 10px; border-bottom: 1.4px solid var(--accent);
    background: repeating-linear-gradient(90deg, var(--accent) 0 1.4px, transparent 1.4px 12px); opacity: 0.8;
  }

  .inf-mid-row { display: grid; grid-template-columns: 268px 1fr; gap: 10px; margin-bottom: 10px; }
  @media (max-width: 860px) { .inf-mid-row { grid-template-columns: 1fr; } }
  .inf-left-col { display: flex; flex-direction: column; gap: 10px; }
  .inf-av-card { padding: 14px; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 202px; }
  .inf-reticle {
    width: 158px; height: 158px; border-radius: 16px; border: 1.6px solid var(--accent); padding: 7px;
    display: flex; align-items: center; justify-content: center; background: rgba(7, 11, 20, 0.55); box-shadow: 0 0 20px var(--glow);
  }
  .inf-reticle-in {
    width: 100%; height: 100%; border-radius: 11px; overflow: hidden;
    display: flex; align-items: center; justify-content: center; background: #0A1020; color: var(--accent);
  }
  .inf-reticle-in img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .inf-lvl { margin-top: 8px; font-size: 11px; font-weight: 800; color: var(--accent); letter-spacing: 1px; }

  .inf-tm-card { padding: 12px 14px; flex: 1; display: flex; flex-direction: column; }
  .inf-tm-list { display: flex; flex-direction: column; gap: 7px; margin-top: 8px; flex: 1; justify-content: space-between; }
  .inf-tm-row {
    display: grid; grid-template-columns: 24px 1fr 34px; align-items: center; gap: 8px;
    padding: 4px 6px; border-radius: 8px; cursor: pointer; transition: background 0.15s, transform 0.15s;
  }
  .inf-tm-row:hover { background: rgba(56, 189, 248, 0.14); transform: translateX(3px); }
  .inf-tm-let { font-size: 15px; font-weight: 900; text-align: center; }
  .inf-tm-cv { height: 22px; width: 100%; }
  .inf-tm-cv canvas { width: 100%; height: 100%; display: block; }
  .inf-tm-cnt { font-size: 11.5px; font-weight: 800; text-align: right; color: var(--text-sub); }

  .inf-dos-rows { display: flex; flex-direction: column; gap: 7px; }
  .inf-dos-pill {
    display: flex; justify-content: space-between; align-items: center; gap: 12px;
    padding: 12px 18px; min-height: 48px; font-size: 13.5px; font-weight: 800;
  }
  .inf-dos-pill.clk { cursor: pointer; }
  .inf-dos-pill.clk:hover { border-color: var(--accent); transform: translateX(3px); box-shadow: 0 0 14px var(--glow); }
  .inf-dr-l { color: var(--text-sub); }
  .inf-dr-v { color: var(--text-main); text-align: right; }
  .inf-stars { letter-spacing: 3px; font-size: 16px; color: #FACC15; }

  .inf-glyphs { display: grid; grid-template-columns: repeat(7, 1fr); gap: 10px; padding: 12px; margin-bottom: 10px; }
  @media (max-width: 760px) { .inf-glyphs { grid-template-columns: repeat(4, 1fr); } }
  .inf-glyph {
    background: rgba(9, 15, 29, 0.72); border: 1.4px solid var(--border);
    border-radius: 12px; padding: 10px 6px; text-align: center; cursor: pointer; transition: all 0.16s;
  }
  .inf-glyph:hover { transform: translateY(-3px) scale(1.04); border-color: var(--g-clr, var(--accent)); box-shadow: 0 8px 20px rgba(0,0,0,0.45); }
  .inf-g-sym { font-size: 25px; font-weight: 900; color: var(--text-main); line-height: 1.05; }
  .inf-g-hrs { font-size: 10.5px; font-weight: 800; color: var(--g-clr, var(--accent)); margin-top: 3px; }
  .inf-g-nm { font-size: 9px; color: var(--text-sub); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; margin-top: 2px; }

  .inf-foot-row { display: grid; grid-template-columns: 1fr 1.32fr; gap: 10px; }
  @media (max-width: 700px) { .inf-foot-row { grid-template-columns: 1fr; } }
  .inf-dots-card { padding: 14px 18px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
  .inf-dots { display: grid; grid-template-columns: repeat(10, 12px); gap: 8px 14px; }
  .inf-dot { width: 12px; height: 12px; border-radius: 50%; border: 1.5px solid var(--accent); opacity: 0.42; }
  .inf-dot.on { background: var(--accent); opacity: 0.95; box-shadow: 0 0 8px var(--glow); }
  .inf-bc-card { padding: 14px 18px; display: flex; flex-direction: column; justify-content: center; }
  .inf-bc-bars { display: flex; align-items: stretch; justify-content: space-between; height: 56px; gap: 3px; }
  .inf-bc-bar { background: var(--accent); border-radius: 1px; opacity: 0.88; }

  /* ==================== SECTION 2: DASHBOARD ==================== */
  .inf-dash {
    background: rgba(11, 17, 32, 0.84); border: 1.5px solid var(--border);
    border-radius: 20px; padding: 18px 20px 20px; box-shadow: 0 20px 54px rgba(0, 0, 0, 0.48);
  }
  .inf-kpi-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 11px; margin-bottom: 16px; }
  @media (max-width: 1100px) { .inf-kpi-grid { grid-template-columns: repeat(3, 1fr); } }
  @media (max-width: 640px)  { .inf-kpi-grid { grid-template-columns: 1fr; } }
  .inf-kpi {
    background: var(--bg-card); border: 1px solid var(--border);
    border-left: 4px solid var(--k-clr, #38BDF8); border-radius: 12px; padding: 12px 14px;
  }
  .inf-kl { font-size: 10px; font-weight: 800; color: var(--k-clr, #38BDF8); text-transform: uppercase; }
  .inf-kv { font-size: 21px; font-weight: 900; color: var(--text-main); margin: 4px 0 3px; }
  .inf-ks { font-size: 11px; color: var(--text-sub); }

  .inf-charts { display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }
  @media (max-width: 980px) { .inf-charts { grid-template-columns: 1fr; } }
  .inf-panel {
    background: var(--bg-card); border: 1px solid var(--border);
    border-radius: 15px; padding: 16px 18px; position: relative;
  }
  .inf-panel::before {
    content: ""; position: absolute; top: 0; left: 18px; width: 56px; height: 3.5px;
    border-radius: 0 0 4px 4px; background: var(--p-clr, #38BDF8);
  }
  .inf-pt { font-size: 14px; font-weight: 800; color: var(--text-main); }
  .inf-ps { font-size: 11.5px; color: var(--text-sub); margin: 2px 0 13px; }

  .inf-hbars { display: flex; flex-direction: column; gap: 7px; }
  .inf-hbar {
    display: grid; grid-template-columns: 165px 1fr 102px; align-items: center; gap: 9px;
    padding: 3px 5px; border-radius: 7px; cursor: pointer; transition: background 0.14s;
  }
  @media (max-width: 560px) { .inf-hbar { grid-template-columns: 115px 1fr 76px; } }
  .inf-hbar:hover { background: rgba(56, 189, 248, 0.12); }
  .inf-hbar.active-f { background: rgba(56, 189, 248, 0.22); outline: 1px solid var(--accent); }
  .inf-hlbl { font-size: 11.5px; font-weight: 700; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: right; }
  .inf-hlbl.r1 { color: #FACC15; } .inf-hlbl.r2 { color: #E2E8F0; } .inf-hlbl.r3 { color: #FB923C; }
  .inf-htrk { height: 15px; border-radius: 5px; background: var(--track); overflow: hidden; display: flex; }
  .inf-hfill { height: 100%; border-radius: 5px; width: 0%; transition: width 0.75s cubic-bezier(0.22, 1, 0.36, 1); }
  .inf-hfill.sp { border-radius: 5px 0 0 5px; }
  .inf-hfill.sb { border-radius: 0 5px 5px 0; background: #2A3856; }
  .inf-hval { font-size: 11.5px; font-weight: 800; color: var(--text-main); white-space: nowrap; }

  .inf-pareto { display: grid; grid-template-columns: 202px 1fr; gap: 16px; align-items: center; }
  @media (max-width: 560px) { .inf-pareto { grid-template-columns: 1fr; justify-items: center; } }
  .inf-donut { position: relative; width: 192px; height: 192px; }
  .inf-donut svg { width: 100%; height: 100%; transform: rotate(-90deg); overflow: visible; }
  .inf-dseg { fill: none; stroke-width: 28; cursor: pointer; transition: stroke-width 0.18s, stroke-dashoffset 0.8s ease; }
  .inf-dseg:hover, .inf-dseg.active { stroke-width: 34; filter: drop-shadow(0 0 8px currentColor); }
  .inf-dctr { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; pointer-events: none; padding: 24px; }
  .inf-dbig { font-size: 25px; font-weight: 900; color: var(--accent); line-height: 1.05; }
  .inf-dsub { font-size: 10.5px; color: var(--text-sub); margin-top: 4px; line-height: 1.25; }
  .inf-pleg { display: flex; flex-direction: column; gap: 7px; width: 100%; }
  .inf-prow { display: flex; align-items: center; gap: 9px; padding: 6px 8px; border-radius: 8px; border-bottom: 1px solid rgba(255,255,255,0.05); cursor: pointer; }
  .inf-prow:hover, .inf-prow.active { background: rgba(56, 189, 248, 0.14); }
  .inf-pswatch { width: 11px; height: 24px; border-radius: 4px; flex-shrink: 0; }

  /* CRT Overrides for Infographic View */
  body.theme-crt .inf-dossier,
  body.theme-crt .inf-dash {
    background: rgba(16, 23, 18, 0.94); border-color: #6DF5A4;
    box-shadow: 0 0 22px rgba(109, 245, 164, 0.22), inset 0 0 16px rgba(109, 245, 164, 0.06);
  }
  body.theme-crt .inf-card,
  body.theme-crt .inf-panel,
  body.theme-crt .inf-kpi,
  body.theme-crt .inf-glyph {
    background: #131C16 !important; border-color: #6DF5A4 !important;
    box-shadow: 0 0 10px rgba(109, 245, 164, 0.18);
  }
  body.theme-crt .inf-btn,
  body.theme-crt .inf-select { background: #101813; border-color: #4DBB7A; color: #9EFFC4; font-family: 'Consolas', monospace; }
  body.theme-crt .inf-btn.active { background: rgba(109,245,164,0.22); border-color: #9EFFC4; color: #E8FFF1; }
  body.theme-crt .inf-panel::before { background: #80FFB2 !important; }
  body.theme-crt .inf-hfill { background: #6DF5A4 !important; }
  body.theme-crt .inf-hfill.sb { background: #1D3526 !important; }
  body.theme-crt .inf-pswatch { background: #6DF5A4 !important; }
  body.theme-crt .inf-stars { color: #9EFFC4 !important; }
  body.theme-crt .inf-kl, body.theme-crt .inf-g-hrs, body.theme-crt .inf-hlbl, body.theme-crt .inf-hval { color: #9EFFC4 !important; }
  `;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function getReg() {
    if (window.SteamHub.getRegion) return window.SteamHub.getRegion();
    return { id: "ua", cc: "ua", currency: "UAH", symbol: "₴", prefix: false, label: "🇺🇦 Украина (₴)" };
  }

  function fmtMoney(v, forceInt = true) {
    if (window.SteamHub.utils && typeof window.SteamHub.utils.fmtMoney === "function") {
      return window.SteamHub.utils.fmtMoney(v, forceInt);
    }
    const { fmtNum } = window.SteamHub.utils;
    return `${fmtNum(v, forceInt ? 0 : 2)} ₴`;
  }

  let rafId = null;
  let animRunning = true;
  let activeGenreFilter = null;
  let hoveredSpecIdx = -1;
  let hoveredGenreName = null;
  let currentViewMode = "both";
  let currentRoot = null;
  let currentState = null;

  let globeYaw = 0.4, globePitch = 0.28, globeVelYaw = 0.42, globeDrag = false, globeLX = 0, globeLY = 0;
  let specReveal = 0, scanPos = 0;
  let specParticles = [], globeStars = [], tierCanvases = [], top24 = [], normHeights = [];

  function computeMetrics(state) {
    const games = state.games || [];
    const played = games.filter(g => g.mins > 0);
    const unplayed = games.filter(g => g.mins === 0);
    const totalHours = games.reduce((s, g) => s + g.hours, 0);
    const totalDays = totalHours / 24;
    const totalPrice = games.reduce((s, g) => s + (g.price || 0), 0);
    const backlogPrice = unplayed.reduce((s, g) => s + (g.price || 0), 0);
    const rated = games.filter(g => g.rating != null);
    const avgRating = rated.length ? rated.reduce((s, g) => s + g.rating, 0) / rated.length : 85.0;

    const catDefs = [
      { name: "В топе (100+ ч)",    color: "#38BDF8", match: g => g.hours >= 100 },
      { name: "Активно (20–100 ч)", color: "#A855F7", match: g => g.hours >= 20 && g.hours < 100 },
      { name: "Играл (5–20 ч)",     color: "#FACC15", match: g => g.hours >= 5 && g.hours < 20 },
      { name: "Попробовал (< 5 ч)", color: "#34D399", match: g => g.mins > 0 && g.hours < 5 },
      { name: "Не запускалась",     color: "#475569", match: g => g.mins === 0 },
    ];
    const categories = catDefs.map(cd => {
      const sub = games.filter(cd.match);
      const h = sub.reduce((s, g) => s + g.hours, 0);
      return {
        name: cd.name, color: cd.color, games: sub.length,
        gamesPct: games.length ? (sub.length / games.length * 100) : 0,
        hours: h, hoursPct: totalHours > 0 ? (h / totalHours * 100) : 0,
      };
    });

    const tierDefs = [
      { id: "S", range: "100+ ч",   color: "#FF5E78" },
      { id: "A", range: "40–100 ч", color: "#FB923C" },
      { id: "B", range: "15–40 ч",  color: "#FACC15" },
      { id: "C", range: "5–15 ч",   color: "#34D399" },
      { id: "D", range: "1–5 ч",    color: "#38BDF8" },
      { id: "E", range: "< 1 ч",    color: "#A855F7" },
      { id: "F", range: "0 ч",      color: "#94A3B8" },
    ];
    const tiers = tierDefs.map(td => ({ ...td, count: games.filter(g => g.tier === td.id).length }));

    const genres = state.genres || [];
    const topG = genres[0] || { name: "Экшен и приключения", hours: 0, pct: 0, played: 0, total: 1 };
    return {
      totalGames: games.length, playedCount: played.length, unplayedCount: unplayed.length,
      totalHours, totalDays, totalPrice, backlogPrice, avgRating,
      titansCount: categories[0].games, titansPct: categories[0].hoursPct,
      topGenre: topG, categories, tiers, played
    };
  }

  function initParticles(playedList) {
    top24 = playedList.slice(0, 24);
    const maxH = Math.max(...top24.map(g => g.hours), 1);
    normHeights = top24.map(g => Math.pow(g.hours / maxH, 0.52));
    specParticles = [];
    for (let i = 0; i < 1200; i++) {
      const u = Math.random();
      const idxF = u * Math.max(normHeights.length - 1, 1);
      const i0 = Math.floor(idxF), i1 = Math.min(normHeights.length - 1, i0 + 1);
      const f = idxF - i0;
      const ridge = (normHeights[i0] || 0.2) * (1 - f) + (normHeights[i1] || 0.2) * f;
      specParticles.push({
        u, vRel: Math.pow(Math.random(), 0.48), ridge,
        r: 0.75 + Math.random() * 1.5, ph: Math.random() * Math.PI * 2,
        sp: 1.2 + Math.random() * 2.4, drift: 0.015 + Math.random() * 0.03, gIdx: Math.round(idxF)
      });
    }
  }

  function rebuildGlobeStars(genres) {
    globeStars = (genres || []).slice(0, 7).map((gr, idx) => ({
      lat: [-0.45, 0.38, -0.12, 0.58, -0.52, 0.16, -0.28][idx % 7],
      lon: idx * (Math.PI * 2 / 7) + 0.35,
      size: 7.5 - idx * 0.45, genre: gr.name, color: gr.color, phase: idx * 1.1
    }));
  }

  function project3D(lat, lon, R, cx, cy) {
    const cosL = Math.cos(lat), sinL = Math.sin(lat);
    const x0 = cosL * Math.sin(lon + globeYaw), y0 = sinL, z0 = cosL * Math.cos(lon + globeYaw);
    const cosP = Math.cos(globePitch), sinP = Math.sin(globePitch);
    return { x: cx + x0 * R, y: cy - (y0 * cosP - z0 * sinP) * R, z: y0 * sinP + z0 * cosP };
  }

  function drawStar(ctx, x, y, r, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.shadowColor = color; ctx.shadowBlur = r * 1.6;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, rad = i % 2 === 0 ? r : r * 0.25;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.restore();
  }

  function drawGlobe(cv, nowSec, dt, isCrt) {
    if (!cv) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width < 20 || rect.height < 20) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(rect.width * dpr), H = Math.round(rect.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, W, H);

    if (animRunning && !globeDrag) {
      globeVelYaw += (0.42 - globeVelYaw) * Math.min(1, dt * 2.5);
      globeYaw += globeVelYaw * dt;
    }

    const cx = W * 0.5, cy = H * 0.5, R = Math.min(W, H) * 0.42;
    const lineMain = isCrt ? "#80FFB2" : "#38BDF8";
    const lineSec  = isCrt ? "#56DC8D" : "#A855F7";

    const halo = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.24);
    halo.addColorStop(0, isCrt ? "rgba(109,245,164,0.22)" : "rgba(56,189,248,0.20)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.24, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = isCrt ? "#132219" : "#0D182F";
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();

    [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05].forEach(lat => {
      for (let s = 0; s < 44; s++) {
        const p1 = project3D(lat, (s / 44) * Math.PI * 2, R, cx, cy);
        const p2 = project3D(lat, ((s + 1) / 44) * Math.PI * 2, R, cx, cy);
        const z = (p1.z + p2.z) * 0.5;
        ctx.strokeStyle = lat === 0 ? lineMain : lineSec;
        ctx.lineWidth = (z >= 0 ? (lat === 0 ? 1.5 : 1.0) : 0.6) * dpr;
        ctx.globalAlpha = z >= 0 ? (0.45 + 0.48 * z) : 0.15;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
    });

    for (let m = 0; m < 10; m++) {
      const lon = (m / 10) * Math.PI * 2;
      for (let s = 0; s < 32; s++) {
        const p1 = project3D(-Math.PI / 2 + (s / 32) * Math.PI, lon, R, cx, cy);
        const p2 = project3D(-Math.PI / 2 + ((s + 1) / 32) * Math.PI, lon, R, cx, cy);
        const z = (p1.z + p2.z) * 0.5;
        ctx.strokeStyle = lineMain;
        ctx.lineWidth = (z >= 0 ? 1.0 : 0.6) * dpr;
        ctx.globalAlpha = z >= 0 ? (0.40 + 0.48 * z) : 0.14;
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
      }
    }

    ctx.globalAlpha = 0.95; ctx.strokeStyle = lineMain; ctx.lineWidth = 1.7 * dpr;
    ctx.shadowColor = lineMain; ctx.shadowBlur = 10 * dpr;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;

    globeStars.forEach(st => {
      const p = project3D(st.lat, st.lon, R * 0.96, cx, cy);
      if (p.z < -0.15) return;
      const focus = (hoveredGenreName === st.genre || activeGenreFilter === st.genre);
      const tw = 0.72 + 0.28 * Math.sin(nowSec * 3.2 + st.phase);
      const vis = Math.max(0, Math.min(1, (p.z + 0.15) / 0.85));
      const clr = isCrt ? "#E8FFF1" : (focus ? "#FFFFFF" : st.color);
      drawStar(ctx, p.x, p.y, (st.size + (focus ? 4 : 0)) * dpr * tw * (0.65 + 0.35 * vis), clr, vis * (focus ? 1 : 0.92));
    });
    ctx.globalAlpha = 1;
  }

  function drawSpectrum(cv, nowSec, dt, isCrt) {
    if (!cv || !top24.length) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width < 30 || rect.height < 30) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(rect.width * dpr), H = Math.round(rect.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, W, H);

    if (animRunning) {
      specReveal = Math.min(1, specReveal + dt * 1.2);
      scanPos = (scanPos + dt * 0.22) % 1.25;
    }

    const padL = 14 * dpr, padR = 14 * dpr, padT = 16 * dpr, padB = 14 * dpr;
    const plotW = W - padL - padR, plotH = H - padT - padB, baseY = H - padB;
    const n = Math.max(top24.length - 1, 1);

    const ridgePts = top24.map((g, i) => {
      const u = i / n;
      const breath = 1 + 0.014 * Math.sin(nowSec * 2.1 - i * 0.35);
      return { x: padL + u * plotW, y: baseY - normHeights[i] * specReveal * breath * plotH * 0.92, g };
    });

    ctx.strokeStyle = isCrt ? "rgba(109,245,164,0.12)" : "rgba(56,189,248,0.11)";
    ctx.lineWidth = 1 * dpr;
    for (let g = 1; g <= 3; g++) {
      const gy = padT + (plotH * g / 4);
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(W - padR, gy); ctx.stroke();
    }

    const grad = ctx.createLinearGradient(0, padT, 0, baseY);
    grad.addColorStop(0, isCrt ? "rgba(109,245,164,0.16)" : "rgba(56,189,248,0.26)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.moveTo(ridgePts[0].x, baseY);
    ridgePts.forEach(p => ctx.lineTo(p.x, p.y));
    ctx.lineTo(ridgePts[ridgePts.length - 1].x, baseY); ctx.closePath(); ctx.fill();

    for (let i = 0; i < specParticles.length; i++) {
      const p = specParticles[i];
      const g = top24[Math.min(p.gIdx, top24.length - 1)];
      const dim = activeGenreFilter && g.genre !== activeGenreFilter;
      const curV = (p.vRel + (animRunning ? (nowSec * p.drift) % 0.12 : 0)) % 1;
      const x = padL + p.u * plotW;
      const y = baseY - curV * p.ridge * specReveal * plotH * 0.92;
      const shim = 0.55 + 0.45 * Math.sin(nowSec * p.sp + p.ph);
      const dScan = Math.abs(p.u - scanPos);
      const boost = dScan < 0.06 ? (1 - dScan / 0.06) * 0.55 : 0;
      ctx.fillStyle = isCrt ? "#9EFFC4" : (g.color || "#38BDF8");
      ctx.globalAlpha = dim ? 0.10 : (0.24 + 0.58 * curV * shim + boost);
      ctx.beginPath(); ctx.arc(x, y, (p.r + boost * 0.8) * dpr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (scanPos <= 1.02) {
      const sx = padL + scanPos * plotW;
      const beam = ctx.createLinearGradient(sx - 26 * dpr, 0, sx + 4 * dpr, 0);
      beam.addColorStop(0, "rgba(0,0,0,0)");
      beam.addColorStop(1, isCrt ? "rgba(158,255,196,0.28)" : "rgba(56,189,248,0.26)");
      ctx.fillStyle = beam; ctx.fillRect(sx - 26 * dpr, padT, 30 * dpr, plotH);
    }

    ctx.save();
    ctx.strokeStyle = isCrt ? "#9EFFC4" : "#38BDF8"; ctx.lineWidth = 1.8 * dpr;
    ctx.shadowColor = isCrt ? "#6DF5A4" : "#38BDF8"; ctx.shadowBlur = 9 * dpr;
    ctx.beginPath(); ridgePts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.stroke(); ctx.restore();

    ridgePts.forEach((p, idx) => {
      const isH = (idx === hoveredSpecIdx);
      const isM = (!activeGenreFilter || p.g.genre === activeGenreFilter);
      if (idx < 5 || isH || (activeGenreFilter && isM)) {
        const clr = isCrt ? "#E8FFF1" : (p.g.color || "#38BDF8");
        if (isH) {
          ctx.strokeStyle = clr; ctx.lineWidth = 1.1 * dpr; ctx.globalAlpha = 0.55;
          ctx.setLineDash([4 * dpr, 3 * dpr]);
          ctx.beginPath(); ctx.moveTo(p.x, padT); ctx.lineTo(p.x, baseY); ctx.stroke();
          ctx.setLineDash([]); ctx.globalAlpha = 1;
        }
        ctx.fillStyle = clr; ctx.shadowColor = clr; ctx.shadowBlur = (isH ? 14 : 6) * dpr;
        ctx.beginPath(); ctx.arc(p.x, p.y, (isH ? 5.2 : 3.0) * dpr, 0, Math.PI * 2); ctx.fill();
        ctx.shadowBlur = 0;
      }
    });
  }

  function drawTiers(nowSec, isCrt) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    tierCanvases.forEach(obj => {
      const rect = obj.cv.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 6) return;
      const W = Math.round(rect.width * dpr), H = Math.round(rect.height * dpr);
      if (obj.cv.width !== W || obj.cv.height !== H) { obj.cv.width = W; obj.cv.height = H; }
      const ctx = obj.cv.getContext("2d");
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = isCrt ? "#9EFFC4" : obj.color;
      for (let i = 0; i < obj.pts.length; i++) {
        const p = obj.pts[i];
        const wv = Math.sin(nowSec * p.sp + p.ph);
        const x = (0.03 + p.u * 0.94) * W + wv * 1.1 * dpr;
        const y = (0.5 + p.v * 0.85) * H + Math.cos(nowSec * p.sp * 0.8 + p.ph) * 0.9 * dpr;
        ctx.globalAlpha = 0.42 + 0.52 * (0.5 + 0.5 * wv);
        ctx.beginPath(); ctx.arc(x, y, p.r * dpr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
  }

  function animateBars(root) {
    root.querySelectorAll(".inf-hfill").forEach(el => { el.style.width = "0%"; });
    requestAnimationFrame(() => {
      setTimeout(() => {
        if (!currentRoot) return;
        root.querySelectorAll(".inf-hfill").forEach(el => { el.style.width = `${el.dataset.w || 0}%`; });
        root.querySelectorAll(".inf-dseg").forEach(seg => { seg.setAttribute("stroke-dashoffset", seg.dataset.target || "0"); });
      }, 45);
    });
  }

  function renderDynamicSections(root, state) {
    const { esc, fmtNum } = window.SteamHub.utils;
    const { openGameModal, openGamesListModal } = window.SteamHub.ui;
    const reg = getReg();
    const m = computeMetrics(state);
    rebuildGlobeStars(state.genres);

    const regSel = root.querySelector("#infRegion");
    if (regSel && regSel.value !== reg.id) regSel.value = reg.id;

    // 1) Areal Genres
    const ag = root.querySelector("#infAreal");
    ag.innerHTML = "";
    (state.genres || []).slice(0, 7).forEach(gr => {
      const el = document.createElement("div");
      el.className = "inf-areal-item" + (activeGenreFilter === gr.name ? " active" : "");
      el.dataset.genre = gr.name;
      el.title = `${gr.name}: ${gr.hours.toFixed(1)} ч (${gr.played}/${gr.total})`;
      el.innerHTML = `<span class="inf-areal-dot" style="background:${gr.color}"></span><span>${esc(gr.name.toUpperCase().slice(0, 14))}</span>`;
      el.onmouseenter = () => { hoveredGenreName = gr.name; };
      el.onmouseleave = () => { hoveredGenreName = null; };
      el.onclick = () => toggleFilter(root, gr.name);
      ag.appendChild(el);
    });

    // 2) 10 Dossier Rows
    const top1 = top24[0], top2 = top24[1];
    const fStars = Math.max(1, Math.min(5, Math.round(m.avgRating / 20)));
    const dosRows = [
      { lbl: "// ИГР В БАЗЕ_",      val: `${m.totalGames} ШТ`, act: () => openGamesListModal("Вся библиотека", `${m.totalGames} игр (топ-60)`, state.games) },
      { lbl: "// ЗАПУЩЕНО_",        val: `${m.playedCount} (${(m.playedCount/Math.max(m.totalGames,1)*100).toFixed(1)}%)`, act: () => openGamesListModal("Запущенные игры", `${m.playedCount} игр`, m.played) },
      { lbl: "// РЕЙТИНГ_",         val: `<span class="inf-stars">${"★".repeat(fStars)}${"☆".repeat(5 - fStars)}</span>`, isHtml: true },
      { lbl: "// ВСЕГО ЧАСОВ_",     val: `${fmtNum(m.totalHours, 1)} Ч` },
      { lbl: "// В СУТКАХ_",        val: `≈ ${m.totalDays.toFixed(1)} СУТ.` },
      { lbl: "// ГЛАВНЫЙ ЖАНР_",    val: m.topGenre.name.toUpperCase().slice(0, 22), act: () => toggleFilter(root, m.topGenre.name) },
      { lbl: "// ТОП-1 ИГРА_",      val: top1 ? `${top1.shortName.toUpperCase().slice(0, 18)} (${Math.round(top1.hours)}Ч)` : "—", act: top1 ? () => openGameModal(top1) : null },
      { lbl: "// ТОП-2 ИГРА_",      val: top2 ? `${top2.shortName.toUpperCase().slice(0, 18)} (${Math.round(top2.hours)}Ч)` : "—", act: top2 ? () => openGameModal(top2) : null },
      { lbl: "// ТИТАНЫ 100+Ч_",    val: `${m.titansCount} ИГР (${m.titansPct.toFixed(1)}%)`, act: () => openGamesListModal("Титаны (100+ ч)", `${m.titansCount} игр`, state.games.filter(g => g.hours >= 100)) },
      { lbl: "// БЭКЛОГ 0 Ч_",      val: m.backlogPrice > 0 ? `${m.unplayedCount} ИГР / ${fmtMoney(m.backlogPrice, true)}` : `${m.unplayedCount} ИГР`, act: () => openGamesListModal("Бэклог (0 ч)", `${m.unplayedCount} незапущенных игр`, state.games.filter(g => g.mins === 0)) },
    ];
    const drWrap = root.querySelector("#infDosRows");
    drWrap.innerHTML = "";
    dosRows.forEach(r => {
      const d = document.createElement("div");
      d.className = "inf-card inf-dos-pill" + (r.act ? " clk" : "");
      d.innerHTML = `<span class="inf-dr-l">${r.lbl}</span><span class="inf-dr-v">${r.isHtml ? r.val : esc(r.val)}</span>`;
      if (r.act) d.onclick = r.act;
      drWrap.appendChild(d);
    });

    // 3) Dashboard KPIs
    const kpiData = [
      { l: "БИБЛИОТЕКА",    v: `${m.totalGames} игр`, s: `Запущено ${m.playedCount} (${(m.playedCount/Math.max(m.totalGames,1)*100).toFixed(1)}%) • Бэклог ${m.unplayedCount}`, c: "#38BDF8" },
      { l: "ОБЩЕЕ ВРЕМЯ",   v: `${fmtNum(m.totalHours, 1)} ч`, s: `≈ ${m.totalDays.toFixed(1)} непрерывных суток`, c: "#A855F7" },
      { l: "ЭФФЕКТ ПАРЕТО", v: `${m.titansPct.toFixed(1)}% часов`, s: `Дают всего ${m.titansCount} игр (100+ ч)`, c: "#FACC15" },
      { l: "ЛЮБИМЫЙ ЖАНР",  v: m.topGenre.name.slice(0, 16), s: `${fmtNum(m.topGenre.hours, 1)} ч (${m.topGenre.pct.toFixed(1)}%)`, c: "#34D399" },
      { l: `СТОИМОСТЬ (${reg.currency})`, v: m.totalPrice > 0 ? fmtMoney(m.totalPrice, true) : "Н/Д", s: m.totalPrice > 0 ? `Бэклог (0 ч): ${fmtMoney(m.backlogPrice, true)}` : "Подгружается из Steam API", c: "#F43F5E" },
    ];
    root.querySelector("#infKpiGrid").innerHTML = kpiData.map(k => `
      <div class="inf-kpi" style="--k-clr:${k.c}">
        <div class="inf-kl">${esc(k.l)}</div><div class="inf-kv">${esc(k.v)}</div><div class="inf-ks">${esc(k.s)}</div>
      </div>`).join("");

    // 4) Chart 1: Top Genres by Hours
    const gList = state.genres || [];
    const chartG = gList.slice(0, 9);
    if (gList.length > 9) {
      const rest = gList.slice(9);
      const rh = rest.reduce((s, x) => s + x.hours, 0);
      chartG.push({ name: `Прочие (${rest.length})`, hours: rh, pct: m.totalHours > 0 ? (rh / m.totalHours * 100) : 0, color: "#64748B", isOther: true });
    }
    const maxGH = Math.max(...chartG.map(x => x.hours), 1);
    const cgEl = root.querySelector("#infChartGenres");
    cgEl.innerHTML = "";
    chartG.forEach(gr => {
      const r = document.createElement("div");
      r.className = "inf-hbar" + (activeGenreFilter === gr.name ? " active-f" : "");
      r.dataset.genre = gr.name;
      r.innerHTML = `
        <div class="inf-hlbl">${esc(gr.name)}</div>
        <div class="inf-htrk"><div class="inf-hfill" data-w="${(gr.hours / maxGH * 100).toFixed(1)}" style="background:${gr.color}"></div></div>
        <div class="inf-hval">${fmtNum(gr.hours, 1)} ч (${gr.pct.toFixed(1)}%)</div>`;
      if (!gr.isOther) r.onclick = () => toggleFilter(root, gr.name);
      cgEl.appendChild(r);
    });

    // 5) Chart 2: Top-12 Games
    const t12 = top24.slice(0, 12);
    const maxT = Math.max(...t12.map(x => x.hours), 1);
    const ctEl = root.querySelector("#infChartTop12");
    ctEl.innerHTML = "";
    t12.forEach((g, idx) => {
      const r = document.createElement("div");
      r.className = "inf-hbar";
      const rc = idx === 0 ? "r1" : (idx === 1 ? "r2" : (idx === 2 ? "r3" : ""));
      r.innerHTML = `
        <div class="inf-hlbl ${rc}">#${idx + 1} ${esc(g.shortName)}</div>
        <div class="inf-htrk"><div class="inf-hfill" data-w="${(g.hours / maxT * 100).toFixed(1)}" style="background:${g.color}"></div></div>
        <div class="inf-hval">${g.hours.toFixed(1)} ч</div>`;
      r.onclick = () => openGameModal(g);
      ctEl.appendChild(r);
    });

    // 6) Chart 3: Pareto Donut
    const pSvg = root.querySelector("#infParetoSvg");
    const pLeg = root.querySelector("#infParetoLeg");
    pSvg.innerHTML = ""; pLeg.innerHTML = "";
    const R = 74, C = 2 * Math.PI * R;
    let off = 0;
    const plCats = m.categories.filter(c => c.hours > 0);
    const sumCH = plCats.reduce((s, c) => s + c.hours, 0) || 1;
    const defBig = `${m.titansPct.toFixed(1)}%`, defSub = `времени в<br>${m.titansCount} топ-играх`;
    const setCtr = (b, s) => { root.querySelector("#infDBig").textContent = b; root.querySelector("#infDSub").innerHTML = s; };
    setCtr(defBig, defSub);

    const ns = "http://www.w3.org/2000/svg";
    plCats.forEach(cat => {
      const frac = cat.hours / sumCH;
      const seg = document.createElementNS(ns, "circle");
      seg.setAttribute("cx", "100"); seg.setAttribute("cy", "100"); seg.setAttribute("r", String(R));
      seg.setAttribute("class", "inf-dseg"); seg.setAttribute("stroke", cat.color);
      seg.setAttribute("stroke-dasharray", `${Math.max(2, frac * C - 2.5)} ${C}`);
      seg.setAttribute("stroke-dashoffset", String(C));
      seg.dataset.target = String(-off); seg.dataset.cat = cat.name;
      seg.onmouseenter = () => { setCtr(`${cat.hoursPct.toFixed(1)}%`, `${esc(cat.name)}<br>${cat.games} игр • ${fmtNum(cat.hours, 0)} ч`); };
      seg.onmouseleave = () => setCtr(defBig, defSub);
      pSvg.appendChild(seg);
      off += frac * C;
    });
    m.categories.forEach(cat => {
      const r = document.createElement("div");
      r.className = "inf-prow";
      r.innerHTML = `<span class="inf-pswatch" style="background:${cat.color}"></span><div><div style="font-size:12px;font-weight:800">${esc(cat.name)}</div><div style="font-size:11px;color:var(--text-sub)">${cat.games} игр (${cat.gamesPct.toFixed(1)}%) • ${fmtNum(cat.hours, 0)} ч (${cat.hoursPct.toFixed(1)}%)</div></div>`;
      r.onmouseenter = () => setCtr(`${cat.hoursPct.toFixed(1)}%`, `${esc(cat.name)}<br>${cat.games} игр • ${fmtNum(cat.hours, 0)} ч`);
      r.onmouseleave = () => setCtr(defBig, defSub);
      pLeg.appendChild(r);
    });

    // 7) Chart 4: Played vs Backlog
    const bList = [...gList].sort((a, b) => b.total - a.total).slice(0, 9);
    const maxTot = Math.max(...bList.map(x => x.total), 1);
    const cbEl = root.querySelector("#infChartBacklog");
    cbEl.innerHTML = "";
    bList.forEach(gr => {
      const pctP = Math.round(gr.played / Math.max(gr.total, 1) * 100);
      const r = document.createElement("div");
      r.className = "inf-hbar";
      r.innerHTML = `
        <div class="inf-hlbl">${esc(gr.name)}</div>
        <div class="inf-htrk">
          <div class="inf-hfill sp" data-w="${(gr.played / maxTot * 100).toFixed(1)}" style="background:#34D399"></div>
          <div class="inf-hfill sb" data-w="${(gr.unplayed / maxTot * 100).toFixed(1)}"></div>
        </div>
        <div class="inf-hval">${gr.played}/${gr.total} (${pctP}%)</div>`;
      r.onclick = () => toggleFilter(root, gr.name);
      cbEl.appendChild(r);
    });

    animateBars(root);
  }

  function toggleFilter(root, gName) {
    activeGenreFilter = (activeGenreFilter === gName) ? null : gName;
    const pill = root.querySelector("#infFilterPill");
    if (activeGenreFilter) {
      root.querySelector("#infFilterTxt").textContent = `Фильтр: ${activeGenreFilter}`;
      pill.classList.add("visible");
    } else {
      pill.classList.remove("visible");
    }
    root.querySelectorAll(".inf-areal-item").forEach(el => el.classList.toggle("active", el.dataset.genre === activeGenreFilter));
    root.querySelectorAll("#infChartGenres .inf-hbar").forEach(el => el.classList.toggle("active-f", el.dataset.genre === activeGenreFilter));
  }

  window.SteamHub.registerView("infographic", {
    mount(root, state) {
      ensureStyles();
      currentRoot = root;
      currentState = state;
      activeGenreFilter = null;
      hoveredSpecIdx = -1;
      specReveal = 0.05;

      const { esc, headerUrl } = window.SteamHub.utils;
      const { openGameModal, openGamesListModal } = window.SteamHub.ui;
      const m = computeMetrics(state);
      initParticles(m.played);

      const projNum = state.steamId.slice(-4) || "0494";
      const regionsObj = window.SteamHub.REGIONS || { ua: getReg() };
      const regionOpts = Object.values(regionsObj)
        .map(r => `<option value="${esc(r.id)}">${esc(r.label)}</option>`)
        .join("");

      root.innerHTML = `
        <div class="inf-subbar">
          <div class="inf-grp">
            <button type="button" class="inf-btn active" data-imode="both">⚡ Всё вместе</button>
            <button type="button" class="inf-btn" data-imode="dossier">📟 Только Досье</button>
            <button type="button" class="inf-btn" data-imode="dashboard">📊 Только Дашборд</button>
            <span id="infFilterPill" class="inf-filter-pill">
              <span id="infFilterTxt"></span>
              <button type="button" id="infClearF" class="inf-btn" style="padding:3px 8px;font-size:11px">✕</button>
            </span>
          </div>
          <div class="inf-grp">
            <select id="infRegion" class="inf-select" title="Регион магазина и валюта">${regionOpts}</select>
            <button type="button" id="infAnimBtn" class="inf-btn">⏸ Анимация: ВКЛ</button>
          </div>
        </div>

        <section id="infSecDos" class="inf-dossier">
          <div class="inf-head-row">
            <div class="inf-card inf-head-pill"><span>ПРОЕКТ # ${esc(projNum)}</span><span class="inf-head-sub">STEAMID ${esc(state.steamId)}</span></div>
            <div class="inf-card inf-head-pill"><span>/// ${esc(state.nickname.toUpperCase())}</span><span class="inf-head-sub">INTERACTIVE DOSSIER</span></div>
          </div>

          <div class="inf-vis-row">
            <div class="inf-card inf-spec-card">
              <div class="inf-micro"><span>// СПЕКТР НАИГРАННЫХ ЧАСОВ (ТОП-24)</span><span style="opacity:0.75;font-size:9.5px">НАВЕДИ • КЛИК = КАРТОЧКА</span></div>
              <div class="inf-spec-stage">
                <canvas id="infSpecCv"></canvas>
                <div id="infTop5" class="inf-top5"></div>
                <div id="infTip" class="inf-tip">
                  <img id="infTipImg" src="" alt="">
                  <div style="min-width:0"><div id="infTipT" class="inf-tip-t"></div><div id="infTipM" class="inf-tip-m"></div></div>
                </div>
              </div>
            </div>

            <div class="inf-card inf-globe-card">
              <div class="inf-globe-grid">
                <div><div class="inf-areal-title">АРЕАЛ<br>ЖАНРОВ</div><div id="infAreal"></div></div>
                <div class="inf-globe-stage"><canvas id="infGlobeCv"></canvas><div class="inf-globe-hint">↻ тяни мышкой</div></div>
              </div>
              <div class="inf-ruler"><div class="inf-ruler-lbl"><span>S</span><span>F</span></div><div class="inf-ruler-ticks"></div></div>
            </div>
          </div>

          <div class="inf-mid-row">
            <div class="inf-left-col">
              <div class="inf-card inf-av-card">
                <div class="inf-reticle"><div id="infAvIn" class="inf-reticle-in"></div></div>
                <div class="inf-lvl">LVL ${Math.min(99, Math.floor(m.totalHours / 60))}</div>
              </div>
              <div class="inf-card inf-tm-card">
                <div class="inf-micro" style="justify-content:center;margin-bottom:2px"><span>// МАТРИЦА ТИРОВ</span></div>
                <div id="infTmList" class="inf-tm-list"></div>
              </div>
            </div>
            <div id="infDosRows" class="inf-dos-rows"></div>
          </div>

          <div id="infGlyphs" class="inf-card inf-glyphs"></div>

          <div class="inf-foot-row">
            <div class="inf-card inf-dots-card">
              <div id="infDots" class="inf-dots"></div>
              <div style="font-size:10px;color:var(--text-sub);font-weight:700">АКТИВНОСТЬ: ${m.playedCount} / ${m.totalGames} (${(m.playedCount/Math.max(m.totalGames,1)*100).toFixed(1)}%)</div>
            </div>
            <div class="inf-card inf-bc-card"><div id="infBc" class="inf-bc-bars"></div></div>
          </div>
        </section>

        <section id="infSecDash" class="inf-dash">
          <div id="infKpiGrid" class="inf-kpi-grid"></div>
          <div class="inf-charts">
            <div class="inf-panel" style="--p-clr:#38BDF8"><div class="inf-pt">ЛЮБИМЫЕ ЖАНРЫ ПО ЧАСАМ</div><div class="inf-ps">Топ-9 жанров • клик фильтрует спектр</div><div id="infChartGenres" class="inf-hbars"></div></div>
            <div class="inf-panel" style="--p-clr:#F43F5E"><div class="inf-pt">ТОП-12 ИГР ПРОФИЛЯ</div><div class="inf-ps">Клик по игре открывает карточку</div><div id="infChartTop12" class="inf-hbars"></div></div>
            <div class="inf-panel" style="--p-clr:#A855F7"><div class="inf-pt">КАТЕГОРИИ АКТИВНОСТИ (ПАРЕТО)</div><div class="inf-ps">Наведите на кольцо или строку</div><div class="inf-pareto"><div class="inf-donut"><svg id="infParetoSvg" viewBox="0 0 200 200"></svg><div class="inf-dctr"><div id="infDBig" class="inf-dbig"></div><div id="infDSub" class="inf-dsub"></div></div></div><div id="infParetoLeg" class="inf-pleg"></div></div></div>
            <div class="inf-panel" style="--p-clr:#34D399"><div class="inf-pt">БИБЛИОТЕКА ПО ЖАНРАМ: ЗАПУЩЕНО VS БЭКЛОГ</div><div class="inf-ps">Яркий = запущено, тёмный = 0 ч</div><div id="infChartBacklog" class="inf-hbars"></div></div>
          </div>
        </section>
      `;

      // Region switcher
      const regSel = root.querySelector("#infRegion");
      if (regSel) {
        regSel.value = getReg().id;
        regSel.onchange = e => {
          if (window.SteamHub.setRegion) window.SteamHub.setRegion(e.target.value);
        };
      }

      // Avatar
      const avIn = root.querySelector("#infAvIn");
      if (state.avatarUrl) {
        const im = new Image(); im.src = state.avatarUrl; im.alt = state.nickname;
        im.onload = () => { avIn.innerHTML = ""; avIn.appendChild(im); };
      }
      avIn.textContent = (state.nickname.slice(0, 1) || "S").toUpperCase();

      // Top-5 overlay
      const t5 = root.querySelector("#infTop5");
      top24.slice(0, 5).forEach((g, idx) => {
        const r = document.createElement("div");
        r.className = "inf-t5-row"; r.dataset.idx = idx;
        r.innerHTML = `<span class="inf-t5-name">#${idx + 1} ${esc(g.shortName.toUpperCase())}</span><span class="inf-t5-hrs">${Math.round(g.hours)}Ч</span>`;
        r.onmouseenter = () => { hoveredSpecIdx = idx; };
        r.onmouseleave = () => { hoveredSpecIdx = -1; };
        r.onclick = () => openGameModal(g);
        t5.appendChild(r);
      });

      // Tier Matrix canvases
      tierCanvases = [];
      const tmList = root.querySelector("#infTmList");
      const maxTC = Math.max(...m.tiers.map(t => t.count), 1);
      m.tiers.forEach(t => {
        const r = document.createElement("div");
        r.className = "inf-tm-row";
        r.innerHTML = `<span class="inf-tm-let" style="color:${t.color}">${t.id}</span><div class="inf-tm-cv"><canvas></canvas></div><span class="inf-tm-cnt">${t.count}</span>`;
        r.onclick = () => openGamesListModal(`${t.id}-тир (${t.range})`, `Игр: ${t.count}`, state.games.filter(g => g.tier === t.id));
        tmList.appendChild(r);
        const cv = r.querySelector("canvas");
        const frac = Math.min(1, Math.sqrt(t.count / maxTC));
        const pts = Array.from({ length: Math.round(24 + 62 * frac) }, () => ({
          u: Math.random() * Math.max(0.14, frac), v: (Math.random() + Math.random() - 1) * 0.44,
          r: 0.9 + Math.random() * 1.4, ph: Math.random() * Math.PI * 2, sp: 1.4 + Math.random() * 2.1
        }));
        tierCanvases.push({ cv, pts, color: t.color });
      });

      // Top-7 Glyphs
      const glEl = root.querySelector("#infGlyphs");
      top24.slice(0, 7).forEach(g => {
        const b = document.createElement("div");
        b.className = "inf-glyph"; b.style.setProperty("--g-clr", g.color);
        b.innerHTML = `<div class="inf-g-sym">${esc(g.symbol)}</div><div class="inf-g-hrs">${Math.round(g.hours)}Ч</div><div class="inf-g-nm">${esc(g.shortName)}</div>`;
        b.onclick = () => openGameModal(g);
        glEl.appendChild(b);
      });

      // Dots & Barcode
      const dotsEl = root.querySelector("#infDots");
      const filled = Math.round(40 * (m.playedCount / Math.max(m.totalGames, 1)));
      for (let i = 0; i < 40; i++) {
        const d = document.createElement("span");
        d.className = "inf-dot" + (i < filled ? " on" : "");
        dotsEl.appendChild(d);
      }
      const bcEl = root.querySelector("#infBc");
      let seed = 17;
      for (let i = 0; i < state.steamId.length; i++) seed = (seed * 31 + state.steamId.charCodeAt(i)) % 99991;
      for (let i = 0; i < 34; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const w = [1, 2, 3, 5][seed % 4];
        const b = document.createElement("span");
        b.className = "inf-bc-bar"; b.style.flex = `${w} 0 ${w * 2}px`;
        bcEl.appendChild(b);
      }

      // Globe Dragging
      const globeCv = root.querySelector("#infGlobeCv");
      globeCv.addEventListener("pointerdown", e => { globeDrag = true; globeLX = e.clientX; globeLY = e.clientY; globeCv.setPointerCapture(e.pointerId); });
      globeCv.addEventListener("pointermove", e => {
        if (!globeDrag) return;
        const dx = e.clientX - globeLX, dy = e.clientY - globeLY;
        globeLX = e.clientX; globeLY = e.clientY;
        globeYaw += dx * 0.012;
        globePitch = Math.max(-0.95, Math.min(0.95, globePitch + dy * 0.008));
        globeVelYaw = dx * 0.14;
      });
      globeCv.addEventListener("pointerup", () => { globeDrag = false; });
      globeCv.addEventListener("pointercancel", () => { globeDrag = false; });

      // Spectrum Hover & Click
      const specCv = root.querySelector("#infSpecCv");
      const tip = root.querySelector("#infTip");
      specCv.addEventListener("mousemove", e => {
        const rect = specCv.getBoundingClientRect();
        const u = Math.max(0, Math.min(1, (e.clientX - rect.left - 14) / Math.max(1, rect.width - 28)));
        const idx = Math.round(u * Math.max(top24.length - 1, 0));
        hoveredSpecIdx = idx;
        const g = top24[idx];
        if (!g) return;
        root.querySelector("#infTipImg").src = headerUrl(g.appid);
        root.querySelector("#infTipT").textContent = `#${g.rank} ${g.shortName}`;
        root.querySelector("#infTipM").textContent = `${g.hours.toFixed(1)} ч • ${g.genre}`;
        const sr = specCv.parentElement.getBoundingClientRect();
        let left = (e.clientX - sr.left) + 14, top = (e.clientY - sr.top) - 24;
        if (left + 230 > sr.width) left = Math.max(6, (e.clientX - sr.left) - 236);
        tip.style.left = `${left}px`; tip.style.top = `${Math.max(6, Math.min(sr.height - 66, top))}px`;
        tip.classList.add("show");
        root.querySelectorAll(".inf-t5-row").forEach(r => r.classList.toggle("hi", Number(r.dataset.idx) === idx));
      });
      specCv.addEventListener("mouseleave", () => {
        hoveredSpecIdx = -1; tip.classList.remove("show");
        root.querySelectorAll(".inf-t5-row").forEach(r => r.classList.remove("hi"));
      });
      specCv.addEventListener("click", () => {
        if (hoveredSpecIdx >= 0 && top24[hoveredSpecIdx]) openGameModal(top24[hoveredSpecIdx]);
      });

      // Sub-bar controls
      root.querySelectorAll("[data-imode]").forEach(btn => {
        btn.onclick = () => {
          currentViewMode = btn.dataset.imode;
          root.querySelectorAll("[data-imode]").forEach(b => b.classList.remove("active"));
          btn.classList.add("active");
          root.querySelector("#infSecDos").classList.toggle("hidden", currentViewMode === "dashboard");
          root.querySelector("#infSecDash").classList.toggle("hidden", currentViewMode === "dossier");
          if (currentViewMode !== "dossier") animateBars(root);
        };
      });
      root.querySelector("#infClearF").onclick = () => toggleFilter(root, activeGenreFilter);
      root.querySelector("#infAnimBtn").onclick = e => {
        animRunning = !animRunning;
        e.target.textContent = animRunning ? "⏸ Анимация: ВКЛ" : "▶ Анимация: ПАУЗА";
        e.target.classList.toggle("active", !animRunning);
      };

      renderDynamicSections(root, state);

      // Animation Loop
      let lastTs = performance.now();
      function loop(ts) {
        if (!currentRoot) return;
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        const sec = ts / 1000;
        const isCrt = Boolean(currentState && currentState.isCrt);
        drawGlobe(globeCv, sec, dt, isCrt);
        drawSpectrum(specCv, sec, dt, isCrt);
        if (animRunning) drawTiers(sec, isCrt);
        rafId = requestAnimationFrame(loop);
      }
      rafId = requestAnimationFrame(loop);
    },

    onRegionChange(reg, state) {
      currentState = state;
      if (currentRoot) renderDynamicSections(currentRoot, state);
    },

    onDataUpdate(state) {
      currentState = state;
      if (currentRoot) renderDynamicSections(currentRoot, state);
    },

    onThemeChange(isCrt) {
      specReveal = 0.25;
      if (currentRoot) {
        drawTiers(performance.now() / 1000, isCrt);
        animateBars(currentRoot);
      }
    },

    unmount() {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
      currentRoot = null;
      tierCanvases = [];
    }
  });
})();
