import {
  GENRE_PALETTE,
  classifyGenre,
  compareProfiles,
  type AppMeta,
  type ComparableGame,
  type ComparableProfile,
  type ComparedGameRow,
  type GenreName,
  type ProfileComparisonResult,
} from "@steam-hub/shared";
import { hubClient, type ProfileApiResponse } from "../../api/hubClient.js";
import { idbGet, idbSet } from "../../storage/idbCache.js";
import { appState, getRegionConfig, type AppState } from "../../store/appStore.js";
import { esc } from "../../utils/format.js";
import type { ViewModule } from "../types.js";
import "./style.css";

type TableFilter = "all" | "shared" | "onlyA" | "onlyB";
type SortField = "name" | "genre" | "hoursA" | "hoursB" | "totalHours" | "diffHours";
type SortDir = "asc" | "desc";

const META_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const INITIAL_LIMIT = 50;
const PAGE_STEP = 100;

interface CompareViewState {
  inputA: string;
  inputB: string;
  profileA: ComparableProfile | null;
  profileB: ComparableProfile | null;
  result: ProfileComparisonResult | null;
  hasGenreData: boolean;
  loading: boolean;
  enrichingGenres: boolean;
  error: string;
  filter: TableFilter;
  search: string;
  sortField: SortField;
  sortDir: SortDir;
  limit: number;
  sessionId: number;
}

const cmpState: CompareViewState = {
  inputA: "",
  inputB: "",
  profileA: null,
  profileB: null,
  result: null,
  hasGenreData: false,
  loading: false,
  enrichingGenres: false,
  error: "",
  filter: "shared",
  search: "",
  sortField: "totalHours",
  sortDir: "desc",
  limit: INITIAL_LIMIT,
  sessionId: 0,
};

let container: HTMLElement | null = null;

function capsuleUrl(appid: number): string {
  return `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/header.jpg`;
}

function toComparableProfile(raw: ProfileApiResponse): ComparableProfile {
  const defGenre: GenreName = "Экшен и приключения";
  return {
    steamId: raw.steamId,
    nickname: raw.nickname,
    avatarUrl: raw.avatarUrl,
    timecreated: raw.timecreated,
    games: raw.games.map((g) => ({
      appid: g.appid,
      name: g.name,
      mins: g.mins,
      mins2w: g.mins2w,
      lastPlayed: g.lastPlayed,
      genre: defGenre,
      color: GENRE_PALETTE[defGenre],
    })),
  };
}

function applyMetaToComparableGame(g: ComparableGame, meta: AppMeta): void {
  const genre = classifyGenre(meta.tags, meta.storeGenres);
  g.genre = genre;
  g.color = GENRE_PALETTE[genre];
}

function formatHours(h: number): string {
  if (h <= 0) return "0 ч";
  if (h >= 100) return `${Math.round(h).toLocaleString("ru-RU")} ч`;
  return `${h.toLocaleString("ru-RU", { maximumFractionDigits: 1 })} ч`;
}

function formatDiff(diff: number): string {
  if (Math.abs(diff) < 0.05) return "0 ч";
  const sign = diff > 0 ? "+" : "−";
  const abs = Math.abs(diff);
  const formatted =
    abs >= 100
      ? Math.round(abs).toLocaleString("ru-RU")
      : abs.toLocaleString("ru-RU", { maximumFractionDigits: 1 });
  return `${sign}${formatted} ч`;
}

function syncCompareUrl(steamIdA: string, steamIdB: string): void {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", "compare");
    url.searchParams.set("a", steamIdA);
    url.searchParams.set("b", steamIdB);
    window.history.replaceState({}, "", url.toString());
  } catch {
    // ignore
  }
}

