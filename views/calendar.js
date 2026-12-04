(function () {
  const STYLE_ID = "style-view-calendar";
  const CACHE_PREFIX = "steam_hub_cal_v1_";
  const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

  const CSS = `
  .cal-wrap { display: flex; flex-direction: column; gap: 14px; }
  .cal-card {
    background: rgba(14, 22, 41, 0.90); border: 1.5px solid var(--border);
    border-radius: 16px; padding: 16px 18px; box-shadow: 0 14px 40px rgba(0,0,0,0.42);
  }
  .cal-top {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px;
  }
  .cal-title { font-size: 18px; font-weight: 900; color: var(--text-main); }
  .cal-sub { font-size: 12px; color: var(--text-sub); margin-top: 2px; }
  .cal-controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .cal-btn {
    background: #131D33; border: 1.4px solid #26344F; color: var(--text-main);
    padding: 7px 12px; border-radius: 9px; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: all 0.15s; user-select: none;
  }
  .cal-btn:hover:not(:disabled) { border-color: var(--accent); background: #1A2847; }
  .cal-btn:disabled { opacity: 0.55; cursor: wait; }
  .cal-btn.active { background: rgba(56, 189, 248, 0.18); border-color: var(--accent); color: #fff; }
  .cal-btn-stop { border-color: #F43F5E; color: #FECDD3; }
  .cal-btn-stop:hover:not(:disabled) { background: rgba(244, 63, 94, 0.22); border-color: #F43F5E; }

  .cal-prog { margin-top: 12px; }
  .cal-prog-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 6px; }
  .cal-prog-txt { font-size: 12px; font-weight: 700; color: var(--accent); }
  .cal-track { height: 7px; border-radius: 99px; background: var(--track); overflow: hidden; }
  .cal-fill { height: 100%; width: 0%; background: linear-gradient(90deg, var(--accent), var(--accent2)); transition: width 0.2s ease; }

  .cal-kpis { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; }
  @media (max-width: 1050px) { .cal-kpis { grid-template-columns: repeat(3, 1fr); } }
  @media (max-width: 600px)  { .cal-kpis { grid-template-columns: 1fr; } }
  .cal-kpi {
    background: var(--bg-card); border: 1px solid var(--border);
    border-left: 4px solid var(--k-clr, var(--accent)); border-radius: 12px; padding: 11px 13px;
  }
  .cal-kl { font-size: 10px; font-weight: 800; color: var(--k-clr, var(--accent)); text-transform: uppercase; }
  .cal-kv { font-size: 20px; font-weight: 900; color: var(--text-main); margin: 4px 0 2px; }
  .cal-ks { font-size: 11px; color: var(--text-sub); }

  /* Yearly Timeline Bar Chart */
  .cal-years-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .cal-sec-t { font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.7px; color: var(--accent); }
  .cal-years-bars {
    display: flex; align-items: flex-end; gap: 8px; height: 128px;
    padding: 8px 4px 2px; overflow-x: auto;
  }
  .cal-ycol {
    flex: 1 0 46px; display: flex; flex-direction: column; align-items: center; gap: 5px;
    cursor: pointer; padding: 4px 2px; border-radius: 8px; transition: background 0.15s;
  }
  .cal-ycol:hover { background: rgba(56, 189, 248, 0.10); }
  .cal-ycol.active { background: rgba(56, 189, 248, 0.20); outline: 1.5px solid var(--accent); }
  .cal-ycnt { font-size: 10px; font-weight: 800; color: var(--text-sub); }
  .cal-ybar-wrap { width: 100%; max-width: 34px; height: 74px; display: flex; align-items: flex-end; justify-content: center; }
  .cal-ybar {
    width: 100%; min-height: 4px; border-radius: 5px 5px 2px 2px;
    background: linear-gradient(180deg, #38BDF8, #6366F1); transition: height 0.35s ease;
  }
  .cal-ycol.active .cal-ybar { background: linear-gradient(180deg, #FACC15, #FB923C); }
  .cal-ylbl { font-size: 11px; font-weight: 800; color: var(--text-main); }

  /* GitHub-style Heatmap */
  .cal-hm-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
  .cal-hm-scroll { overflow-x: auto; padding-bottom: 6px; }
  .cal-hm-inner { display: inline-flex; flex-direction: column; gap: 4px; min-width: 780px; }
  .cal-months { display: grid; grid-template-columns: 28px repeat(53, 13px); gap: 3px; font-size: 10px; font-weight: 700; color: var(--text-sub); }
  .cal-hm-body { display: grid; grid-template-columns: 28px repeat(53, 13px); gap: 3px; }
  .cal-wdays { display: grid; grid-template-rows: repeat(7, 13px); gap: 3px; font-size: 9.5px; color: var(--text-dim); align-items: center; }
  .cal-week { display: grid; grid-template-rows: repeat(7, 13px); gap: 3px; }
  .cal-cell {
    width: 13px; height: 13px; border-radius: 3px; background: #162038;
    border: 1px solid rgba(255,255,255,0.04); cursor: pointer; transition: transform 0.1s, border-color 0.1s;
  }
  .cal-cell.out { opacity: 0.12; pointer-events: none; }
  .cal-cell.l1 { background: #1E4E68; }
  .cal-cell.l2 { background: #0284C7; }
  .cal-cell.l3 { background: #38BDF8; }
  .cal-cell.l4 { background: #FACC15; box-shadow: 0 0 6px rgba(250, 204, 21, 0.55); }
  .cal-cell:hover { transform: scale(1.28); z-index: 5; border-color: #fff; }
  .cal-cell.sel { outline: 2px solid #fff; transform: scale(1.22); z-index: 6; }

  .cal-hm-leg { display: flex; align-items: center; gap: 5px; font-size: 11px; color: var(--text-sub); }
  .cal-leg-sq { width: 12px; height: 12px; border-radius: 3px; display: inline-block; }

  /* Bottom Grid: Day Inspector + Year Highlights */
  .cal-bot-grid { display: grid; grid-template-columns: 1.45fr 1fr; gap: 14px; }
  @media (max-width: 900px) { .cal-bot-grid { grid-template-columns: 1fr; } }

  .cal-day-list { display: flex; flex-direction: column; gap: 8px; max-height: 360px; overflow-y: auto; margin-top: 10px; padding-right: 4px; }
  .cal-ev {
    display: flex; align-items: center; gap: 10px; padding: 8px 10px;
    background: var(--bg-card); border: 1px solid var(--border); border-radius: 10px;
    cursor: pointer; transition: border-color 0.15s;
  }
  .cal-ev:hover { border-color: var(--accent); }
  .cal-ev img { width: 64px; height: 32px; border-radius: 6px; object-fit: cover; flex-shrink: 0; background: #090E1A; }
  .cal-ev-ico {
    width: 64px; height: 32px; border-radius: 6px; display: flex; align-items: center; justify-content: center;
    background: rgba(56, 189, 248, 0.14); border: 1px solid var(--accent); font-size: 16px; flex-shrink: 0;
  }
  .cal-ev-info { flex: 1; min-width: 0; }
  .cal-ev-t { font-size: 12.5px; font-weight: 800; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .cal-ev-s { font-size: 11px; color: var(--text-sub); margin-top: 2px; }
  .cal-ev-tm { font-size: 11px; font-weight: 800; color: var(--accent); flex-shrink: 0; }

  .cal-ygames { display: flex; flex-direction: column; gap: 7px; margin-top: 10px; }
  .cal-yg-row {
    display: flex; align-items: center; gap: 9px; padding: 7px 9px;
    background: var(--bg-card); border: 1px solid var(--border); border-radius: 10px; cursor: pointer;
  }
  .cal-yg-row:hover { border-color: var(--accent); }
  .cal-yg-row img { width: 56px; height: 28px; border-radius: 5px; object-fit: cover; flex-shrink: 0; }

  /* CRT Overrides */
  body.theme-crt .cal-card {
    background: rgba(16, 23, 18, 0.94) !important; border-color: #6DF5A4 !important;
    box-shadow: 0 0 22px rgba(109, 245, 164, 0.22);
  }
  body.theme-crt .cal-kpi,
  body.theme-crt .cal-ev,
  body.theme-crt .cal-yg-row { background: #131C16 !important; border-color: #4DBB7A !important; }
  body.theme-crt .cal-btn { background: #101813 !important; border-color: #4DBB7A !important; color: #9EFFC4 !important; font-family: 'Consolas', monospace; }
  body.theme-crt .cal-btn.active { background: rgba(109,245,164,0.22) !important; border-color: #9EFFC4 !important; color: #E8FFF1 !important; }
  body.theme-crt .cal-btn-stop { border-color: #FF8A8A !important; color: #FFD6D6 !important; }
  body.theme-crt .cal-kl { color: #9EFFC4 !important; }
  body.theme-crt .cal-ybar { background: #4DBB7A !important; }
  body.theme-crt .cal-ycol.active .cal-ybar { background: #9EFFC4 !important; box-shadow: 0 0 10px rgba(128,255,178,0.6); }
  body.theme-crt .cal-cell { background: #0E1712; border-color: rgba(109,245,164,0.12); }
  body.theme-crt .cal-cell.l1 { background: #1C422B; }
  body.theme-crt .cal-cell.l2 { background: #2D754A; }
  body.theme-crt .cal-cell.l3 { background: #52C47F; }
  body.theme-crt .cal-cell.l4 { background: #9EFFC4; box-shadow: 0 0 7px rgba(158,255,196,0.75); }
  `;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const MONTHS_RU = ["Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек"];
  let currentRoot = null, currentState = null, scanSession = 0;
  let allEvents = [];
  let badgesInfo = { level: 0, xp: 0, badges: [] };
  let scannedGamesCount = 0;
  let selectedYear = new Date().getFullYear();
  let selectedDateKey = "";

  function toDateKey(unixSec) {
    const d = new Date(unixSec * 1000);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function fmtTime(unixSec) {
    const d = new Date(unixSec * 1000);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function fmtDateRu(unixSec) {
    if (!unixSec) return "Неизвестно";
    const d = new Date(unixSec * 1000);
    return `${d.getDate()} ${MONTHS_RU[d.getMonth()]} ${d.getFullYear()}`;
  }

  function readCalCache(steamId) {
    try {
      const raw = localStorage.getItem(CACHE_PREFIX + steamId);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (Date.now() - (obj._ts || 0) > CACHE_TTL_MS) return null;
      return obj;
    } catch (_) { return null; }
  }

  function writeCalCache(steamId, payload) {
    try {
      localStorage.setItem(CACHE_PREFIX + steamId, JSON.stringify({ ...payload, _ts: Date.now() }));
    } catch (_) {}
  }

  function buildEventsList(state, achMap, bInfo) {
    const evs = [];
    const gameById = new Map((state.games || []).map(g => [g.appid, g]));

    if (state.timecreated > 0) {
      evs.push({
        t: state.timecreated,
        date: toDateKey(state.timecreated),
        type: "created",
        title: "Регистрация аккаунта Steam",
        sub: "День рождения профиля",
        appid: 0,
      });
    }

    (state.games || []).forEach(g => {
      if (g.lastPlayed > 0) {
        evs.push({
          t: g.lastPlayed,
          date: toDateKey(g.lastPlayed),
          type: "session",
          title: g.shortName,
          sub: `Последний запуск (${g.prettyTime})`,
          appid: g.appid,
        });
      }
    });

    Object.entries(achMap || {}).forEach(([appidStr, items]) => {
      const appid = Number(appidStr);
      const gm = gameById.get(appid);
      const gName = gm ? gm.shortName : `App ${appid}`;
      (items || []).forEach(a => {
        if (a.t > 0) {
          evs.push({
            t: a.t,
            date: toDateKey(a.t),
            type: "ach",
            title: a.n,
            sub: `Достижение • ${gName}`,
            appid,
          });
        }
      });
    });

    (bInfo?.badges || []).forEach(b => {
      if (b.t > 0) {
        const gm = b.appid ? gameById.get(b.appid) : null;
        evs.push({
          t: b.t,
          date: toDateKey(b.t),
          type: "badge",
          title: gm ? `Значок: ${gm.shortName} (ур. ${b.lvl})` : `Значок Steam #${b.id} (ур. ${b.lvl})`,
          sub: "Крафт / событие Steam",
          appid: b.appid || 0,
        });
      }
    });

    evs.sort((a, b) => b.t - a.t);
    return evs;
  }

  function computeStreaks(dayCounts) {
    const keys = Object.keys(dayCounts).sort();
    if (!keys.length) return { maxStreak: 0, bestDay: null, bestCount: 0 };
    let bestDay = keys[0], bestCount = dayCounts[keys[0]];
    let maxStreak = 1, curStreak = 1;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (dayCounts[k] > bestCount) { bestCount = dayCounts[k]; bestDay = k; }
      if (i > 0) {
        const prev = new Date(keys[i - 1] + "T00:00:00Z").getTime();
        const curr = new Date(k + "T00:00:00Z").getTime();
        if (Math.round((curr - prev) / 86400000) === 1) {
          curStreak++;
          if (curStreak > maxStreak) maxStreak = curStreak;
        } else {
          curStreak = 1;
        }
      }
    }
    return { maxStreak, bestDay, bestCount };
  }

  function renderCalendarUI(root, state) {
    const { esc, headerUrl } = window.SteamHub.utils;
    const { openGameModal } = window.SteamHub.ui;
    const gameById = new Map(state.games.map(g => [g.appid, g]));

    const dayMap = new Map();
    const yearCounts = new Map();
    let achTotal = 0;

    allEvents.forEach(ev => {
      if (ev.type === "ach") achTotal++;
      if (!dayMap.has(ev.date)) dayMap.set(ev.date, []);
      dayMap.get(ev.date).push(ev);
      const y = Number(ev.date.slice(0, 4));
      yearCounts.set(y, (yearCounts.get(y) || 0) + 1);
    });

    const dayCountsObj = {};
    dayMap.forEach((arr, k) => { dayCountsObj[k] = arr.length; });
    const { maxStreak, bestDay, bestCount } = computeStreaks(dayCountsObj);

    const curYear = new Date().getFullYear();
    const minEvYear = yearCounts.size ? Math.min(...yearCounts.keys()) : curYear;
    const startYear = state.timecreated > 0
      ? Math.min(new Date(state.timecreated * 1000).getFullYear(), minEvYear)
      : minEvYear;
    if (selectedYear < startYear || selectedYear > curYear) selectedYear = curYear;

    // 1. KPIs
    const ageYears = state.timecreated > 0
      ? ((Date.now() / 1000 - state.timecreated) / (365.25 * 86400)).toFixed(1)
      : "—";
    const kpiHtml = [
      { l: "РЕГИСТРАЦИЯ",    v: state.timecreated ? fmtDateRu(state.timecreated) : "Скрыта", s: state.timecreated ? `Аккаунту ${ageYears} лет` : "Откройте профиль в Steam", c: "#38BDF8" },
      { l: "ВСЕГО СОБЫТИЙ",  v: `${allEvents.length}`, s: `Ачивок: ${achTotal} • Значков: ${badgesInfo.badges.length}`, c: "#A855F7" },
      { l: "АКТИВНЫХ ДНЕЙ",  v: `${dayMap.size}`, s: `Просканировано игр: ${scannedGamesCount}`, c: "#34D399" },
      { l: "РЕКОРДНЫЙ ДЕНЬ", v: bestDay ? `${bestCount} соб.` : "—", s: bestDay ? bestDay : "Нет данных", c: "#FACC15" },
      { l: "МАКС. СЕРИЯ",    v: `${maxStreak} дн.`, s: badgesInfo.level ? `Уровень Steam: ${badgesInfo.level}` : "Дней активности подряд", c: "#F43F5E" },
    ].map(k => `
      <div class="cal-kpi" style="--k-clr:${k.c}">
        <div class="cal-kl">${k.l}</div><div class="cal-kv">${esc(k.v)}</div><div class="cal-ks">${esc(k.s)}</div>
      </div>`).join("");
    root.querySelector("#calKpis").innerHTML = kpiHtml;

    // 2. Yearly Bar Chart
    const years = [];
    for (let y = startYear; y <= curYear; y++) years.push(y);
    const maxYC = Math.max(...years.map(y => yearCounts.get(y) || 0), 1);
    const ybWrap = root.querySelector("#calYearBars");
    ybWrap.innerHTML = "";
    years.forEach(y => {
      const cnt = yearCounts.get(y) || 0;
      const pct = Math.max(5, Math.round((cnt / maxYC) * 100));
      const col = document.createElement("div");
      col.className = "cal-ycol" + (y === selectedYear ? " active" : "");
      col.innerHTML = `<div class="cal-ycnt">${cnt}</div><div class="cal-ybar-wrap"><div class="cal-ybar" style="height:${cnt ? pct : 4}%"></div></div><div class="cal-ylbl">${y}</div>`;
      col.onclick = () => {
        selectedYear = y;
        selectedDateKey = "";
        renderCalendarUI(root, state);
      };
      ybWrap.appendChild(col);
    });

    // 3. GitHub-style Heatmap for selectedYear
    const yearEvCount = yearCounts.get(selectedYear) || 0;
    root.querySelector("#calHmTitle").textContent = `ТЕПЛОВАЯ КАРТА АКТИВНОСТИ — ${selectedYear} ГОД (${yearEvCount} событий)`;

    const jan1 = new Date(selectedYear, 0, 1);
    const dec31 = new Date(selectedYear, 11, 31);
    const startOffset = (jan1.getDay() + 6) % 7; // Monday = 0
    const gridStart = new Date(selectedYear, 0, 1 - startOffset);

    const monthsRow = root.querySelector("#calMonths");
    const hmBody = root.querySelector("#calHmBody");
    monthsRow.innerHTML = `<span></span>`;
    hmBody.innerHTML = `<div class="cal-wdays"><span>Пн</span><span></span><span>Ср</span><span></span><span>Пт</span><span></span><span>Вс</span></div>`;

    let lastMonth = -1;
    const yearDays = [];
    for (let w = 0; w < 53; w++) {
      const weekStart = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + w * 7);
      const mSpan = document.createElement("span");
      if (weekStart.getFullYear() === selectedYear && weekStart.getMonth() !== lastMonth) {
        mSpan.textContent = MONTHS_RU[weekStart.getMonth()];
        lastMonth = weekStart.getMonth();
      }
      monthsRow.appendChild(mSpan);

      const wkCol = document.createElement("div");
      wkCol.className = "cal-week";
      for (let d = 0; d < 7; d++) {
        const cur = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + w * 7 + d);
        const inYear = cur.getFullYear() === selectedYear && cur <= dec31;
        const dk = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
        const cnt = inYear ? (dayCountsObj[dk] || 0) : 0;
        if (inYear && cnt > 0) yearDays.push({ dk, cnt });

        let lvl = "";
        if (cnt >= 10) lvl = "l4";
        else if (cnt >= 5) lvl = "l3";
        else if (cnt >= 2) lvl = "l2";
        else if (cnt >= 1) lvl = "l1";

        const cell = document.createElement("div");
        cell.className = `cal-cell ${inYear ? lvl : "out"}` + (dk === selectedDateKey ? " sel" : "");
        if (inYear) {
          cell.title = `${dk}: ${cnt} событий`;
          cell.onclick = () => {
            selectedDateKey = dk;
            root.querySelectorAll(".cal-cell.sel").forEach(c => c.classList.remove("sel"));
            cell.classList.add("sel");
            renderDayDetails(root, dk, dayMap.get(dk) || [], gameById, openGameModal);
          };
        }
        wkCol.appendChild(cell);
      }
      hmBody.appendChild(wkCol);
    }

    // Auto-select most recent active day in selectedYear if none selected
    if (!selectedDateKey && yearDays.length) {
      selectedDateKey = yearDays[yearDays.length - 1].dk;
    }
    renderDayDetails(root, selectedDateKey, dayMap.get(selectedDateKey) || [], gameById, openGameModal);

    // 4. Year Highlights
    const yGameCounts = new Map();
    allEvents.forEach(ev => {
      if (Number(ev.date.slice(0, 4)) === selectedYear && ev.appid > 0) {
        yGameCounts.set(ev.appid, (yGameCounts.get(ev.appid) || 0) + 1);
      }
    });
    const topYGames = Array.from(yGameCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const ygWrap = root.querySelector("#calYearGames");
    root.querySelector("#calYgTitle").textContent = `ГЛАВНЫЕ ИГРЫ ${selectedYear} ГОДА`;
    if (!topYGames.length) {
      ygWrap.innerHTML = `<div style="font-size:12.5px;color:var(--text-sub);padding:8px 0">За ${selectedYear} год не найдено отметок достижений или запусков.</div>`;
    } else {
      ygWrap.innerHTML = topYGames.map(([aid, cnt]) => {
        const gm = gameById.get(aid);
        const nm = gm ? gm.shortName : `App ${aid}`;
        return `
          <div class="cal-yg-row" data-appid="${aid}">
            <img src="${headerUrl(aid)}" alt="" onerror="this.style.display='none'">
            <div class="cal-ev-info">
              <div class="cal-ev-t">${esc(nm)}</div>
              <div class="cal-ev-s">${gm ? gm.prettyTime + " всего" : "Игра Steam"}</div>
            </div>
            <div class="cal-ev-tm">${cnt} соб.</div>
          </div>`;
      }).join("");
      ygWrap.querySelectorAll(".cal-yg-row").forEach(el => {
        el.onclick = () => {
          const gm = gameById.get(Number(el.dataset.appid));
          if (gm) openGameModal(gm);
        };
      });
    }
  }

  function renderDayDetails(root, dateKey, list, gameById, openGameModal) {
    const { esc, headerUrl } = window.SteamHub.utils;
    root.querySelector("#calDayTitle").textContent = dateKey
      ? `СОБЫТИЯ ЗА ${dateKey} (${list.length})`
      : "ВЫБЕРИТЕ ДЕНЬ НА КАЛЕНДАРЕ";
    const wrap = root.querySelector("#calDayList");
    if (!list.length) {
      wrap.innerHTML = `<div style="font-size:12.5px;color:var(--text-sub);padding:10px 0">В этот день не зафиксировано достижений, значков или запусков. Кликните на любую подсвеченную клетку выше.</div>`;
      return;
    }
    wrap.innerHTML = list.map(ev => {
      const ico = ev.type === "created" ? "🎂" : (ev.type === "badge" ? "🏅" : "🏆");
      const thumb = ev.appid > 0
        ? `<img src="${headerUrl(ev.appid)}" alt="" onerror="this.style.display='none'">`
        : `<div class="cal-ev-ico">${ico}</div>`;
      return `
        <div class="cal-ev" data-appid="${ev.appid}">
          ${thumb}
          <div class="cal-ev-info">
            <div class="cal-ev-t">${esc(ev.title)}</div>
            <div class="cal-ev-s">${esc(ev.sub)}</div>
          </div>
          <div class="cal-ev-tm">${fmtTime(ev.t)}</div>
        </div>`;
    }).join("");
    wrap.querySelectorAll(".cal-ev").forEach(el => {
      el.onclick = () => {
        const gm = gameById.get(Number(el.dataset.appid));
        if (gm) openGameModal(gm);
      };
    });
  }

  async function scanHistory(root, state, limitGames, forceRefresh) {
    const mySess = ++scanSession;
    const progBox = root.querySelector("#calProg");
    const progTxt = root.querySelector("#calProgTxt");
    const progFill = root.querySelector("#calProgFill");
    const btnMore = root.querySelector("#calBtnMore");
    const btnRef = root.querySelector("#calBtnRef");
    const btnStop = root.querySelector("#calBtnStop");
    if (btnMore) btnMore.disabled = true;
    if (btnRef) btnRef.disabled = true;

    const cached = !forceRefresh ? readCalCache(state.steamId) : null;
    if (cached && cached.scanned >= limitGames) {
      badgesInfo = cached.badgesInfo || { level: 0, xp: 0, badges: [] };
      scannedGamesCount = cached.scanned;
      allEvents = buildEventsList(state, cached.achMap || {}, badgesInfo);
      progBox.classList.add("hidden");
      renderCalendarUI(root, state);
      if (btnMore) btnMore.disabled = false;
      if (btnRef) btnRef.disabled = false;
      return;
    }

    const achMap = cached && !forceRefresh ? { ...(cached.achMap || {}) } : {};
    const played = state.games.filter(g => g.mins > 0).slice(0, limitGames);
    const toFetch = played.filter(g => !(String(g.appid) in achMap));

    progBox.classList.remove("hidden");
    progTxt.textContent = "Загружаю значки и историю достижений из Steam Web API...";
    progFill.style.width = "4%";

    let stopped = false;
    if (btnStop) {
      btnStop.onclick = () => {
        stopped = true;
        scanSession++;
        scannedGamesCount = Object.keys(achMap).length;
        allEvents = buildEventsList(state, achMap, badgesInfo);
        writeCalCache(state.steamId, { achMap, badgesInfo, scanned: scannedGamesCount });
        progBox.classList.add("hidden");
        renderCalendarUI(root, state);
        if (btnMore) btnMore.disabled = false;
        if (btnRef) btnRef.disabled = false;
      };
    }

    badgesInfo = await window.SteamHub.api.fetchBadges(state.steamId);
    if (stopped || mySess !== scanSession || !currentRoot) return;

    let done = played.length - toFetch.length;
    let cursor = 0;
    const total = Math.max(played.length, 1);

    async function worker() {
      while (cursor < toFetch.length) {
        if (stopped || mySess !== scanSession || !currentRoot) return;
        const g = toFetch[cursor++];
        const res = await window.SteamHub.api.fetchAchievements(state.steamId, g.appid);
        achMap[String(g.appid)] = Array.isArray(res.items) ? res.items : [];
        done++;
        if (!stopped && currentRoot && mySess === scanSession) {
          const pct = Math.round((done / total) * 100);
          progTxt.textContent = `Сканирую историю достижений: ${done} / ${total} игр (${pct}%)`;
          progFill.style.width = `${pct}%`;
          if (done % 10 === 0 || done === total) {
            scannedGamesCount = done;
            allEvents = buildEventsList(state, achMap, badgesInfo);
            renderCalendarUI(root, state);
          }
          if (done % 25 === 0) {
            writeCalCache(state.steamId, { achMap, badgesInfo, scanned: done });
          }
        }
      }
    }

    await Promise.all([worker(), worker(), worker(), worker()]);
    if (stopped || mySess !== scanSession || !currentRoot) return;

    scannedGamesCount = played.length;
    allEvents = buildEventsList(state, achMap, badgesInfo);
    writeCalCache(state.steamId, { achMap, badgesInfo, scanned: scannedGamesCount });
    progBox.classList.add("hidden");
    renderCalendarUI(root, state);
    if (btnMore) btnMore.disabled = false;
    if (btnRef) btnRef.disabled = false;
  }

  window.SteamHub.registerView("calendar", {
    mount(root, state) {
      ensureStyles();
      currentRoot = root;
      currentState = state;
      selectedYear = new Date().getFullYear();
      selectedDateKey = "";

      const playedCnt = state.games.filter(g => g.mins > 0).length;
      const { esc } = window.SteamHub.utils;

      root.innerHTML = `
        <div class="cal-wrap">
          <div class="cal-card">
            <div class="cal-top">
              <div>
                <div class="cal-title">📅 Календарь истории Steam — ${esc(state.nickname)}</div>
                <div class="cal-sub">Восстановлен по реальным временным меткам Steam Web API: ачивки, значки, запуски и дата регистрации</div>
              </div>
              <div class="cal-controls">
                <button type="button" id="calBtnMore" class="cal-btn">🔎 Сканировать все игры (${playedCnt})</button>
                <button type="button" id="calBtnRef" class="cal-btn">↺ Обновить кэш</button>
              </div>
            </div>
            <div id="calProg" class="cal-prog hidden">
              <div class="cal-prog-row">
                <div id="calProgTxt" class="cal-prog-txt">Подготовка...</div>
                <button type="button" id="calBtnStop" class="cal-btn cal-btn-stop" style="padding:4px 10px;font-size:11px">⏹ Стоп (сохранить)</button>
              </div>
              <div class="cal-track"><div id="calProgFill" class="cal-fill"></div></div>
            </div>
          </div>

          <div id="calKpis" class="cal-kpis"></div>

          <div class="cal-card">
            <div class="cal-years-head">
              <div class="cal-sec-t">// АКТИВНОСТЬ ПО ГОДАМ (КЛИКНИТЕ НА ГОД)</div>
              <div style="font-size:11px;color:var(--text-sub)">Всего запущенных игр: ${playedCnt}</div>
            </div>
            <div id="calYearBars" class="cal-years-bars"></div>
          </div>

          <div class="cal-card">
            <div class="cal-hm-head">
              <div id="calHmTitle" class="cal-sec-t">// ТЕПЛОВАЯ КАРТА</div>
              <div class="cal-hm-leg">
                <span>Меньше</span>
                <span class="cal-leg-sq cal-cell"></span>
                <span class="cal-leg-sq cal-cell l1"></span>
                <span class="cal-leg-sq cal-cell l2"></span>
                <span class="cal-leg-sq cal-cell l3"></span>
                <span class="cal-leg-sq cal-cell l4"></span>
                <span>Больше</span>
              </div>
            </div>
            <div class="cal-hm-scroll">
              <div class="cal-hm-inner">
                <div id="calMonths" class="cal-months"></div>
                <div id="calHmBody" class="cal-hm-body"></div>
              </div>
            </div>
          </div>

          <div class="cal-bot-grid">
            <div class="cal-card">
              <div id="calDayTitle" class="cal-sec-t">// СОБЫТИЯ ДНЯ</div>
              <div id="calDayList" class="cal-day-list"></div>
            </div>
            <div class="cal-card">
              <div id="calYgTitle" class="cal-sec-t">// ГЛАВНЫЕ ИГРЫ ГОДА</div>
              <div id="calYearGames" class="cal-ygames"></div>
            </div>
          </div>
        </div>
      `;

      root.querySelector("#calBtnMore").onclick = () => scanHistory(root, state, playedCnt, false);
      root.querySelector("#calBtnRef").onclick = () => scanHistory(root, state, Math.min(50, playedCnt), true);

      // Instant initial render from profile data, then background scan of top 50 games
      allEvents = buildEventsList(state, {}, { level: 0, xp: 0, badges: [] });
      renderCalendarUI(root, state);
      scanHistory(root, state, Math.min(50, playedCnt), false);
    },

    onDataUpdate(state) {
      currentState = state;
      if (currentRoot) renderCalendarUI(currentRoot, state);
    },

    onThemeChange() {},
    unmount() {
      scanSession++;
      currentRoot = null;
    }
  });
})();
