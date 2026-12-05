import "./style.css";
import { hubClient, type BadgesApiResponse } from "../../api/hubClient.js";
import { idbGet, idbSet } from "../../storage/idbCache.js";
import type { AppState, ClientGame } from "../../store/appStore.js";
import { openGameModal } from "../../ui/modal.js";
import { esc, headerUrl } from "../../utils/format.js";
import type { ViewModule } from "../types.js";

interface CalendarEvent {
  t: number;
  date: string;
  type: "created" | "session" | "ach" | "badge";
  title: string;
  sub: string;
  appid: number;
}

interface CalCachePayload {
  achMap: Record<string, Array<{ t: number; n: string }>>;
  badgesInfo: BadgesApiResponse;
  scanned: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MONTHS_RU = ["Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек"] as const;

let currentRoot: HTMLElement | null = null;
let scanSession = 0;
let allEvents: CalendarEvent[] = [];
let badgesInfo: BadgesApiResponse = { level: 0, xp: 0, badges: [] };
let scannedGamesCount = 0;
let selectedYear = new Date().getFullYear();
let selectedDateKey = "";

function toDateKey(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function fmtTime(unixSec: number): string {
  const d = new Date(unixSec * 1000);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function fmtDateRu(unixSec: number): string {
  if (!unixSec) return "Неизвестно";
  const d = new Date(unixSec * 1000);
  return `${d.getDate()} ${MONTHS_RU[d.getMonth()] ?? ""} ${d.getFullYear()}`;
}

function buildEventsList(
  state: AppState,
  achMap: Record<string, Array<{ t: number; n: string }>>,
  bInfo: BadgesApiResponse,
): CalendarEvent[] {
  const evs: CalendarEvent[] = [];
  const gameById = new Map(state.games.map((g) => [g.appid, g]));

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

  for (const g of state.games) {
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
  }

  for (const [appidStr, items] of Object.entries(achMap)) {
    const appid = Number(appidStr);
    const gm = gameById.get(appid);
    const gName = gm ? gm.shortName : `App ${appid}`;
    for (const a of items) {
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
    }
  }

  for (const b of bInfo.badges) {
    if (b.t > 0) {
      const gm = b.appid ? gameById.get(b.appid) : undefined;
      evs.push({
        t: b.t,
        date: toDateKey(b.t),
        type: "badge",
        title: gm ? `Значок: ${gm.shortName} (ур. ${b.lvl})` : `Значок Steam #${b.id} (ур. ${b.lvl})`,
        sub: "Крафт / событие Steam",
        appid: b.appid || 0,
      });
    }
  }

  evs.sort((a, b) => b.t - a.t);
  return evs;
}

function computeStreaks(dayCounts: Record<string, number>) {
  const keys = Object.keys(dayCounts).sort();
  if (keys.length === 0) return { maxStreak: 0, bestDay: null as string | null, bestCount: 0 };
  let bestDay = keys[0]!;
  let bestCount = dayCounts[bestDay] ?? 0;
  let maxStreak = 1;
  let curStreak = 1;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i]!;
    const cnt = dayCounts[k] ?? 0;
    if (cnt > bestCount) {
      bestCount = cnt;
      bestDay = k;
    }
    if (i > 0) {
      const prev = new Date(`${keys[i - 1]}T00:00:00Z`).getTime();
      const curr = new Date(`${k}T00:00:00Z`).getTime();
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

function renderDayDetails(
  root: HTMLElement,
  dateKey: string,
  list: CalendarEvent[],
  gameById: Map<number, ClientGame>,
): void {
  const titleEl = root.querySelector("#calDayTitle");
  if (titleEl) {
    titleEl.textContent = dateKey ? `СОБЫТИЯ ЗА ${dateKey} (${list.length})` : "ВЫБЕРИТЕ ДЕНЬ НА КАЛЕНДАРЕ";
  }
  const wrap = root.querySelector("#calDayList");
  if (!wrap) return;

  if (list.length === 0) {
    wrap.innerHTML = `<div style="font-size:12.5px;color:var(--text-sub);padding:10px 0">В этот день не зафиксировано достижений, значков или запусков. Кликните на любую подсвеченную клетку выше.</div>`;
    return;
  }

  wrap.innerHTML = list
    .map((ev) => {
      const ico = ev.type === "created" ? "🎂" : ev.type === "badge" ? "🏅" : "🏆";
      const thumb =
        ev.appid > 0 ? `<img src="${headerUrl(ev.appid)}" alt="">` : `<div class="cal-ev-ico">${ico}</div>`;
      return `
      <div class="cal-ev" data-appid="${ev.appid}">
        ${thumb}
        <div class="cal-ev-info">
          <div class="cal-ev-t">${esc(ev.title)}</div>
          <div class="cal-ev-s">${esc(ev.sub)}</div>
        </div>
        <div class="cal-ev-tm">${fmtTime(ev.t)}</div>
      </div>`;
    })
    .join("");

  wrap.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    img.addEventListener("error", () => { img.style.display = "none"; });
  });
  wrap.querySelectorAll<HTMLElement>(".cal-ev").forEach((el) => {
    el.addEventListener("click", () => {
      const gm = gameById.get(Number(el.dataset.appid));
      if (gm) openGameModal(gm);
    });
  });
}

function renderCalendarUI(root: HTMLElement, state: AppState): void {
  const gameById = new Map(state.games.map((g) => [g.appid, g]));
  const dayMap = new Map<string, CalendarEvent[]>();
  const yearCounts = new Map<number, number>();
  let achTotal = 0;

  for (const ev of allEvents) {
    if (ev.type === "ach") achTotal++;
    const arr = dayMap.get(ev.date) ?? [];
    arr.push(ev);
    dayMap.set(ev.date, arr);
    const y = Number(ev.date.slice(0, 4));
    yearCounts.set(y, (yearCounts.get(y) ?? 0) + 1);
  }

  const dayCountsObj: Record<string, number> = {};
  dayMap.forEach((arr, k) => { dayCountsObj[k] = arr.length; });
  const { maxStreak, bestDay, bestCount } = computeStreaks(dayCountsObj);

  const curYear = new Date().getFullYear();
  const minEvYear = yearCounts.size > 0 ? Math.min(...yearCounts.keys()) : curYear;
  const startYear =
    state.timecreated > 0
      ? Math.min(new Date(state.timecreated * 1000).getFullYear(), minEvYear)
      : minEvYear;
  if (selectedYear < startYear || selectedYear > curYear) selectedYear = curYear;

  const ageYears =
    state.timecreated > 0 ? ((Date.now() / 1000 - state.timecreated) / (365.25 * 86400)).toFixed(1) : "—";
  const kpisEl = root.querySelector("#calKpis");
  if (kpisEl) {
    kpisEl.innerHTML = [
      { l: "РЕГИСТРАЦИЯ", v: state.timecreated ? fmtDateRu(state.timecreated) : "Скрыта", s: state.timecreated ? `Аккаунту ${ageYears} лет` : "Откройте профиль в Steam", c: "#38BDF8" },
      { l: "ВСЕГО СОБЫТИЙ", v: `${allEvents.length}`, s: `Ачивок: ${achTotal} • Значков: ${badgesInfo.badges.length}`, c: "#A855F7" },
      { l: "АКТИВНЫХ ДНЕЙ", v: `${dayMap.size}`, s: `Просканировано игр: ${scannedGamesCount}`, c: "#34D399" },
      { l: "РЕКОРДНЫЙ ДЕНЬ", v: bestDay ? `${bestCount} соб.` : "—", s: bestDay ?? "Нет данных", c: "#FACC15" },
      { l: "МАКС. СЕРИЯ", v: `${maxStreak} дн.`, s: badgesInfo.level ? `Уровень Steam: ${badgesInfo.level}` : "Дней активности подряд", c: "#F43F5E" },
    ]
      .map((k) => `<div class="cal-kpi" style="--k-clr:${k.c}"><div class="cal-kl">${k.l}</div><div class="cal-kv">${esc(k.v)}</div><div class="cal-ks">${esc(k.s)}</div></div>`)
      .join("");
  }

  const years: number[] = [];
  for (let y = startYear; y <= curYear; y++) years.push(y);
  const maxYC = Math.max(...years.map((y) => yearCounts.get(y) ?? 0), 1);
  const ybWrap = root.querySelector("#calYearBars");
  if (ybWrap) {
    ybWrap.innerHTML = "";
    for (const y of years) {
      const cnt = yearCounts.get(y) ?? 0;
      const pct = Math.max(5, Math.round((cnt / maxYC) * 100));
      const col = document.createElement("div");
      col.className = "cal-ycol" + (y === selectedYear ? " active" : "");
      col.innerHTML = `<div class="cal-ycnt">${cnt}</div><div class="cal-ybar-wrap"><div class="cal-ybar" style="height:${cnt ? pct : 4}%"></div></div><div class="cal-ylbl">${y}</div>`;
      col.addEventListener("click", () => {
        selectedYear = y;
        selectedDateKey = "";
        renderCalendarUI(root, state);
      });
      ybWrap.appendChild(col);
    }
  }

  const yearEvCount = yearCounts.get(selectedYear) ?? 0;
  const hmTitle = root.querySelector("#calHmTitle");
  if (hmTitle) hmTitle.textContent = `ТЕПЛОВАЯ КАРТА АКТИВНОСТИ — ${selectedYear} ГОД (${yearEvCount} событий)`;

  const jan1 = new Date(selectedYear, 0, 1);
  const dec31 = new Date(selectedYear, 11, 31);
  const startOffset = (jan1.getDay() + 6) % 7;
  const gridStart = new Date(selectedYear, 0, 1 - startOffset);

  const monthsRow = root.querySelector("#calMonths");
  const hmBody = root.querySelector("#calHmBody");
  const yearDays: Array<{ dk: string; cnt: number }> = [];
  if (monthsRow && hmBody) {
    monthsRow.innerHTML = `<span></span>`;
    hmBody.innerHTML = `<div class="cal-wdays"><span>Пн</span><span></span><span>Ср</span><span></span><span>Пт</span><span></span><span>Вс</span></div>`;

    let lastMonth = -1;
    for (let w = 0; w < 53; w++) {
      const weekStart = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + w * 7);
      const mSpan = document.createElement("span");
      if (weekStart.getFullYear() === selectedYear && weekStart.getMonth() !== lastMonth) {
        mSpan.textContent = MONTHS_RU[weekStart.getMonth()] ?? "";
        lastMonth = weekStart.getMonth();
      }
      monthsRow.appendChild(mSpan);

      const wkCol = document.createElement("div");
      wkCol.className = "cal-week";
      for (let d = 0; d < 7; d++) {
        const cur = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + w * 7 + d);
        const inYear = cur.getFullYear() === selectedYear && cur <= dec31;
        const dk = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`;
        const cnt = inYear ? (dayCountsObj[dk] ?? 0) : 0;
        if (inYear && cnt > 0) yearDays.push({ dk, cnt });

        const lvl = cnt >= 10 ? "l4" : cnt >= 5 ? "l3" : cnt >= 2 ? "l2" : cnt >= 1 ? "l1" : "";
        const cell = document.createElement("div");
        cell.className = `cal-cell ${inYear ? lvl : "out"}${dk === selectedDateKey ? " sel" : ""}`;
        if (inYear) {
          cell.title = `${dk}: ${cnt} событий`;
          cell.addEventListener("click", () => {
            selectedDateKey = dk;
            root.querySelectorAll(".cal-cell.sel").forEach((c) => c.classList.remove("sel"));
            cell.classList.add("sel");
            renderDayDetails(root, dk, dayMap.get(dk) ?? [], gameById);
          });
        }
        wkCol.appendChild(cell);
      }
      hmBody.appendChild(wkCol);
    }
  }

  if (!selectedDateKey && yearDays.length > 0) {
    selectedDateKey = yearDays[yearDays.length - 1]!.dk;
  }
  renderDayDetails(root, selectedDateKey, dayMap.get(selectedDateKey) ?? [], gameById);

  const yGameCounts = new Map<number, number>();
  for (const ev of allEvents) {
    if (Number(ev.date.slice(0, 4)) === selectedYear && ev.appid > 0) {
      yGameCounts.set(ev.appid, (yGameCounts.get(ev.appid) ?? 0) + 1);
    }
  }
  const topYGames = Array.from(yGameCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const ygTitle = root.querySelector("#calYgTitle");
  const ygWrap = root.querySelector("#calYearGames");
  if (ygTitle) ygTitle.textContent = `ГЛАВНЫЕ ИГРЫ ${selectedYear} ГОДА`;
  if (ygWrap) {
    if (topYGames.length === 0) {
      ygWrap.innerHTML = `<div style="font-size:12.5px;color:var(--text-sub);padding:8px 0">За ${selectedYear} год не найдено отметок достижений или запусков.</div>`;
    } else {
      ygWrap.innerHTML = topYGames
        .map(([aid, cnt]) => {
          const gm = gameById.get(aid);
          const nm = gm ? gm.shortName : `App ${aid}`;
          return `
          <div class="cal-yg-row" data-appid="${aid}">
            <img src="${headerUrl(aid)}" alt="">
            <div class="cal-ev-info">
              <div class="cal-ev-t">${esc(nm)}</div>
              <div class="cal-ev-s">${gm ? `${esc(gm.prettyTime)} всего` : "Игра Steam"}</div>
            </div>
            <div class="cal-ev-tm">${cnt} соб.</div>
          </div>`;
        })
        .join("");
      ygWrap.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
        img.addEventListener("error", () => { img.style.display = "none"; });
      });
      ygWrap.querySelectorAll<HTMLElement>(".cal-yg-row").forEach((el) => {
        el.addEventListener("click", () => {
          const gm = gameById.get(Number(el.dataset.appid));
          if (gm) openGameModal(gm);
        });
      });
    }
  }
}

async function scanHistory(
  root: HTMLElement,
  state: AppState,
  limitGames: number,
  forceRefresh: boolean,
): Promise<void> {
  const mySess = ++scanSession;
  const progBox = root.querySelector("#calProg");
  const progTxt = root.querySelector("#calProgTxt");
  const progFill = root.querySelector<HTMLElement>("#calProgFill");
  const btnMore = root.querySelector<HTMLButtonElement>("#calBtnMore");
  const btnRef = root.querySelector<HTMLButtonElement>("#calBtnRef");
  const btnStop = root.querySelector<HTMLButtonElement>("#calBtnStop");
  if (btnMore) btnMore.disabled = true;
  if (btnRef) btnRef.disabled = true;

  const cacheKey = `cal_v2:${state.steamId}`;
  const cached = !forceRefresh ? await idbGet<CalCachePayload>(cacheKey) : null;
  if (mySess !== scanSession || currentRoot !== root) return;

  if (cached && cached.scanned >= limitGames) {
    badgesInfo = cached.badgesInfo;
    scannedGamesCount = cached.scanned;
    allEvents = buildEventsList(state, cached.achMap, badgesInfo);
    progBox?.classList.add("hidden");
    renderCalendarUI(root, state);
    if (btnMore) btnMore.disabled = false;
    if (btnRef) btnRef.disabled = false;
    return;
  }

  const achMap: Record<string, Array<{ t: number; n: string }>> =
    cached && !forceRefresh ? { ...cached.achMap } : {};
  const played = state.games.filter((g) => g.mins > 0).slice(0, limitGames);
  const toFetch = played.filter((g) => !(String(g.appid) in achMap));

  progBox?.classList.remove("hidden");
  if (progTxt) progTxt.textContent = "Загружаю значки и историю достижений...";
  if (progFill) progFill.style.width = "4%";

  let stopped = false;
  if (btnStop) {
    btnStop.onclick = () => {
      stopped = true;
      scanSession++;
      scannedGamesCount = Object.keys(achMap).length;
      allEvents = buildEventsList(state, achMap, badgesInfo);
      void idbSet(cacheKey, { achMap, badgesInfo, scanned: scannedGamesCount }, CACHE_TTL_MS);
      progBox?.classList.add("hidden");
      renderCalendarUI(root, state);
      if (btnMore) btnMore.disabled = false;
      if (btnRef) btnRef.disabled = false;
    };
  }

  try {
    badgesInfo = await hubClient.fetchBadges(state.steamId);
  } catch {
    badgesInfo = { level: 0, xp: 0, badges: [] };
  }
  if (stopped || mySess !== scanSession || currentRoot !== root) return;

  let done = played.length - toFetch.length;
  let cursor = 0;
  const total = Math.max(played.length, 1);

  async function worker(): Promise<void> {
    while (cursor < toFetch.length) {
      if (stopped || mySess !== scanSession || currentRoot !== root) return;
      const g = toFetch[cursor++];
      if (!g) break;
      try {
        const res = await hubClient.fetchAchievements(state.steamId, g.appid);
        achMap[String(g.appid)] = res.items;
      } catch {
        achMap[String(g.appid)] = [];
      }
      done++;
      if (!stopped && currentRoot === root && mySess === scanSession) {
        const pct = Math.round((done / total) * 100);
        if (progTxt) progTxt.textContent = `Сканирую историю достижений: ${done} / ${total} игр (${pct}%)`;
        if (progFill) progFill.style.width = `${pct}%`;
        if (done % 10 === 0 || done === total) {
          scannedGamesCount = done;
          allEvents = buildEventsList(state, achMap, badgesInfo);
          renderCalendarUI(root, state);
        }
        if (done % 20 === 0) {
          void idbSet(cacheKey, { achMap, badgesInfo, scanned: done }, CACHE_TTL_MS);
        }
      }
    }
  }

  await Promise.all([worker(), worker()]);
  if (stopped || mySess !== scanSession || currentRoot !== root) return;

  scannedGamesCount = played.length;
  allEvents = buildEventsList(state, achMap, badgesInfo);
  void idbSet(cacheKey, { achMap, badgesInfo, scanned: scannedGamesCount }, CACHE_TTL_MS);
  progBox?.classList.add("hidden");
  renderCalendarUI(root, state);
  if (btnMore) btnMore.disabled = false;
  if (btnRef) btnRef.disabled = false;
}

export const calendarView: ViewModule = {
  mount(root, state) {
    currentRoot = root;
    selectedYear = new Date().getFullYear();
    selectedDateKey = "";

    const playedCnt = state.games.filter((g) => g.mins > 0).length;
    root.innerHTML = `
      <div class="cal-wrap">
        <div class="cal-card">
          <div class="cal-top">
            <div>
              <div class="cal-title">📅 Календарь истории Steam — ${esc(state.nickname)}</div>
              <div class="cal-sub">Восстановлен по временным меткам Steam API: ачивки, значки, запуски и дата регистрации</div>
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

    root.querySelector("#calBtnMore")?.addEventListener("click", () => void scanHistory(root, state, playedCnt, false));
    root.querySelector("#calBtnRef")?.addEventListener("click", () => void scanHistory(root, state, Math.min(25, playedCnt), true));

    allEvents = buildEventsList(state, {}, { level: 0, xp: 0, badges: [] });
    renderCalendarUI(root, state);
    void scanHistory(root, state, Math.min(25, playedCnt), false);
  },

  onDataUpdate(state) {
    if (currentRoot) renderCalendarUI(currentRoot, state);
  },

  unmount() {
    scanSession++;
    currentRoot = null;
  },
};
