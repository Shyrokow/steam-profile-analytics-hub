import "./style.css";
import { hubClient } from "../../api/hubClient.js";
import { idbGet, idbSet } from "../../storage/idbCache.js";
import type { AppState, ClientGame } from "../../store/appStore.js";
import { openGameModal } from "../../ui/modal.js";
import { esc, fmtNum, headerUrl } from "../../utils/format.js";
import type { ViewModule } from "../types.js";

const ACH_TTL_MS = 24 * 60 * 60 * 1000;

function normalCDF(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

function calcGameWorldScore(
  userMins: number,
  medMins: number,
  avgMins: number,
  achUnlocked: number,
  achTotal: number,
) {
  if (!userMins || userMins <= 0 || (!medMins && !avgMins)) return null;
  const med = medMins > 0 ? medMins : Math.max(10, avgMins * 0.45);
  const avg = avgMins > med ? avgMins : med * 1.85;
  const mu = Math.log(med);
  const rawSigma = Math.sqrt(Math.max(0.05, 2 * Math.log(avg / med)));
  const sigma = Math.max(0.65, Math.min(2.2, rawSigma));
  const zHours = (Math.log(userMins) - mu) / sigma;

  let zFinal = zHours;
  let achUsed = false;
  let achPct: number | null = null;

  if (achTotal > 0) {
    achPct = (achUnlocked / achTotal) * 100;
    achUsed = true;
    const zAch = (achPct - 28) / 26;
    if (achUnlocked > 0) {
      zFinal = 0.65 * zHours + 0.35 * zAch;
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

function calcProfileTopPct(val: number, medianVal: number, sigma: number): number {
  if (val <= 0) return 99.9;
  const z = (Math.log(val) - Math.log(medianVal)) / sigma;
  return Math.max(0.05, Math.min(99.9, (1 - normalCDF(z)) * 100));
}

function calcAgcrTopPct(agcr: number): number {
  const z = (agcr - 28) / 17;
  return Math.max(0.05, Math.min(99.9, (1 - normalCDF(z)) * 100));
}

function fmtTopPct(p: number): string {
  if (p < 0.1) return "Топ 0.1%";
  if (p < 1) return `Топ ${p.toFixed(2)}%`;
  if (p < 10) return `Топ ${p.toFixed(1)}%`;
  return `Топ ${Math.round(p)}%`;
}

function tierColorForPct(p: number): string {
  if (p <= 1) return "#FACC15";
  if (p <= 5) return "#F43F5E";
  if (p <= 15) return "#A855F7";
  if (p <= 35) return "#38BDF8";
  if (p <= 60) return "#34D399";
  return "#94A3B8";
}

let currentRoot: HTMLElement | null = null;
let loadSess = 0;
let searchQ = "";
let sortBy = "topPct";
let onlyPerfect = false;
let achSumMap: Record<string, [number, number]> = {};

function getAch(appid: number) {
  const rec = achSumMap[String(appid)];
  if (!rec) return { loaded: false, unlocked: 0, total: 0 };
  return { loaded: true, unlocked: rec[0], total: rec[1] };
}

interface AnalyzedGame {
  g: ClientGame;
  topPct: number;
  hoursOnlyPct: number;
  achUsed: boolean;
  achPct: number | null;
  achLoaded: boolean;
  achUnlocked: number;
  achTotal: number;
  isPerfect: boolean;
  medH: number;
  avgH: number;
  mult: number;
}

function renderGlobal(root: HTMLElement, state: AppState): void {
  const games = state.games;
  const totalGames = games.length;
  const totalHours = games.reduce((s, g) => s + g.hours, 0);
  const hours2w = games.reduce((s, g) => s + g.mins2w, 0) / 60;
  const ageDays = state.timecreated > 0 ? Math.max(1, (Date.now() / 1000 - state.timecreated) / 86400) : 0;
  const hrsPerDay = ageDays > 0 ? totalHours / ageDays : 0;

  let achGamesCnt = 0;
  let agcrSum = 0;
  let perfectCnt = 0;
  let totalUnlocked = 0;
  for (const g of games) {
    if (g.mins <= 0) continue;
    const a = getAch(g.appid);
    if (a.loaded && a.total > 0) {
      achGamesCnt++;
      totalUnlocked += a.unlocked;
      agcrSum += (a.unlocked / a.total) * 100;
      if (a.unlocked >= a.total) perfectCnt++;
    }
  }
  const agcr = achGamesCnt > 0 ? agcrSum / achGamesCnt : null;
  const topAgcrPct = agcr !== null ? calcAgcrTopPct(agcr) : null;

  const btnPerf = root.querySelector("#glBtnPerf");
  if (btnPerf) {
    btnPerf.textContent = `🏆 Только 100% (${perfectCnt})`;
    btnPerf.classList.toggle("active", onlyPerfect);
  }

  const topGamesPct = calcProfileTopPct(totalGames, 35, 1.35);
  const topHoursPct = calcProfileTopPct(totalHours, 420, 1.45);
  const topDailyPct = ageDays > 0 ? calcProfileTopPct(hrsPerDay, 0.45, 1.15) : null;
  const top2wPct = hours2w > 0 ? calcProfileTopPct(hours2w, 12, 1.1) : 99;

  const benchGrid = root.querySelector("#glBenchGrid");
  if (benchGrid) {
    benchGrid.innerHTML = [
      { l: "БИБЛИОТЕКА В МИРЕ", v: fmtTopPct(topGamesPct), s: `${totalGames} игр • выше ${(100 - topGamesPct).toFixed(1)}% профилей`, bar: Math.max(4, 100 - topGamesPct), c: "#38BDF8" },
      { l: "ОБЩИЙ СТАЖ (ЧАСЫ)", v: fmtTopPct(topHoursPct), s: `${fmtNum(totalHours, 0)} ч • выше ${(100 - topHoursPct).toFixed(1)}% игроков`, bar: Math.max(4, 100 - topHoursPct), c: "#A855F7" },
      { l: "ДОСТИЖЕНИЯ В МИРЕ", v: topAgcrPct !== null ? fmtTopPct(topAgcrPct) : "Сканирую...", s: agcr !== null ? `Ср. ${agcr.toFixed(1)}% • Платин: ${perfectCnt} (${totalUnlocked} ач.)` : "Подгружаю достижения игр...", bar: topAgcrPct !== null ? Math.max(4, 100 - topAgcrPct) : 0, c: "#FB923C" },
      { l: "АКТИВНОСТЬ ЗА ВСЁ ВРЕМЯ", v: topDailyPct !== null ? fmtTopPct(topDailyPct) : "Скрыта дата", s: topDailyPct !== null ? `В среднем ${hrsPerDay.toFixed(2)} ч/день с регистрации` : "Откройте дату регистрации в Steam", bar: topDailyPct !== null ? Math.max(4, 100 - topDailyPct) : 0, c: "#FACC15" },
      { l: "ТЕМП ЗА 2 НЕДЕЛИ", v: hours2w > 0 ? fmtTopPct(top2wPct) : "Отдых (0 ч)", s: hours2w > 0 ? `${hours2w.toFixed(1)} ч за 14 дней (~${(hours2w / 14).toFixed(1)} ч/д)` : "За 14 дней не было запусков", bar: hours2w > 0 ? Math.max(4, 100 - top2wPct) : 0, c: "#34D399" },
    ]
      .map(
        (b) => `<div class="gl-bcard" style="--b-clr:${b.c}"><div class="gl-blbl">${b.l}</div><div class="gl-btop">${esc(b.v)}</div><div class="gl-bsub">${esc(b.s)}</div><div class="gl-bbar"><div class="gl-bfill" style="width:${b.bar.toFixed(1)}%"></div></div></div>`,
      )
      .join("");
  }

  const analyzed: AnalyzedGame[] = [];
  for (const g of games) {
    if (g.mins <= 0 || (!g.medMins && !g.avgMins)) continue;
    const a = getAch(g.appid);
    const sc = calcGameWorldScore(g.mins, g.medMins, g.avgMins, a.unlocked, a.total);
    if (!sc) continue;
    const medH = (g.medMins || g.avgMins * 0.45) / 60;
    const avgH = (g.avgMins || medH * 60 * 1.85) / 60;
    analyzed.push({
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
      mult: medH > 0 ? g.hours / medH : 1,
    });
  }

  const records = analyzed.slice().sort((a, b) => a.topPct - b.topPct).slice(0, 4);
  const recWrap = root.querySelector("#glRecGrid");
  if (recWrap) {
    if (records.length === 0) {
      recWrap.innerHTML = `<div style="font-size:12.5px;color:var(--text-sub);grid-column:1/-1">Мировая статистика по играм ещё подгружается в фоне — подождите пару секунд...</div>`;
    } else {
      recWrap.innerHTML = records
        .map((r) => {
          const clr = tierColorForPct(r.topPct);
          const achPill =
            r.achLoaded && r.achTotal > 0
              ? `<span class="gl-rec-ach ${r.isPerfect ? "perf" : ""}">${r.isPerfect ? "🏆 100%" : `🏅 ${Math.round(r.achPct ?? 0)}%`}</span>`
              : "";
          return `
          <div class="gl-rec" data-appid="${r.g.appid}">
            <img class="gl-rec-img" src="${headerUrl(r.g.appid)}" alt="">
            ${achPill}
            <span class="gl-rec-badge" style="--r-clr:${clr}">${fmtTopPct(r.topPct)}</span>
            <div class="gl-rec-body">
              <div class="gl-rec-nm">${esc(r.g.shortName)}</div>
              <div class="gl-rec-st">У тебя <b>${r.g.hours.toFixed(1)} ч</b> • медиана ${r.medH.toFixed(1)} ч (${r.mult.toFixed(1)}×)</div>
            </div>
          </div>`;
        })
        .join("");
      recWrap.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
        img.addEventListener("error", () => { img.style.display = "none"; });
      });
      recWrap.querySelectorAll<HTMLElement>(".gl-rec").forEach((el) => {
        el.addEventListener("click", () => {
          const gm = games.find((x) => x.appid === Number(el.dataset.appid));
          if (gm) openGameModal(gm);
        });
      });
    }
  }

  const q = searchQ.trim().toLowerCase();
  const filtered = analyzed.filter((x) => {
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

  const cntLbl = root.querySelector("#glCountLbl");
  if (cntLbl) cntLbl.textContent = `Игр в рейтинге: ${analyzed.length} • С ачивками: ${achGamesCnt}`;

  const listWrap = root.querySelector("#glList");
  if (!listWrap) return;
  if (filtered.length === 0) {
    listWrap.innerHTML = `<div style="font-size:13px;color:var(--text-sub);padding:12px 4px">Нет игр по текущему фильтру или данные ещё загружаются.</div>`;
    return;
  }

  listWrap.innerHTML =
    `<div class="gl-row head"><div>Игра</div><div>У тебя</div><div class="gl-hide-md">Медиана / Ср.</div><div class="gl-hide-sm">Достижения</div><div>Мировой рейтинг</div></div>` +
    filtered
      .map((x) => {
        const clr = tierColorForPct(x.topPct);
        const beatPct = (100 - x.topPct).toFixed(1);
        let achHtml = `<div class="gl-num-s">...</div>`;
        if (x.achLoaded) {
          if (x.achTotal === 0) {
            achHtml = `<div class="gl-num-s">Нет ачивок</div>`;
          } else if (x.isPerfect) {
            achHtml = `<div class="gl-ach-cell"><div class="gl-ach-top"><span class="gl-ach-perf">🏆 100%</span><span class="gl-num-s">${x.achUnlocked}/${x.achTotal}</span></div><div class="gl-ach-bar"><div class="gl-ach-fill perf" style="width:100%"></div></div></div>`;
          } else {
            const p = Math.round(x.achPct ?? 0);
            achHtml = `<div class="gl-ach-cell"><div class="gl-ach-top"><span>${x.achUnlocked} / ${x.achTotal}</span><span class="gl-num-s">${p}%</span></div><div class="gl-ach-bar"><div class="gl-ach-fill" style="width:${p}%"></div></div></div>`;
          }
        }
        const boostNote = x.achUsed && x.achUnlocked > 0 && x.topPct < x.hoursOnlyPct - 0.3 ? " • +ачивки" : "";
        return `
        <div class="gl-row" data-appid="${x.g.appid}">
          <div class="gl-gcell">
            <img src="${headerUrl(x.g.appid)}" alt="" loading="lazy">
            <div style="min-width:0">
              <div class="gl-gname">${esc(x.g.shortName)}</div>
              <div class="gl-gown">${x.g.owners ? `Владельцев: ${esc(x.g.owners)}` : esc(x.g.genre)}</div>
            </div>
          </div>
          <div><div class="gl-num">${x.g.hours.toFixed(1)} ч</div><div class="gl-num-s">${x.mult.toFixed(1)}× медианы</div></div>
          <div class="gl-hide-md"><div class="gl-num">${x.medH.toFixed(1)} ч</div><div class="gl-num-s">ср. ${x.avgH.toFixed(1)} ч</div></div>
          <div class="gl-hide-sm">${achHtml}</div>
          <div class="gl-pct-cell">
            <div class="gl-pct-top">
              <span class="gl-pct-tag" style="--p-clr:${clr}">${fmtTopPct(x.topPct)}</span>
              <span style="font-size:10px;color:var(--text-sub)">лучше ${beatPct}%${boostNote}</span>
            </div>
            <div class="gl-pct-bar"><div class="gl-pct-fill" style="--p-clr:${clr};width:${beatPct}%"></div></div>
          </div>
        </div>`;
      })
      .join("");

  listWrap.querySelectorAll<HTMLImageElement>("img").forEach((img) => {
    img.addEventListener("error", () => { img.style.display = "none"; });
  });
  listWrap.querySelectorAll<HTMLElement>(".gl-row[data-appid]").forEach((el) => {
    el.addEventListener("click", () => {
      const gm = games.find((x) => x.appid === Number(el.dataset.appid));
      if (gm) openGameModal(gm);
    });
  });
}

async function scanGlobalGames(
  root: HTMLElement,
  state: AppState,
  limitGames: number,
  showProgress: boolean,
): Promise<void> {
  const mySess = ++loadSess;
  const played = state.games.filter((g) => g.mins > 0).slice(0, limitGames);
  const need = played.filter((g) => !(String(g.appid) in achSumMap));
  if (need.length === 0) {
    renderGlobal(root, state);
    return;
  }

  const btn = root.querySelector<HTMLButtonElement>("#glBtnMore");
  const btnStop = root.querySelector<HTMLButtonElement>("#glBtnStop");
  const box = root.querySelector("#glProg");
  const txt = root.querySelector("#glProgTxt");
  const fill = root.querySelector<HTMLElement>("#glProgFill");
  const cacheKey = `ach_sum_v2:${state.steamId}`;

  if (showProgress) {
    if (btn) btn.disabled = true;
    box?.classList.remove("hidden");
    if (txt) txt.textContent = `Загружаю достижения: 0 / ${need.length} игр (0%)`;
    if (fill) fill.style.width = "3%";
  }

  let stopped = false;
  if (showProgress && btnStop) {
    btnStop.onclick = () => {
      stopped = true;
      loadSess++;
      void idbSet(cacheKey, achSumMap, ACH_TTL_MS);
      box?.classList.add("hidden");
      if (btn) btn.disabled = false;
      renderGlobal(root, state);
    };
  }

  let done = 0;
  let cursor = 0;
  async function worker(): Promise<void> {
    while (cursor < need.length) {
      if (stopped || mySess !== loadSess || currentRoot !== root) return;
      const g = need[cursor++];
      if (!g) break;
      try {
        const res = await hubClient.fetchAchievements(state.steamId, g.appid);
        achSumMap[String(g.appid)] = [res.unlocked, res.total];
      } catch {
        achSumMap[String(g.appid)] = [0, 0];
      }
      done++;
      if (!stopped && currentRoot === root && mySess === loadSess) {
        if (showProgress) {
          const pct = Math.round((done / need.length) * 100);
          if (txt) txt.textContent = `Загружаю достижения: ${done} / ${need.length} игр (${pct}%)`;
          if (fill) fill.style.width = `${pct}%`;
        }
        if (done % 6 === 0 || done === need.length) renderGlobal(root, state);
        if (done % 20 === 0) void idbSet(cacheKey, achSumMap, ACH_TTL_MS);
      }
    }
  }

  await Promise.all([worker(), worker()]);
  if (!stopped && currentRoot === root && mySess === loadSess) {
    void idbSet(cacheKey, achSumMap, ACH_TTL_MS);
    if (showProgress) {
      box?.classList.add("hidden");
      if (btn) btn.disabled = false;
    }
    renderGlobal(root, state);
  }
}

export const globalView: ViewModule = {
  mount(root, state) {
    currentRoot = root;
    achSumMap = {};

    const playedCnt = state.games.filter((g) => g.mins > 0).length;
    root.innerHTML = `
      <div class="gl-wrap">
        <div class="gl-card">
          <div class="gl-top">
            <div>
              <div class="gl-title">🌍 Мировой рейтинг, достижения и активность — ${esc(state.nickname)}</div>
              <div class="gl-sub">Учитывает твои часы против медианы мира (SteamSpy) + процент выбитых достижений</div>
            </div>
            <button type="button" id="glBtnMore" class="gl-btn">🔎 Загрузить ачивки по всем играм (${playedCnt})</button>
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
            <button type="button" id="glBtnPerf" class="gl-btn ${onlyPerfect ? "active" : ""}">🏆 Только 100% (0)</button>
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

    const sortEl = root.querySelector<HTMLSelectElement>("#glSort");
    const searchEl = root.querySelector<HTMLInputElement>("#glSearch");
    if (sortEl) sortEl.value = sortBy;
    searchEl?.addEventListener("input", () => { searchQ = searchEl.value; renderGlobal(root, state); });
    sortEl?.addEventListener("change", () => { sortBy = sortEl.value; renderGlobal(root, state); });
    root.querySelector("#glBtnPerf")?.addEventListener("click", () => { onlyPerfect = !onlyPerfect; renderGlobal(root, state); });
    root.querySelector("#glBtnMore")?.addEventListener("click", () => void scanGlobalGames(root, state, playedCnt, true));

    renderGlobal(root, state);
    void idbGet<Record<string, [number, number]>>(`ach_sum_v2:${state.steamId}`).then((saved) => {
      if (currentRoot !== root) return;
      if (saved) achSumMap = saved;
      renderGlobal(root, state);
      void scanGlobalGames(root, state, Math.min(20, playedCnt), false);
    });
  },

  onDataUpdate(state) {
    if (currentRoot) renderGlobal(currentRoot, state);
  },

  unmount() {
    loadSess++;
    currentRoot = null;
  },
};
