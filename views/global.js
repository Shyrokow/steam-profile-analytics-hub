(function () {
  const STYLE_ID = "style-view-global";
  const ACH_CACHE_PREFIX = "steam_hub_ach_sum_v1_";
  const ACH_TTL_MS = 24 * 60 * 60 * 1000;

  const CSS = `
  .gl-wrap { display: flex; flex-direction: column; gap: 14px; }
  .gl-card {
    background: rgba(14, 22, 41, 0.90); border: 1.5px solid var(--border);
    border-radius: 16px; padding: 16px 18px; box-shadow: 0 14px 40px rgba(0,0,0,0.42);
  }
  .gl-top { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }
  .gl-title { font-size: 18px; font-weight: 900; color: var(--text-main); }
  .gl-sub { font-size: 12px; color: var(--text-sub); margin-top: 2px; }
  .gl-sec-t { font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.7px; color: var(--accent); margin-bottom: 10px; }

  .gl-btn {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: all 0.15s; user-select: none;
  }
  .gl-btn:hover:not(:disabled) { border-color: var(--accent); background: #1A2847; }
  .gl-btn:disabled { opacity: 0.55; cursor: wait; }
  .gl-btn.active { background: rgba(250, 204, 21, 0.18); border-color: #FACC15; color: #FACC15; }
  .gl-btn-stop { border-color: #F43F5E; color: #FECDD3; }
  .gl-btn-stop:hover:not(:disabled) { background: rgba(244, 63, 94, 0.22); border-color: #F43F5E; }

  .gl-prog { margin-top: 10px; }
  .gl-prog-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 6px; }
  .gl-prog-txt { font-size: 12px; font-weight: 700; color: var(--accent); }
  .gl-track { height: 7px; border-radius: 99px; background: var(--track); overflow: hidden; }
  .gl-fill { height: 100%; width: 0%; background: linear-gradient(90deg, var(--accent), var(--accent2)); transition: width 0.2s ease; }

  /* 5 Global Profile Benchmark Cards */
  .gl-bench-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
  @media (max-width: 1200px) { .gl-bench-grid { grid-template-columns: repeat(3, 1fr); } }
  @media (max-width: 720px)  { .gl-bench-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 480px)  { .gl-bench-grid { grid-template-columns: 1fr; } }
  .gl-bcard {
    background: var(--bg-card); border: 1px solid var(--border);
    border-top: 3.5px solid var(--b-clr, var(--accent)); border-radius: 13px; padding: 12px 14px;
    display: flex; flex-direction: column; justify-content: space-between; gap: 6px;
  }
  .gl-blbl { font-size: 10px; font-weight: 800; color: var(--b-clr, var(--accent)); text-transform: uppercase; letter-spacing: 0.3px; }
  .gl-btop { font-size: 22px; font-weight: 900; color: var(--text-main); line-height: 1.1; }
  .gl-bsub { font-size: 11px; color: var(--text-sub); line-height: 1.35; }
  .gl-bbar { height: 6px; border-radius: 99px; background: var(--track); overflow: hidden; margin-top: 4px; }
  .gl-bfill { height: 100%; border-radius: 99px; background: var(--b-clr, var(--accent)); }

  /* Top 4 World Records */
  .gl-rec-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  @media (max-width: 1050px) { .gl-rec-grid { grid-template-columns: repeat(2, 1fr); } }
  @media (max-width: 580px)  { .gl-rec-grid { grid-template-columns: 1fr; } }
  .gl-rec {
    position: relative; border-radius: 12px; overflow: hidden;
    border: 1.5px solid var(--border); background: #0C1426; cursor: pointer;
    transition: transform 0.16s, border-color 0.16s;
  }
  .gl-rec:hover { transform: translateY(-3px); border-color: var(--accent); }
  .gl-rec-img { width: 100%; height: 96px; object-fit: cover; display: block; opacity: 0.72; }
  .gl-rec-badge {
    position: absolute; top: 8px; right: 8px; padding: 3px 9px; border-radius: 99px;
    font-size: 11px; font-weight: 900; background: rgba(7,11,20,0.88);
    border: 1.4px solid var(--r-clr, #FACC15); color: var(--r-clr, #FACC15);
  }
  .gl-rec-ach {
    position: absolute; top: 8px; left: 8px; padding: 2px 7px; border-radius: 99px;
    font-size: 10px; font-weight: 800; background: rgba(7,11,20,0.86);
    border: 1px solid #34D399; color: #34D399;
  }
  .gl-rec-ach.perf { border-color: #FACC15; color: #FACC15; background: rgba(250, 204, 21, 0.18); }
  .gl-rec-body { padding: 10px 12px; }
  .gl-rec-nm { font-size: 13px; font-weight: 800; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .gl-rec-st { font-size: 11px; color: var(--text-sub); margin-top: 3px; }

  /* Controls & Table */
  .gl-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 12px; }
  .gl-search { flex: 1 1 200px; }
  .gl-search input {
    width: 100%; background: #090E1A; border: 1.4px solid #26344F; border-radius: 9px;
    padding: 7px 12px; color: var(--text-main); font-size: 13px; outline: none;
  }
  .gl-search input:focus { border-color: var(--accent); }
  .gl-select {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 10px; border-radius: 9px; font-size: 12.5px; font-weight: 600; cursor: pointer;
  }

  .gl-list { display: flex; flex-direction: column; gap: 7px; }
  .gl-row {
    display: grid; grid-template-columns: 2fr 0.78fr 0.85fr 1.05fr 1.35fr;
    align-items: center; gap: 10px; padding: 8px 12px;
    background: var(--bg-card); border: 1px solid var(--border); border-radius: 11px;
    cursor: pointer; transition: border-color 0.15s, transform 0.12s;
  }
  .gl-row:hover { border-color: var(--accent); transform: translateX(2px); }
  .gl-row.head {
    background: transparent; border: none; padding: 2px 12px 6px; cursor: default;
    font-size: 10.5px; font-weight: 800; color: var(--text-sub); text-transform: uppercase;
  }
  .gl-row.head:hover { transform: none; }
  @media (max-width: 900px) {
    .gl-row { grid-template-columns: 1.55fr 0.75fr 0.95fr 1.15fr; }
    .gl-hide-md { display: none; }
  }
  @media (max-width: 640px) {
    .gl-row { grid-template-columns: 1.6fr 0.8fr 1.1fr; }
    .gl-hide-sm { display: none; }
  }

  .gl-gcell { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .gl-gcell img { width: 66px; height: 31px; border-radius: 5px; object-fit: cover; flex-shrink: 0; background: #090E1A; }
  .gl-gname { font-size: 13px; font-weight: 800; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .gl-gown { font-size: 10.5px; color: var(--text-sub); }
  .gl-num { font-size: 13px; font-weight: 800; color: var(--text-main); }
  .gl-num-s { font-size: 10.5px; color: var(--text-sub); }

  /* Achievements Cell */
  .gl-ach-cell { display: flex; flex-direction: column; gap: 4px; }
  .gl-ach-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 11.5px; font-weight: 800; color: var(--text-main); }
  .gl-ach-perf {
    display: inline-flex; align-items: center; gap: 4px; padding: 2px 7px; border-radius: 99px;
    background: rgba(250, 204, 21, 0.16); border: 1px solid #FACC15; color: #FACC15; font-size: 10.5px; font-weight: 900;
  }
  .gl-ach-bar { height: 5px; border-radius: 99px; background: var(--track); overflow: hidden; }
  .gl-ach-fill { height: 100%; border-radius: 99px; background: linear-gradient(90deg, #34D399, #38BDF8); }
  .gl-ach-fill.perf { background: linear-gradient(90deg, #FACC15, #FB923C); }

  .gl-pct-cell { display: flex; flex-direction: column; gap: 4px; }
  .gl-pct-top { display: flex; justify-content: space-between; align-items: center; gap: 6px; }
  .gl-pct-tag {
    font-size: 11.5px; font-weight: 900; padding: 2px 8px; border-radius: 99px;
    background: color-mix(in srgb, var(--p-clr, #38BDF8) 18%, #090E1A);
    border: 1px solid var(--p-clr, #38BDF8); color: var(--p-clr, #38BDF8);
  }
  .gl-pct-bar { height: 5px; border-radius: 99px; background: var(--track); overflow: hidden; }
  .gl-pct-fill { height: 100%; border-radius: 99px; background: var(--p-clr, #38BDF8); }

  /* CRT Overrides */
  body.theme-crt .gl-card {
    background: rgba(16, 23, 18, 0.94) !important; border-color: #6DF5A4 !important;
    box-shadow: 0 0 22px rgba(109, 245, 164, 0.22);
  }
  body.theme-crt .gl-bcard,
  body.theme-crt .gl-rec,
  body.theme-crt .gl-row:not(.head) { background: #131C16 !important; border-color: #4DBB7A !important; }
  body.theme-crt .gl-bcard { border-top-color: #9EFFC4 !important; }
  body.theme-crt .gl-blbl,
  body.theme-crt .gl-rec-badge,
  body.theme-crt .gl-rec-ach,
  body.theme-crt .gl-ach-perf,
  body.theme-crt .gl-pct-tag {
    color: #9EFFC4 !important; border-color: #6DF5A4 !important; background: #101813 !important;
  }
  body.theme-crt .gl-bfill,
  body.theme-crt .gl-pct-fill,
  body.theme-crt .gl-ach-fill { background: #6DF5A4 !important; }
  body.theme-crt .gl-btn,
  body.theme-crt .gl-search input,
  body.theme-crt .gl-select {
    background: #101813 !important; border-color: #4DBB7A !important; color: #9EFFC4 !important;
    font-family: 'Consolas', monospace;
  }
  body.theme-crt .gl-btn.active { background: rgba(109,245,164,0.24) !important; border-color: #9EFFC4 !important; color: #E8FFF1 !important; }
  body.theme-crt .gl-btn-stop { border-color: #FF8A8A !important; color: #FFD6D6 !important; }
  `;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // Standard normal CDF via Abramowitz-Stegun erf approximation
  function normalCDF(z) {
    const sign = z < 0 ? -1 : 1;
    const x = Math.abs(z) / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return 0.5 * (1 + sign * y);
  }

  // Combined world percentile: hours (log-normal SteamSpy) + achievements completion bonus
  function calcGameWorldScore(userMins, medMins, avgMins, achUnlocked, achTotal) {
    if (!userMins || userMins <= 0 || (!medMins && !avgMins)) return null;
    const med = medMins > 0 ? medMins : Math.max(10, avgMins * 0.45);
    const avg = avgMins > med ? avgMins : med * 1.85;
    const mu = Math.log(med);
    const rawSigma = Math.sqrt(Math.max(0.05, 2 * Math.log(avg / med)));
    const sigma = Math.max(0.65, Math.min(2.2, rawSigma));
    const zHours = (Math.log(userMins) - mu) / sigma;

    let zFinal = zHours;
    let achUsed = false;
    let achPct = null;

    if (achTotal > 0) {
      achPct = (achUnlocked / achTotal) * 100;
      achUsed = true;
      // Typical Steam player unlocks ~28% of achievements in a played game (std ~26%)
      const zAch = (achPct - 28) / 26;
      if (achUnlocked > 0) {
        // Blend 65% hours + 35% achievements; never let low achPct drag down extreme playtime harshly
        zFinal = 0.65 * zHours + 0.35 * zAch;
        // 100% completion (Platinum) guarantees at least Top ~2.3% (z >= 2.0)
        if (achUnlocked >= achTotal) {
          zFinal = Math.max(zFinal, 2.0, zHours + 0.45);
        } else if (achPct >= 80) {
          zFinal = Math.max(zFinal, zHours + 0.25);
        }
      }
    }

    const topPct = Math.max(0.01, Math.min(99.9, (1 - normalCDF(zFinal)) * 100));
    const hoursOnlyPct = Math.max(0.01, Math.min(99.9, (1 - normalCDF(zHours)) * 100));
    return { topPct, hoursOnlyPct, achUsed, achPct };
  }

  // Global Steam profile benchmarks (log-normal approximations of active public Steam profiles)
  function calcProfileTopPct(val, medianVal, sigma) {
    if (val <= 0) return 99.9;
    const z = (Math.log(val) - Math.log(medianVal)) / sigma;
    return Math.max(0.05, Math.min(99.9, (1 - normalCDF(z)) * 100));
  }

  function calcAgcrTopPct(agcr) {
    // Active Steam profiles median AGCR ~28%, std ~17%
    const z = (agcr - 28) / 17;
    return Math.max(0.05, Math.min(99.9, (1 - normalCDF(z)) * 100));
  }

  function fmtTopPct(p) {
    if (p < 0.1) return "Топ 0.1%";
    if (p < 1) return `Топ ${p.toFixed(2)}%`;
    if (p < 10) return `Топ ${p.toFixed(1)}%`;
    return `Топ ${Math.round(p)}%`;
  }

  function tierColorForPct(p) {
    if (p <= 1) return "#FACC15";
    if (p <= 5) return "#F43F5E";
    if (p <= 15) return "#A855F7";
    if (p <= 35) return "#38BDF8";
    if (p <= 60) return "#34D399";
    return "#94A3B8";
  }

  function readAchSumCache(steamId) {
    try {
      const raw = localStorage.getItem(ACH_CACHE_PREFIX + steamId);
      if (!raw) return {};
      const obj = JSON.parse(raw);
      if (Date.now() - (obj._ts || 0) > ACH_TTL_MS) return {};
      return obj.map || {};
    } catch (_) { return {}; }
  }

  function writeAchSumCache(steamId, map) {
    try {
      localStorage.setItem(ACH_CACHE_PREFIX + steamId, JSON.stringify({ map, _ts: Date.now() }));
    } catch (_) {}
  }

  let currentRoot = null, currentState = null, loadSess = 0;
  let searchQ = "", sortBy = "topPct", onlyPerfect = false;
  let achSumMap = {}; // { [appidStr]: [unlocked, total] }

  function getAch(appid) {
    const rec = achSumMap[String(appid)];
    if (!rec) return { loaded: false, unlocked: 0, total: 0 };
    return { loaded: true, unlocked: rec[0] || 0, total: rec[1] || 0 };
  }

  function renderGlobal(root, state) {
    const { esc, fmtNum, headerUrl } = window.SteamHub.utils;
    const { openGameModal } = window.SteamHub.ui;

    const games = state.games || [];
    const totalGames = games.length;
    const totalHours = games.reduce((s, g) => s + g.hours, 0);
    const hours2w = games.reduce((s, g) => s + (g.mins2w || 0), 0) / 60;
    const ageDays = state.timecreated > 0
      ? Math.max(1, (Date.now() / 1000 - state.timecreated) / 86400)
      : 0;
    const hrsPerDay = ageDays > 0 ? totalHours / ageDays : 0;

    // Achievement aggregates (only across played games that have achievements)
    let achGamesCnt = 0, agcrSum = 0, perfectCnt = 0, totalUnlocked = 0;
    games.forEach(g => {
      if (g.mins <= 0) return;
      const a = getAch(g.appid);
      if (a.loaded && a.total > 0) {
        achGamesCnt++;
        totalUnlocked += a.unlocked;
        agcrSum += (a.unlocked / a.total) * 100;
        if (a.unlocked >= a.total) perfectCnt++;
      }
    });
    const agcr = achGamesCnt > 0 ? (agcrSum / achGamesCnt) : null;
    const topAgcrPct = agcr !== null ? calcAgcrTopPct(agcr) : null;

    // Update "Only 100%" button counter
    const btnPerf = root.querySelector("#glBtnPerf");
    if (btnPerf) {
      btnPerf.textContent = `🏆 Только 100% (${perfectCnt})`;
      btnPerf.classList.toggle("active", onlyPerfect);
    }

    // 1. 5 Global Profile Benchmark Cards
    const topGamesPct = calcProfileTopPct(totalGames, 35, 1.35);
    const topHoursPct = calcProfileTopPct(totalHours, 420, 1.45);
    const topDailyPct = ageDays > 0 ? calcProfileTopPct(hrsPerDay, 0.45, 1.15) : null;
    const top2wPct = hours2w > 0 ? calcProfileTopPct(hours2w, 12, 1.1) : 99;

    const benches = [
      {
        l: "БИБЛИОТЕКА В МИРЕ",
        v: fmtTopPct(topGamesPct),
        s: `${totalGames} игр • выше ${(100 - topGamesPct).toFixed(1)}% профилей`,
        bar: Math.max(4, 100 - topGamesPct),
        c: "#38BDF8"
      },
      {
        l: "ОБЩИЙ СТАЖ (ЧАСЫ)",
        v: fmtTopPct(topHoursPct),
        s: `${fmtNum(totalHours, 0)} ч • выше ${(100 - topHoursPct).toFixed(1)}% игроков`,
        bar: Math.max(4, 100 - topHoursPct),
        c: "#A855F7"
      },
      {
        l: "ДОСТИЖЕНИЯ В МИРЕ",
        v: topAgcrPct !== null ? fmtTopPct(topAgcrPct) : "Сканирую...",
        s: agcr !== null
          ? `Ср. ${agcr.toFixed(1)}% • Платин: ${perfectCnt} (${totalUnlocked} ач.)`
          : "Подгружаю достижения игр...",
        bar: topAgcrPct !== null ? Math.max(4, 100 - topAgcrPct) : 0,
        c: "#FB923C"
      },
      {
        l: "АКТИВНОСТЬ ЗА ВСЁ ВРЕМЯ",
        v: topDailyPct !== null ? fmtTopPct(topDailyPct) : "Скрыта дата",
        s: topDailyPct !== null ? `В среднем ${hrsPerDay.toFixed(2)} ч/день с регистрации` : "Откройте дату регистрации в Steam",
        bar: topDailyPct !== null ? Math.max(4, 100 - topDailyPct) : 0,
        c: "#FACC15"
      },
      {
        l: "ТЕМП ЗА 2 НЕДЕЛИ",
        v: hours2w > 0 ? fmtTopPct(top2wPct) : "Отдых (0 ч)",
        s: hours2w > 0 ? `${hours2w.toFixed(1)} ч за 14 дней (~${(hours2w / 14).toFixed(1)} ч/д)` : "За 14 дней не было запусков",
        bar: hours2w > 0 ? Math.max(4, 100 - top2wPct) : 0,
        c: "#34D399"
      },
    ];

    root.querySelector("#glBenchGrid").innerHTML = benches.map(b => `
      <div class="gl-bcard" style="--b-clr:${b.c}">
        <div class="gl-blbl">${b.l}</div>
        <div class="gl-btop">${esc(b.v)}</div>
        <div class="gl-bsub">${esc(b.s)}</div>
        <div class="gl-bbar"><div class="gl-bfill" style="width:${b.bar.toFixed(1)}%"></div></div>
      </div>`).join("");

    // 2. Per-game world ratings (hours + achievements)
    const analyzed = games
      .filter(g => g.mins > 0 && (g.medMins > 0 || g.avgMins > 0))
      .map(g => {
        const a = getAch(g.appid);
        const sc = calcGameWorldScore(g.mins, g.medMins, g.avgMins, a.unlocked, a.total);
        if (!sc) return null;
        const medH = (g.medMins || g.avgMins * 0.45) / 60;
        const avgH = (g.avgMins || medH * 60 * 1.85) / 60;
        const mult = medH > 0 ? g.hours / medH : 1;
        return {
          g,
          topPct: sc.topPct,
          hoursOnlyPct: sc.hoursOnlyPct,
          achUsed: sc.achUsed,
          achPct: sc.achPct,
          achLoaded: a.loaded,
          achUnlocked: a.unlocked,
          achTotal: a.total,
          isPerfect: a.loaded && a.total > 0 && a.unlocked >= a.total,
          medH,
          avgH,
          mult,
        };
      })
      .filter(Boolean);

    // Top 4 World Records
    const records = analyzed.slice().sort((a, b) => a.topPct - b.topPct).slice(0, 4);
    const recWrap = root.querySelector("#glRecGrid");
    if (!records.length) {
      recWrap.innerHTML = `<div style="font-size:12.5px;color:var(--text-sub);grid-column:1/-1">Мировая статистика по играм ещё подгружается в фоне — подождите пару секунд...</div>`;
    } else {
      recWrap.innerHTML = records.map(r => {
        const clr = tierColorForPct(r.topPct);
        const achPill = (r.achLoaded && r.achTotal > 0)
          ? `<span class="gl-rec-ach ${r.isPerfect ? 'perf' : ''}">${r.isPerfect ? '🏆 100%' : '🏅 ' + Math.round(r.achPct) + '%'}</span>`
          : "";
        return `
          <div class="gl-rec" data-appid="${r.g.appid}">
            <img class="gl-rec-img" src="${headerUrl(r.g.appid)}" alt="" onerror="this.style.display='none'">
            ${achPill}
            <span class="gl-rec-badge" style="--r-clr:${clr}">${fmtTopPct(r.topPct)}</span>
            <div class="gl-rec-body">
              <div class="gl-rec-nm">${esc(r.g.shortName)}</div>
              <div class="gl-rec-st">У тебя <b>${r.g.hours.toFixed(1)} ч</b> • медиана ${r.medH.toFixed(1)} ч (${r.mult.toFixed(1)}×)</div>
            </div>
          </div>`;
      }).join("");
      recWrap.querySelectorAll(".gl-rec").forEach(el => {
        el.onclick = () => {
          const gm = games.find(x => x.appid === Number(el.dataset.appid));
          if (gm) openGameModal(gm);
        };
      });
    }

    // 3. Full Per-Game Table
    const q = searchQ.trim().toLowerCase();
    const filtered = analyzed.filter(x => {
      if (onlyPerfect && !x.isPerfect) return false;
      if (!q) return true;
      return x.g.name.toLowerCase().includes(q) || x.g.genre.toLowerCase().includes(q);
    });
    filtered.sort((a, b) => {
      if (sortBy === "topPct") return a.topPct - b.topPct;
      if (sortBy === "achPct") return (b.achPct ?? -1) - (a.achPct ?? -1) || a.topPct - b.topPct;
      if (sortBy === "mult") return b.mult - a.mult;
      if (sortBy === "hours") return b.g.hours - a.g.hours;
      return b.medH - a.medH;
    });

    root.querySelector("#glCountLbl").textContent = `Игр в рейтинге: ${analyzed.length} • С ачивками: ${achGamesCnt}`;
    const listWrap = root.querySelector("#glList");
    if (!filtered.length) {
      listWrap.innerHTML = `<div style="font-size:13px;color:var(--text-sub);padding:12px 4px">Нет игр по текущему фильтру или данные ещё загружаются.</div>`;
      return;
    }

    listWrap.innerHTML = `
      <div class="gl-row head">
        <div>Игра</div>
        <div>У тебя</div>
        <div class="gl-hide-md">Медиана / Ср.</div>
        <div class="gl-hide-sm">Достижения</div>
        <div>Мировой рейтинг</div>
      </div>` + filtered.map(x => {
      const clr = tierColorForPct(x.topPct);
      const beatPct = (100 - x.topPct).toFixed(1);

      let achHtml = `<div class="gl-num-s">...</div>`;
      if (x.achLoaded) {
        if (x.achTotal === 0) {
          achHtml = `<div class="gl-num-s">Нет ачивок</div>`;
        } else if (x.isPerfect) {
          achHtml = `
            <div class="gl-ach-cell">
              <div class="gl-ach-top"><span class="gl-ach-perf">🏆 100%</span><span class="gl-num-s">${x.achUnlocked}/${x.achTotal}</span></div>
              <div class="gl-ach-bar"><div class="gl-ach-fill perf" style="width:100%"></div></div>
            </div>`;
        } else {
          const p = Math.round(x.achPct);
          achHtml = `
            <div class="gl-ach-cell">
              <div class="gl-ach-top"><span>${x.achUnlocked} / ${x.achTotal}</span><span class="gl-num-s">${p}%</span></div>
              <div class="gl-ach-bar"><div class="gl-ach-fill" style="width:${p}%"></div></div>
            </div>`;
        }
      }

      const boostNote = (x.achUsed && x.achUnlocked > 0 && x.topPct < x.hoursOnlyPct - 0.3)
        ? ` • +ачивки`
        : "";

      return `
        <div class="gl-row" data-appid="${x.g.appid}">
          <div class="gl-gcell">
            <img src="${headerUrl(x.g.appid)}" alt="" loading="lazy" onerror="this.style.display='none'">
            <div style="min-width:0">
              <div class="gl-gname">${esc(x.g.shortName)}</div>
              <div class="gl-gown">${x.g.owners ? "Владельцев: " + esc(x.g.owners) : esc(x.g.genre)}</div>
            </div>
          </div>
          <div>
            <div class="gl-num">${x.g.hours.toFixed(1)} ч</div>
            <div class="gl-num-s">${x.mult.toFixed(1)}× медианы</div>
          </div>
          <div class="gl-hide-md">
            <div class="gl-num">${x.medH.toFixed(1)} ч</div>
            <div class="gl-num-s">ср. ${x.avgH.toFixed(1)} ч</div>
          </div>
          <div class="gl-hide-sm">${achHtml}</div>
          <div class="gl-pct-cell">
            <div class="gl-pct-top">
              <span class="gl-pct-tag" style="--p-clr:${clr}">${fmtTopPct(x.topPct)}</span>
              <span style="font-size:10px;color:var(--text-sub)">лучше ${beatPct}%${boostNote}</span>
            </div>
            <div class="gl-pct-bar"><div class="gl-pct-fill" style="--p-clr:${clr};width:${beatPct}%"></div></div>
          </div>
        </div>`;
    }).join("");

    listWrap.querySelectorAll(".gl-row[data-appid]").forEach(el => {
      el.onclick = () => {
        const gm = games.find(x => x.appid === Number(el.dataset.appid));
        if (gm) openGameModal(gm);
      };
    });
  }

  async function scanGlobalGames(root, state, limitGames, showProgress) {
    const mySess = ++loadSess;
    const played = state.games.filter(g => g.mins > 0).slice(0, limitGames);
    const need = played.filter(g => !g.metaDone || !(String(g.appid) in achSumMap));
    if (!need.length) { renderGlobal(root, state); return; }

    const btn = root.querySelector("#glBtnMore");
    const btnStop = root.querySelector("#glBtnStop");
    const box = root.querySelector("#glProg");
    const txt = root.querySelector("#glProgTxt");
    const fill = root.querySelector("#glProgFill");

    if (showProgress) {
      if (btn) btn.disabled = true;
      box.classList.remove("hidden");
      txt.textContent = `Загружаю статистику и достижения: 0 / ${need.length} игр (0%)`;
      fill.style.width = "3%";
    }

    let stopped = false;
    if (showProgress && btnStop) {
      btnStop.onclick = () => {
        stopped = true;
        loadSess++;
        writeAchSumCache(state.steamId, achSumMap);
        box.classList.add("hidden");
        if (btn) btn.disabled = false;
        renderGlobal(root, state);
      };
    }

    let done = 0, cursor = 0;
    async function worker() {
      while (cursor < need.length) {
        if (stopped || mySess !== loadSess || !currentRoot) return;
        const g = need[cursor++];
        const tasks = [];
        if (!g.metaDone) tasks.push(window.SteamHub.api.fetchAppMeta(g.appid));
        if (!(String(g.appid) in achSumMap)) {
          tasks.push(
            window.SteamHub.api.fetchAchievements(state.steamId, g.appid).then(res => {
              achSumMap[String(g.appid)] = [Number(res.unlocked || 0), Number(res.total || 0)];
            })
          );
        }
        await Promise.all(tasks);
        done++;
        if (!stopped && currentRoot && mySess === loadSess) {
          if (showProgress) {
            const pct = Math.round((done / need.length) * 100);
            txt.textContent = `Загружаю статистику и достижения: ${done} / ${need.length} игр (${pct}%)`;
            fill.style.width = `${pct}%`;
          }
          if (done % 6 === 0 || done === need.length) renderGlobal(root, state);
          if (done % 20 === 0) writeAchSumCache(state.steamId, achSumMap);
        }
      }
    }

    await Promise.all([worker(), worker(), worker(), worker()]);
    if (!stopped && currentRoot && mySess === loadSess) {
      writeAchSumCache(state.steamId, achSumMap);
      if (showProgress) {
        box.classList.add("hidden");
        if (btn) btn.disabled = false;
      }
      renderGlobal(root, state);
    }
  }

  window.SteamHub.registerView("global", {
    mount(root, state) {
      ensureStyles();
      currentRoot = root;
      currentState = state;
      achSumMap = readAchSumCache(state.steamId);

      const playedCnt = state.games.filter(g => g.mins > 0).length;
      const { esc } = window.SteamHub.utils;

      root.innerHTML = `
        <div class="gl-wrap">
          <div class="gl-card">
            <div class="gl-top">
              <div>
                <div class="gl-title">🌍 Мировой рейтинг, достижения и активность — ${esc(state.nickname)}</div>
                <div class="gl-sub">Учитывает твои часы против медианы мира (SteamSpy) + процент выбитых достижений в каждой игре</div>
              </div>
              <button type="button" id="glBtnMore" class="gl-btn">🔎 Загрузить статистику и ачивки по всем играм (${playedCnt})</button>
            </div>
            <div id="glProg" class="gl-prog hidden">
              <div class="gl-prog-row">
                <div id="glProgTxt" class="gl-prog-txt">Загрузка...</div>
                <button type="button" id="glBtnStop" class="gl-btn gl-btn-stop" style="padding:4px 10px;font-size:11px">⏹ Стоп (сохранить)</button>
              </div>
              <div class="gl-track"><div id="glProgFill" class="gl-fill"></div></div>
            </div>
          </div>

          <div id="glBenchGrid" class="gl-bench-grid"></div>

          <div class="gl-card">
            <div class="gl-sec-t">// ТВОИ ГЛАВНЫЕ МИРОВЫЕ РЕКОРДЫ (ЧАСЫ + АЧИВКИ)</div>
            <div id="glRecGrid" class="gl-rec-grid"></div>
          </div>

          <div class="gl-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
              <div class="gl-sec-t" style="margin-bottom:0">// РЕЙТИНГ ПО КАЖДОЙ ИГРЕ</div>
              <div id="glCountLbl" style="font-size:11.5px;color:var(--text-sub)"></div>
            </div>
            <div class="gl-toolbar">
              <div class="gl-search"><input id="glSearch" type="text" value="${esc(searchQ)}" placeholder="Поиск игры или жанра..."></div>
              <button type="button" id="glBtnPerf" class="gl-btn ${onlyPerfect ? 'active' : ''}">🏆 Только 100% (0)</button>
              <select id="glSort" class="gl-select">
                <option value="topPct">Сортировка: Лучший мировой % ↑</option>
                <option value="achPct">Сортировка: По % достижений ↓</option>
                <option value="mult">Сортировка: Во сколько раз выше медианы ↓</option>
                <option value="hours">Сортировка: Твои часы ↓</option>
                <option value="medH">Сортировка: Самые долгие игры мира ↓</option>
              </select>
            </div>
            <div id="glList" class="gl-list"></div>
          </div>
        </div>
      `;

      root.querySelector("#glSort").value = sortBy;
      root.querySelector("#glSearch").oninput = e => { searchQ = e.target.value; renderGlobal(root, state); };
      root.querySelector("#glSort").onchange = e => { sortBy = e.target.value; renderGlobal(root, state); };
      root.querySelector("#glBtnPerf").onclick = () => { onlyPerfect = !onlyPerfect; renderGlobal(root, state); };
      root.querySelector("#glBtnMore").onclick = () => scanGlobalGames(root, state, playedCnt, true);

      renderGlobal(root, state);
      // Silently preload achievements for top 25 played games so AGCR & badges appear immediately
      scanGlobalGames(root, state, Math.min(25, playedCnt), false);
    },

    onDataUpdate(state) {
      currentState = state;
      if (currentRoot) renderGlobal(currentRoot, state);
    },
    onThemeChange() {},
    unmount() {
      loadSess++;
      currentRoot = null;
    }
  });
})();