async function enrichComparedGenres(sessionId: number): Promise<void> {
  if (!cmpState.profileA || !cmpState.profileB) return;

  const topA = [...cmpState.profileA.games]
    .filter((g) => g.mins > 0)
    .sort((x, y) => y.mins - x.mins)
    .slice(0, 45);
  const topB = [...cmpState.profileB.games]
    .filter((g) => g.mins > 0)
    .sort((x, y) => y.mins - x.mins)
    .slice(0, 45);

  const uniqueAppIds = Array.from(new Set([...topA, ...topB].map((g) => g.appid)));
  if (uniqueAppIds.length === 0) return;

  const metaByAppId = new Map<number, AppMeta>();
  const missing: number[] = [];

  await Promise.all(
    uniqueAppIds.map(async (appid) => {
      const cached = await idbGet<AppMeta>(`meta_v2:${appid}`);
      if (cached) metaByAppId.set(appid, cached);
      else missing.push(appid);
    }),
  );

  if (sessionId !== cmpState.sessionId) return;

  const applyAll = (): void => {
    if (!cmpState.profileA || !cmpState.profileB) return;
    for (const g of cmpState.profileA.games) {
      const m = metaByAppId.get(g.appid);
      if (m) applyMetaToComparableGame(g, m);
    }
    for (const g of cmpState.profileB.games) {
      const m = metaByAppId.get(g.appid);
      if (m) applyMetaToComparableGame(g, m);
    }
    cmpState.hasGenreData = metaByAppId.size > 0;
    cmpState.result = compareProfiles(cmpState.profileA, cmpState.profileB, {
      hasGenreData: cmpState.hasGenreData,
    });
  };

  if (metaByAppId.size > 0) {
    applyAll();
    render();
  }

  if (missing.length === 0) return;

  cmpState.enrichingGenres = true;
  render();

  try {
    const cc = getRegionConfig().cc;
    for (let i = 0; i < missing.length; i += 45) {
      if (sessionId !== cmpState.sessionId) return;
      const chunk = missing.slice(i, i + 45);
      const batch = await hubClient.fetchAppsBatch(chunk, cc);
      if (sessionId !== cmpState.sessionId) return;
      for (const appid of chunk) {
        const m = batch.apps[appid];
        if (m) {
          metaByAppId.set(appid, m);
          void idbSet(`meta_v2:${appid}`, m, META_TTL_MS);
        }
      }
      applyAll();
      render();
    }
  } catch {
    // Non-fatal; comparison works even without genre enrichment
  } finally {
    if (sessionId === cmpState.sessionId) {
      cmpState.enrichingGenres = false;
      render();
    }
  }
}

async function runComparison(rawA: string, rawB: string): Promise<void> {
  const a = rawA.trim();
  const b = rawB.trim();
  cmpState.inputA = a;
  cmpState.inputB = b;

  if (!a || !b) {
    cmpState.error = "Введите оба профиля (SteamID64, короткий ник или ссылку на профиль Steam).";
    render();
    return;
  }

  const mySession = ++cmpState.sessionId;
  cmpState.loading = true;
  cmpState.enrichingGenres = false;
  cmpState.error = "";
  cmpState.limit = INITIAL_LIMIT;
  render();

  try {
    const [resA, resB] = await Promise.all([
      hubClient.fetchProfile(a),
      hubClient.fetchProfile(b),
    ]);
    if (mySession !== cmpState.sessionId) return;

    const profA = toComparableProfile(resA);
    const profB = toComparableProfile(resB);

    cmpState.profileA = profA;
    cmpState.profileB = profB;
    cmpState.inputA = profA.steamId;
    cmpState.inputB = profB.steamId;
    cmpState.hasGenreData = false;
    cmpState.result = compareProfiles(profA, profB, { hasGenreData: false });
    cmpState.filter = cmpState.result.sharedCount > 0 ? "shared" : "all";
    syncCompareUrl(profA.steamId, profB.steamId);
    render();

    void enrichComparedGenres(mySession);
  } catch (err) {
    if (mySession !== cmpState.sessionId) return;
    cmpState.error =
      err instanceof Error ? err.message : "Не удалось загрузить один из профилей для сравнения.";
    render();
  } finally {
    if (mySession === cmpState.sessionId) {
      cmpState.loading = false;
      render();
    }
  }
}

function getFilteredSortedGames(result: ProfileComparisonResult): ComparedGameRow[] {
  const q = cmpState.search.trim().toLowerCase();
  const filtered = result.games.filter((row) => {
    if (cmpState.filter !== "all" && row.status !== cmpState.filter) return false;
    if (q) {
      const hay = `${row.name} ${row.genre}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dir = cmpState.sortDir === "asc" ? 1 : -1;
  filtered.sort((x, y) => {
    switch (cmpState.sortField) {
      case "name":
        return x.name.localeCompare(y.name, "ru") * dir;
      case "genre":
        return (x.genre.localeCompare(y.genre, "ru") || y.totalHours - x.totalHours) * dir;
      case "hoursA":
        return (x.hoursA - y.hoursA) * dir;
      case "hoursB":
        return (x.hoursB - y.hoursB) * dir;
      case "diffHours":
        return (x.diffHours - y.diffHours) * dir;
      case "totalHours":
      default:
        return (x.totalHours - y.totalHours) * dir;
    }
  });
  return filtered;
}

function renderPlayerCard(
  roleLabel: string,
  dotClass: string,
  summary: ProfileComparisonResult["summaryA"],
): string {
  const initial = (summary.nickname.trim().slice(0, 1) || "S").toUpperCase();
  const avatarHtml = summary.avatarUrl
    ? `<img src="${esc(summary.avatarUrl)}" alt="${esc(summary.nickname)}" loading="lazy">`
    : esc(initial);

  const topGameHtml = summary.topGame
    ? `<div class="cmp-top-game">
         <span class="cmp-top-game-name" title="${esc(summary.topGame.name)}">Топ: ${esc(summary.topGame.name)}</span>
         <span class="cmp-top-game-hrs">${formatHours(summary.topGame.hours)}</span>
       </div>`
    : `<div class="cmp-top-game"><span>Нет сыгранных игр</span></div>`;

  return `
    <article class="cmp-player-card">
      <div class="cmp-player-top">
        <div class="cmp-avatar">${avatarHtml}</div>
        <div class="cmp-player-meta">
          <div class="cmp-player-role"><span class="cmp-dot ${dotClass}"></span>${esc(roleLabel)}</div>
          <div class="cmp-player-name" title="${esc(summary.nickname)}">${esc(summary.nickname)}</div>
          <div class="cmp-player-id">${esc(summary.steamId)}</div>
        </div>
      </div>

      <div class="cmp-player-stats">
        <div class="cmp-mini-kpi">
          <span class="cmp-mini-kpi-l">Игр в библиотеке</span>
          <span class="cmp-mini-kpi-v">${summary.totalGames.toLocaleString("ru-RU")}</span>
        </div>
        <div class="cmp-mini-kpi">
          <span class="cmp-mini-kpi-l">Всего часов</span>
          <span class="cmp-mini-kpi-v">${Math.round(summary.totalHours).toLocaleString("ru-RU")}</span>
        </div>
      </div>

      ${topGameHtml}
    </article>
  `;
}

function renderCompatibilityCard(res: ProfileComparisonResult): string {
  const { compatibility } = res;
  const r = 54;
  const circumference = 2 * Math.PI * r;
  const dashOffset = circumference * (1 - compatibility.overall / 100);

  return `
    <article class="cmp-compat-card" aria-label="Индекс совместимости профилей">
      <div class="cmp-ring-wrap">
        <svg class="cmp-ring-svg" viewBox="0 0 132 132" aria-hidden="true">
          <circle class="cmp-ring-bg" cx="66" cy="66" r="${r}"/>
          <circle
            class="cmp-ring-fg"
            cx="66"
            cy="66"
            r="${r}"
            stroke-dasharray="${circumference.toFixed(1)}"
            stroke-dashoffset="${dashOffset.toFixed(1)}"
          />
        </svg>
        <div class="cmp-ring-center">
          <div class="cmp-ring-pct">${compatibility.overall}%</div>
          <div class="cmp-ring-sub">совместимость</div>
        </div>
      </div>

      <div class="cmp-verdict">${esc(compatibility.verdict)}</div>

      <div class="cmp-compat-bars">
        <div class="cmp-cb-row">
          <div class="cmp-cb-head">
            <span>Пересечение библиотек</span>
            <span class="cmp-cb-val">${compatibility.libraryOverlapPct}%</span>
          </div>
          <div class="cmp-cb-track"><div class="cmp-cb-fill" style="width:${compatibility.libraryOverlapPct}%"></div></div>
        </div>
        <div class="cmp-cb-row">
          <div class="cmp-cb-head">
            <span>Совпадение по часам</span>
            <span class="cmp-cb-val">${compatibility.playtimeSimilarityPct}%</span>
          </div>
          <div class="cmp-cb-track"><div class="cmp-cb-fill cmp-cb-fill--cyan" style="width:${compatibility.playtimeSimilarityPct}%"></div></div>
        </div>
        <div class="cmp-cb-row">
          <div class="cmp-cb-head">
            <span>Сходство жанров</span>
            <span class="cmp-cb-val">${cmpState.hasGenreData ? `${compatibility.genreSimilarityPct}%` : "…"}</span>
          </div>
          <div class="cmp-cb-track"><div class="cmp-cb-fill cmp-cb-fill--mint" style="width:${cmpState.hasGenreData ? compatibility.genreSimilarityPct : 0}%"></div></div>
        </div>
      </div>
    </article>
  `;
}

function renderDuelSection(res: ProfileComparisonResult): string {
  const { summaryA, summaryB } = res;

  interface DuelItem {
    label: string;
    valA: number;
    valB: number;
    textA: string;
    textB: string;
    lowerIsBetter?: boolean;
  }

  const items: DuelItem[] = [
    {
      label: "Всего игр",
      valA: summaryA.totalGames,
      valB: summaryB.totalGames,
      textA: summaryA.totalGames.toLocaleString("ru-RU"),
      textB: summaryB.totalGames.toLocaleString("ru-RU"),
    },
    {
      label: "Сыграно игр",
      valA: summaryA.playedGames,
      valB: summaryB.playedGames,
      textA: summaryA.playedGames.toLocaleString("ru-RU"),
      textB: summaryB.playedGames.toLocaleString("ru-RU"),
    },
    {
      label: "Всего часов",
      valA: summaryA.totalHours,
      valB: summaryB.totalHours,
      textA: formatHours(summaryA.totalHours),
      textB: formatHours(summaryB.totalHours),
    },
    {
      label: "Активность за 2 недели",
      valA: summaryA.recentHours2w,
      valB: summaryB.recentHours2w,
      textA: formatHours(summaryA.recentHours2w),
      textB: formatHours(summaryB.recentHours2w),
    },
    {
      label: "Среднее часов на сыгранную игру",
      valA: summaryA.avgHoursPerPlayed,
      valB: summaryB.avgHoursPerPlayed,
      textA: formatHours(summaryA.avgHoursPerPlayed),
      textB: formatHours(summaryB.avgHoursPerPlayed),
    },
    {
      label: "Бэклог (несыгранных)",
      valA: summaryA.backlogPct,
      valB: summaryB.backlogPct,
      textA: `${summaryA.backlogPct}%`,
      textB: `${summaryB.backlogPct}%`,
      lowerIsBetter: true,
    },
  ];

  if (summaryA.accountAgeYears !== null || summaryB.accountAgeYears !== null) {
    items.push({
      label: "Возраст аккаунта",
      valA: summaryA.accountAgeYears ?? 0,
      valB: summaryB.accountAgeYears ?? 0,
      textA: summaryA.accountAgeYears !== null ? `${summaryA.accountAgeYears} л.` : "Скрыт",
      textB: summaryB.accountAgeYears !== null ? `${summaryB.accountAgeYears} л.` : "Скрыт",
    });
  }

  const rowsHtml = items
    .map((item) => {
      const sum = item.valA + item.valB;
      const pctA = sum > 0 ? Math.max(4, Math.min(96, (item.valA / sum) * 100)) : 50;
      const pctB = sum > 0 ? 100 - pctA : 50;
      const aWins = item.lowerIsBetter ? item.valA < item.valB : item.valA > item.valB;
      const bWins = item.lowerIsBetter ? item.valB < item.valA : item.valB > item.valA;

      return `
        <div class="cmp-duel-row">
          <div class="cmp-duel-top">
            <span class="cmp-duel-val ${aWins ? "cmp-duel-val--win" : ""}">${esc(item.textA)}</span>
            <span class="cmp-duel-metric">${esc(item.label)}</span>
            <span class="cmp-duel-val cmp-duel-val--right ${bWins ? "cmp-duel-val--win" : ""}">${esc(item.textB)}</span>
          </div>
          <div class="cmp-duel-bar">
            <div class="cmp-duel-fill-a" style="width:${pctA.toFixed(1)}%"></div>
            <div class="cmp-duel-fill-b" style="width:${pctB.toFixed(1)}%"></div>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <section class="cmp-section-card">
      <div class="cmp-section-head">
        <h2 class="cmp-section-title">Дуэль по показателям</h2>
        <div class="cmp-legend">
          <span class="cmp-legend-item"><span class="cmp-dot cmp-dot-a"></span>${esc(summaryA.nickname)}</span>
          <span class="cmp-legend-item"><span class="cmp-dot cmp-dot-b"></span>${esc(summaryB.nickname)}</span>
        </div>
      </div>
      <div class="cmp-duel-list">${rowsHtml}</div>
    </section>
  `;
}

function renderSharedFavorites(res: ProfileComparisonResult): string {
  const { topSharedFavorites } = res;
  if (topSharedFavorites.length === 0) {
    return `
      <section class="cmp-section-card">
        <div class="cmp-section-head">
          <h2 class="cmp-section-title">Общие фавориты</h2>
        </div>
        <p class="cmp-subtitle">У этих профилей пока нет общих игр в библиотеке.</p>
      </section>
    `;
  }

  const listHtml = topSharedFavorites
    .map((g) => {
      const sum = g.hoursA + g.hoursB;
      const pctA = sum > 0 ? (g.hoursA / sum) * 100 : 50;
      const pctB = sum > 0 ? 100 - pctA : 50;
      return `
        <a
          class="cmp-fav-item"
          href="https://store.steampowered.com/app/${g.appid}"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img class="cmp-fav-img" src="${capsuleUrl(g.appid)}" alt="" loading="lazy">
          <div class="cmp-fav-info">
            <div class="cmp-fav-name" title="${esc(g.name)}">${esc(g.name)}</div>
            <div class="cmp-fav-bar">
              <div class="cmp-duel-fill-a" style="width:${pctA.toFixed(1)}%"></div>
              <div class="cmp-duel-fill-b" style="width:${pctB.toFixed(1)}%"></div>
            </div>
          </div>
          <div class="cmp-fav-hours">
            <span class="cmp-fav-ha">${formatHours(g.hoursA)}</span>
            <span class="cmp-fav-hb">${formatHours(g.hoursB)}</span>
          </div>
        </a>
      `;
    })
    .join("");

  return `
    <section class="cmp-section-card">
      <div class="cmp-section-head">
        <h2 class="cmp-section-title">Общие фавориты</h2>
        <span class="dt-count">Топ-${topSharedFavorites.length} по общему времени</span>
      </div>
      <div class="cmp-fav-list">${listHtml}</div>
    </section>
  `;
}

function renderGenreComparison(res: ProfileComparisonResult): string {
  const topGenres = res.genres.slice(0, 8);
  const maxPct = Math.max(
    1,
    ...topGenres.map((g) => Math.max(g.pctA, g.pctB)),
  );

  const statusText = cmpState.enrichingGenres
    ? "Загружаем жанры..."
    : cmpState.hasGenreData
      ? "Доля часов по жанрам"
      : "Базовая классификация";

  const rowsHtml = topGenres
    .map((g) => {
      const wA = Math.min(100, (g.pctA / maxPct) * 100);
      const wB = Math.min(100, (g.pctB / maxPct) * 100);
      return `
        <div class="cmp-genre-row">
          <div class="cmp-genre-head">
            <span class="cmp-genre-name" title="${esc(g.genre)}">
              <span class="cmp-dot" style="background:${esc(g.color)}"></span>
              ${esc(g.genre)}
            </span>
            <span class="cmp-genre-nums">${g.pctA}% · ${g.pctB}%</span>
          </div>
          <div class="cmp-genre-bars">
            <div class="cmp-genre-track"><div class="cmp-genre-fill-a" style="width:${wA.toFixed(1)}%"></div></div>
            <div class="cmp-genre-track"><div class="cmp-genre-fill-b" style="width:${wB.toFixed(1)}%"></div></div>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    <section class="cmp-section-card">
      <div class="cmp-section-head">
        <h2 class="cmp-section-title">Сравнение жанров</h2>
        <span class="dt-count">${esc(statusText)}</span>
      </div>
      <div class="cmp-genre-list">${rowsHtml}</div>
    </section>
  `;
}

function renderSortHeader(field: SortField, label: string, alignRight = false): string {
  const active = cmpState.sortField === field;
  const arrow = active ? (cmpState.sortDir === "asc" ? "↑" : "↓") : "↕";
  return `
    <th class="${active ? "dt-col-active" : ""}">
      <button
        type="button"
        class="dt-sort-btn ${alignRight ? "dt-sort-btn--right" : ""}"
        data-sort="${field}"
        aria-pressed="${active ? "true" : "false"}"
      >
        <span>${esc(label)}</span>
        <span class="dt-sort-ico" aria-hidden="true">${arrow}</span>
      </button>
    </th>
  `;
}

function renderComparisonTableBody(res: ProfileComparisonResult): {
  shownCount: number;
  totalCount: number;
  tbodyHtml: string;
  moreHtml: string;
} {
  const rows = getFilteredSortedGames(res);
  const visible = rows.slice(0, cmpState.limit);
  const remaining = Math.max(0, rows.length - visible.length);

  const colActive = (f: SortField): string =>
    cmpState.sortField === f ? " dt-col-active" : "";

  const tbodyHtml =
    visible.length === 0
      ? `<tr><td colspan="6" style="padding:28px;text-align:center;color:var(--text-secondary);">Игры по выбранному фильтру не найдены.</td></tr>`
      : visible
          .map((g) => {
            const statusBadge =
              g.status === "shared"
                ? `<span class="cmp-status-badge cmp-status-badge--shared">Общая</span>`
                : g.status === "onlyA"
                  ? `<span class="cmp-status-badge cmp-status-badge--a">Только A</span>`
                  : `<span class="cmp-status-badge cmp-status-badge--b">Только B</span>`;

            const diffClass =
              g.leader === "a"
                ? "cmp-diff-a"
                : g.leader === "b"
                  ? "cmp-diff-b"
                  : "cmp-diff-tie";

            return `
              <tr>
                <td class="${colActive("name")}">
                  <div class="cmp-game-cell">
                    <img class="cmp-tbl-img" src="${capsuleUrl(g.appid)}" alt="" loading="lazy">
                    <div>
                      <a
                        class="cmp-tbl-title"
                        href="https://store.steampowered.com/app/${g.appid}"
                        target="_blank"
                        rel="noopener noreferrer"
                      >${esc(g.name)}</a>
                      <div style="margin-top:3px;">${statusBadge}</div>
                    </div>
                  </div>
                </td>
                <td class="${colActive("genre")}">
                  <span class="cmp-genre-name" style="font-weight:500;font-size:12.5px;">
                    <span class="cmp-dot" style="background:${esc(g.color)}"></span>
                    ${esc(g.genre)}
                  </span>
                </td>
                <td class="dt-num${colActive("hoursA")}">${g.minsA > 0 ? formatHours(g.hoursA) : "—"}</td>
                <td class="dt-num${colActive("hoursB")}">${g.minsB > 0 ? formatHours(g.hoursB) : "—"}</td>
                <td class="dt-num${colActive("totalHours")}">${formatHours(g.totalHours)}</td>
                <td class="dt-num ${diffClass}${colActive("diffHours")}">${formatDiff(g.diffHours)}</td>
              </tr>
            `;
          })
          .join("");

  const moreHtml =
    remaining > 0
      ? `<div class="cmp-more-bar">
           <span>Осталось ещё ${remaining.toLocaleString("ru-RU")} игр</span>
           <div style="display:flex;gap:8px;">
             <button type="button" id="cmpBtnShowMore" class="hub-btn">Показать ещё ${Math.min(PAGE_STEP, remaining)}</button>
             <button type="button" id="cmpBtnShowAll" class="hub-btn">Показать все</button>
           </div>
         </div>`
      : "";

  return { shownCount: visible.length, totalCount: rows.length, tbodyHtml, moreHtml };
}

function renderComparisonTable(res: ProfileComparisonResult): string {
  const { shownCount, totalCount, tbodyHtml, moreHtml } = renderComparisonTableBody(res);
  const nameA = res.summaryA.nickname;
  const nameB = res.summaryB.nickname;

  const filterButtons: Array<{ id: TableFilter; label: string; count: number }> = [
    { id: "shared", label: "Общие", count: res.sharedCount },
    { id: "all", label: "Все игры", count: res.unionCount },
    { id: "onlyA", label: `Только ${nameA}`, count: res.onlyACount },
    { id: "onlyB", label: `Только ${nameB}`, count: res.onlyBCount },
  ];

  const filtersHtml = filterButtons
    .map(
      (f) => `
      <button
        type="button"
        class="cmp-filter-pill ${cmpState.filter === f.id ? "active" : ""}"
        data-filter="${f.id}"
      >${esc(f.label)} (${f.count.toLocaleString("ru-RU")})</button>
    `,
    )
    .join("");

  return `
    <section class="dt-card">
      <div class="dt-header">
        <div class="dt-title-wrap">
          <div class="dt-title">Таблица сравнения библиотек</div>
          <div class="dt-subtitle">Общие игры, эксклюзивы каждого профиля и разница по наигранным часам</div>
        </div>
        <span id="cmpTableCount" class="dt-count">Показано ${shownCount.toLocaleString("ru-RU")} из ${totalCount.toLocaleString("ru-RU")}</span>
      </div>

      <div class="dt-toolbar">
        <div class="dt-toolbar-left">
          <div class="cmp-filter-pills">${filtersHtml}</div>
        </div>
        <div class="dt-toolbar-right">
          <input
            id="cmpTableSearch"
            type="search"
            class="dt-search"
            value="${esc(cmpState.search)}"
            placeholder="Поиск по названию или жанру..."
            aria-label="Поиск игр в таблице сравнения"
          >
        </div>
      </div>

      <div class="dt-wrap">
        <table class="dt-table">
          <thead>
            <tr>
              ${renderSortHeader("name", "Игра")}
              ${renderSortHeader("genre", "Жанр")}
              ${renderSortHeader("hoursA", `${nameA}`, true)}
              ${renderSortHeader("hoursB", `${nameB}`, true)}
              ${renderSortHeader("totalHours", "Вместе", true)}
              ${renderSortHeader("diffHours", "Разница A−B", true)}
            </tr>
          </thead>
          <tbody id="cmpTableBody">${tbodyHtml}</tbody>
        </table>
      </div>

      <div id="cmpTableMore">${moreHtml}</div>
    </section>
  `;
}

function updateTableRowsInPlace(): void {
  if (!container || !cmpState.result) return;
  const { shownCount, totalCount, tbodyHtml, moreHtml } = renderComparisonTableBody(cmpState.result);
  const tbody = container.querySelector<HTMLElement>("#cmpTableBody");
  const countEl = container.querySelector<HTMLElement>("#cmpTableCount");
  const moreEl = container.querySelector<HTMLElement>("#cmpTableMore");
  if (tbody) tbody.innerHTML = tbodyHtml;
  if (countEl) {
    countEl.textContent = `Показано ${shownCount.toLocaleString("ru-RU")} из ${totalCount.toLocaleString("ru-RU")}`;
  }
  if (moreEl) {
    moreEl.innerHTML = moreHtml;
    bindMoreButtons();
  }
}

function bindMoreButtons(): void {
  if (!container) return;
  container.querySelector<HTMLButtonElement>("#cmpBtnShowMore")?.addEventListener("click", () => {
    cmpState.limit += PAGE_STEP;
    updateTableRowsInPlace();
  });
  container.querySelector<HTMLButtonElement>("#cmpBtnShowAll")?.addEventListener("click", () => {
    cmpState.limit = cmpState.result?.unionCount ?? 99999;
    updateTableRowsInPlace();
  });
}

function renderResults(res: ProfileComparisonResult): string {
  return `
    <section class="cmp-hero-grid">
      ${renderPlayerCard("Игрок A", "cmp-dot-a", res.summaryA)}
      ${renderCompatibilityCard(res)}
      ${renderPlayerCard("Игрок B", "cmp-dot-b", res.summaryB)}
    </section>

    <section class="cmp-summary-strip" aria-label="Сводка пересечения">
      <div class="cmp-kpi cmp-kpi--mint">
        <span class="cmp-kpi-label">Общих игр</span>
        <span class="cmp-kpi-val">${res.sharedCount.toLocaleString("ru-RU")}</span>
        <span class="cmp-kpi-note">Оба играли в ${res.sharedBothPlayedCount.toLocaleString("ru-RU")}</span>
      </div>
      <div class="cmp-kpi cmp-kpi--blue">
        <span class="cmp-kpi-label">Только у ${esc(res.summaryA.nickname)}</span>
        <span class="cmp-kpi-val">${res.onlyACount.toLocaleString("ru-RU")}</span>
        <span class="cmp-kpi-note">Уникальные игры профиля A</span>
      </div>
      <div class="cmp-kpi cmp-kpi--lavender">
        <span class="cmp-kpi-label">Только у ${esc(res.summaryB.nickname)}</span>
        <span class="cmp-kpi-val">${res.onlyBCount.toLocaleString("ru-RU")}</span>
        <span class="cmp-kpi-note">Уникальные игры профиля B</span>
      </div>
      <div class="cmp-kpi">
        <span class="cmp-kpi-label">Общий пул библиотек</span>
        <span class="cmp-kpi-val">${res.unionCount.toLocaleString("ru-RU")}</span>
        <span class="cmp-kpi-note">Уникальных игр на двоих</span>
      </div>
    </section>

    ${renderDuelSection(res)}

    <section class="cmp-mid-grid">
      ${renderSharedFavorites(res)}
      ${renderGenreComparison(res)}
    </section>

    ${renderComparisonTable(res)}
  `;
}

function renderEmptyState(): string {
  return `
    <section class="cmp-empty">
      <div class="cmp-empty-icon" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
      </div>
      <h2>Сравните два профиля Steam напрямую</h2>
      <p>
        Укажите любые два открытых профиля выше — система посчитает индекс совместимости вкусов,
        проведёт дуэль по ключевым метрикам, покажет общие фавориты и построит таблицу всех игр.
      </p>
      <div class="cmp-empty-features">
        <span class="cmp-empty-pill">Индекс совместимости 0–100%</span>
        <span class="cmp-empty-pill">Дуэль по 7 показателям</span>
        <span class="cmp-empty-pill">Сравнение жанров</span>
        <span class="cmp-empty-pill">Сортируемая таблица общих и уникальных игр</span>
      </div>
    </section>
  `;
}

function render(): void {
  if (!container) return;

  const activeSearchEl = container.querySelector<HTMLInputElement>("#cmpTableSearch");
  const hadSearchFocus = activeSearchEl !== null && document.activeElement === activeSearchEl;
  const searchSelStart = activeSearchEl?.selectionStart ?? null;

  const hasMainProfile = Boolean(appState.steamId);
  const fillABtn = hasMainProfile
    ? `<button type="button" id="cmpFillCurrentA" class="cmp-fill-btn">Подставить текущий (${esc(appState.nickname)})</button>`
    : "";
  const fillBBtn = hasMainProfile
    ? `<button type="button" id="cmpFillCurrentB" class="cmp-fill-btn">Подставить текущий</button>`
    : "";

  const shareBtn = cmpState.result
    ? `<button type="button" id="cmpBtnShare" class="hub-btn" title="Скопировать ссылку на это сравнение">Скопировать ссылку</button>`
    : "";

  container.innerHTML = `
    <div class="cmp-wrap">
      <section class="cmp-setup-card">
        <div class="cmp-setup-head">
          <div>
            <h1 class="cmp-title">Сравнение профилей</h1>
            <p class="cmp-subtitle">Введите два SteamID64, коротких ника или ссылки на профили Steam — независимо от главного профиля.</p>
          </div>
          <div class="cmp-head-actions">
            ${shareBtn}
          </div>
        </div>

        <form id="cmpForm" class="cmp-form" autocomplete="off">
          <div class="cmp-field">
            <div class="cmp-field-label">
              <span class="cmp-player-tag"><span class="cmp-dot cmp-dot-a"></span>Игрок A</span>
              ${fillABtn}
            </div>
            <input
              id="cmpInputA"
              type="text"
              class="cmp-input"
              value="${esc(cmpState.inputA)}"
              placeholder="SteamID64, ник или ссылка профиля A..."
              aria-label="Профиль A"
            >
          </div>

          <button type="button" id="cmpBtnSwap" class="cmp-swap-btn" title="Поменять профили местами" aria-label="Поменять профили местами">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 6h18"/><path d="m7 22-4-4 4-4"/><path d="M21 18H3"/></svg>
          </button>

          <div class="cmp-field">
            <div class="cmp-field-label">
              <span class="cmp-player-tag"><span class="cmp-dot cmp-dot-b"></span>Игрок B</span>
              ${fillBBtn}
            </div>
            <input
              id="cmpInputB"
              type="text"
              class="cmp-input"
              value="${esc(cmpState.inputB)}"
              placeholder="SteamID64, ник или ссылка профиля B..."
              aria-label="Профиль B"
            >
          </div>

          <button type="submit" id="cmpBtnSubmit" class="hub-btn hub-btn-primary cmp-submit-btn" ${cmpState.loading ? "disabled" : ""}>
            ${cmpState.loading ? "Загрузка..." : "Сравнить"}
          </button>
        </form>

        ${cmpState.error ? `<div class="cmp-error" role="alert">${esc(cmpState.error)}</div>` : ""}
        ${
          cmpState.loading
            ? `<div class="cmp-progress"><span class="cmp-spinner" aria-hidden="true"></span><span>Загружаем оба профиля и сравниваем библиотеки...</span></div>`
            : ""
        }
      </section>

      ${cmpState.result ? renderResults(cmpState.result) : renderEmptyState()}
    </div>
  `;

  bindEvents();

  if (hadSearchFocus) {
    const newSearch = container.querySelector<HTMLInputElement>("#cmpTableSearch");
    if (newSearch) {
      newSearch.focus();
      if (searchSelStart !== null) {
        newSearch.setSelectionRange(searchSelStart, searchSelStart);
      }
    }
  }
}

function bindEvents(): void {
  if (!container) return;

  const inputA = container.querySelector<HTMLInputElement>("#cmpInputA");
  const inputB = container.querySelector<HTMLInputElement>("#cmpInputB");

  inputA?.addEventListener("input", () => {
    cmpState.inputA = inputA.value;
  });
  inputB?.addEventListener("input", () => {
    cmpState.inputB = inputB.value;
  });

  container.querySelector<HTMLFormElement>("#cmpForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    void runComparison(inputA?.value ?? cmpState.inputA, inputB?.value ?? cmpState.inputB);
  });

  container.querySelector<HTMLButtonElement>("#cmpBtnSwap")?.addEventListener("click", () => {
    const curA = inputA?.value ?? cmpState.inputA;
    const curB = inputB?.value ?? cmpState.inputB;
    cmpState.inputA = curB;
    cmpState.inputB = curA;
    if (cmpState.profileA && cmpState.profileB) {
      const tmp = cmpState.profileA;
      cmpState.profileA = cmpState.profileB;
      cmpState.profileB = tmp;
      cmpState.result = compareProfiles(cmpState.profileA, cmpState.profileB, {
        hasGenreData: cmpState.hasGenreData,
      });
      syncCompareUrl(cmpState.profileA.steamId, cmpState.profileB.steamId);
    }
    render();
  });

  container.querySelector<HTMLButtonElement>("#cmpFillCurrentA")?.addEventListener("click", () => {
    if (!appState.steamId) return;
    cmpState.inputA = appState.steamId;
    render();
  });

  container.querySelector<HTMLButtonElement>("#cmpFillCurrentB")?.addEventListener("click", () => {
    if (!appState.steamId) return;
    cmpState.inputB = appState.steamId;
    render();
  });

  container.querySelector<HTMLButtonElement>("#cmpBtnShare")?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      const btn = container?.querySelector<HTMLButtonElement>("#cmpBtnShare");
      if (btn) {
        btn.textContent = "Ссылка скопирована";
        setTimeout(() => {
          btn.textContent = "Скопировать ссылку";
        }, 1600);
      }
    } catch {
      // ignore
    }
  });

  container.querySelectorAll<HTMLButtonElement>(".cmp-filter-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      const f = btn.dataset.filter as TableFilter | undefined;
      if (!f || f === cmpState.filter) return;
      cmpState.filter = f;
      cmpState.limit = INITIAL_LIMIT;
      render();
    });
  });

  container.querySelector<HTMLInputElement>("#cmpTableSearch")?.addEventListener("input", (e) => {
    cmpState.search = (e.target as HTMLInputElement).value;
    cmpState.limit = INITIAL_LIMIT;
    updateTableRowsInPlace();
  });

  container.querySelectorAll<HTMLButtonElement>(".dt-sort-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const field = btn.dataset.sort as SortField | undefined;
      if (!field) return;
      if (cmpState.sortField === field) {
        cmpState.sortDir = cmpState.sortDir === "desc" ? "asc" : "desc";
      } else {
        cmpState.sortField = field;
        cmpState.sortDir = field === "name" || field === "genre" ? "asc" : "desc";
      }
      render();
    });
  });

  bindMoreButtons();
}

export const compareView: ViewModule = {
  mount(root: HTMLElement, _state: AppState): void {
    container = root;
    const params = new URLSearchParams(window.location.search);
    const urlA = params.get("a")?.trim() ?? "";
    const urlB = params.get("b")?.trim() ?? "";

    if (urlA && urlB && !cmpState.result && !cmpState.loading) {
      void runComparison(urlA, urlB);
      return;
    }
    if (urlA && !cmpState.inputA) cmpState.inputA = urlA;
    if (urlB && !cmpState.inputB) cmpState.inputB = urlB;

    render();
  },

  onDataUpdate(): void {
    // Re-render to reflect newly loaded main profile quick-fill chip if needed
    if (!cmpState.loading) render();
  },

  unmount(): void {
    container = null;
  },
};
