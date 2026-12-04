import "./style.css";
import type { TierRank } from "@steam-hub/shared";
import { idbGet, idbSet } from "../../storage/idbCache.js";
import { getRegionConfig, type AppState, type ClientGame } from "../../store/appStore.js";
import { closeModal } from "../../ui/modal.js";
import { attachCoverFallback, coverUrls, esc, fmtMoney, headerUrl } from "../../utils/format.js";
import type { ViewModule } from "../types.js";

interface TierMeta {
  id: TierRank;
  title: string;
  range: string;
  grad: string;
  color: string;
}

const TIERS: readonly TierMeta[] = [
  { id: "S", title: "Легенды", range: "100+ ч", grad: "linear-gradient(135deg, #FF4D6D 0%, #F59E0B 100%)", color: "#FF5E78" },
  { id: "A", title: "Фавориты", range: "40–100 ч", grad: "linear-gradient(135deg, #FB923C 0%, #EA580C 100%)", color: "#FB923C" },
  { id: "B", title: "Отлично зашло", range: "15–40 ч", grad: "linear-gradient(135deg, #FACC15 0%, #CA8A04 100%)", color: "#FACC15" },
  { id: "C", title: "Поиграл", range: "5–15 ч", grad: "linear-gradient(135deg, #34D399 0%, #059669 100%)", color: "#34D399" },
  { id: "D", title: "Попробовал", range: "1–5 ч", grad: "linear-gradient(135deg, #38BDF8 0%, #0284C7 100%)", color: "#38BDF8" },
  { id: "E", title: "Заглянул", range: "< 1 ч", grad: "linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)", color: "#A855F7" },
  { id: "F", title: "Не запускал", range: "0 ч", grad: "linear-gradient(135deg, #64748B 0%, #334155 100%)", color: "#94A3B8" },
];

const F_PREVIEW_LIMIT = 28;
let currentRoot: HTMLElement | null = null;
let currentState: AppState | null = null;
let searchQ = "";
let activeGenre = "";
let sortBy = "hours";
let cardSize = "size-md";
let showF = true;
let dragOn = true;
let fExpanded = false;
let draggedAppid: number | null = null;
let customOverrides: Record<string, TierRank> = {};

function storageKey(steamId: string): string {
  return `tiers_v2:${steamId}`;
}

function getTierOf(g: ClientGame): TierRank {
  return customOverrides[String(g.appid)] ?? g.tier;
}

function setTierOf(g: ClientGame, newTier: TierRank): void {
  if (newTier === g.tier) delete customOverrides[String(g.appid)];
  else customOverrides[String(g.appid)] = newTier;
  if (currentState) void idbSet(storageKey(currentState.steamId), customOverrides, 0);
}

function fmtPillH(g: ClientGame): string {
  return g.mins <= 0
    ? "0 ч"
    : g.hours >= 100
      ? `${Math.round(g.hours)} ч`
      : g.hours >= 1
        ? `${g.hours.toFixed(1)} ч`
        : `${g.mins} м`;
}

function openTierModal(g: ClientGame, state: AppState, onMoved: () => void): void {
  const modalCard = document.getElementById("modalCard");
  const modalContent = document.getElementById("modalContent");
  const modalBackdrop = document.getElementById("modalBackdrop");
  if (!modalCard || !modalContent || !modalBackdrop) return;

  const curTier = getTierOf(g);
  const tm = TIERS.find((t) => t.id === curTier) ?? TIERS[6]!;
  const totalH = state.games.reduce((s, x) => s + x.hours, 0);
  const pct = totalH > 0 ? ((g.hours / totalH) * 100).toFixed(2) : "0.00";
  const clr = state.isCrt ? "#80FFB2" : g.color || "#38BDF8";
  const tagsHtml = g.tags.map((t) => `<span class="m-tag">#${esc(t)}</span>`).join("");
  const priceLabel = g.rating
    ? `★ ${g.rating}%`
    : g.price !== null
      ? g.price === 0
        ? "Free"
        : fmtMoney(g.price, getRegionConfig(), true)
      : "Н/Д";

  modalCard.style.borderColor = clr;
  modalContent.innerHTML = `
    <div class="modal-banner">
      <button type="button" class="modal-close" data-close-modal>✕</button>
      <img src="${headerUrl(g.appid)}" alt="${esc(g.name)}">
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
        <div class="m-st"><div class="m-st-l">Цена / Рейтинг</div><div class="m-st-v">${esc(priceLabel)}</div></div>
      </div>
      <div class="m-desc">${g.desc ? esc(g.desc) : "Описание подгружается из Steam Store API или отсутствует."}</div>
      ${tagsHtml ? `<div class="m-tags">${tagsHtml}</div>` : ""}
      <div class="m-links">
        <a class="m-btn-st" href="https://store.steampowered.com/app/${g.appid}/" target="_blank" rel="noopener">Открыть в Steam ↗</a>
        <a class="m-btn-db" href="https://steamdb.info/app/${g.appid}/" target="_blank" rel="noopener">Открыть на SteamDB ↗</a>
      </div>
    </div>`;

  modalContent.querySelector<HTMLImageElement>("img")?.addEventListener("error", (e) => {
    (e.currentTarget as HTMLImageElement).style.display = "none";
  });
  modalContent.querySelector("[data-close-modal]")?.addEventListener("click", closeModal);

  const mb = modalContent.querySelector("#tlMoveBar");
  if (mb) {
    for (const t of TIERS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "tl-mt-btn" + (curTier === t.id ? " cur" : "");
      b.style.setProperty("--mt-clr", t.color);
      b.textContent = t.id;
      b.addEventListener("click", () => {
        setTierOf(g, t.id);
        onMoved();
        openTierModal(g, state, onMoved);
      });
      mb.appendChild(b);
    }
  }
  modalBackdrop.classList.add("open");
}

function renderBoard(root: HTMLElement, state: AppState): void {
  const board = root.querySelector<HTMLElement>("#tlBoard");
  const powerBar = root.querySelector<HTMLElement>("#tlPowerBar");
  const powerLeg = root.querySelector<HTMLElement>("#tlPowerLeg");
  if (!board || !powerBar || !powerLeg) return;

  const q = searchQ.trim().toLowerCase();
  const filtered = state.games.filter((g) => {
    if (activeGenre && g.genre !== activeGenre) return false;
    if (!q) return true;
    return (
      g.name.toLowerCase().includes(q) ||
      g.genre.toLowerCase().includes(q) ||
      g.tags.some((t) => t.toLowerCase().includes(q))
    );
  });

  const shownCnt = showF ? filtered.length : filtered.filter((g) => getTierOf(g) !== "F").length;
  const visBadge = root.querySelector("#tlVisBadge");
  if (visBadge) visBadge.textContent = `Показано игр: ${shownCnt} из ${state.games.length}`;

  powerBar.innerHTML = "";
  powerLeg.innerHTML = "";
  const totalH = filtered.reduce((s, g) => s + g.hours, 0);

  for (const t of TIERS) {
    const list = filtered.filter((g) => getTierOf(g) === t.id);
    const hrs = list.reduce((s, g) => s + g.hours, 0);
    const pct = totalH > 0 ? (hrs / totalH) * 100 : 0;
    if (t.id !== "F" && pct > 0.15) {
      const seg = document.createElement("div");
      seg.className = "tl-pb-seg";
      seg.style.width = `${pct}%`;
      seg.style.background = t.grad;
      seg.title = `${t.id}-тир: ${list.length} игр • ${hrs.toFixed(1)} ч (${pct.toFixed(1)}%)`;
      seg.addEventListener("click", () => {
        board.querySelector(`.tl-row[data-tier="${t.id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      powerBar.appendChild(seg);
    }
    const it = document.createElement("span");
    it.className = "tl-pl-it";
    it.innerHTML = `<span class="tl-pl-dot" style="background:${t.color}"></span><b>${t.id}</b>: ${list.length}${t.id !== "F" ? ` (${pct.toFixed(1)}%)` : ""}`;
    powerLeg.appendChild(it);
  }

  function sortList(arr: ClientGame[], tid: TierRank): ClientGame[] {
    return arr.slice().sort((a, b) => {
      if (sortBy === "hours") {
        return tid === "F"
          ? (b.rating ?? -1) - (a.rating ?? -1)
          : b.mins - a.mins || (b.rating ?? -1) - (a.rating ?? -1);
      }
      if (sortBy === "rating") return (b.rating ?? -1) - (a.rating ?? -1) || b.mins - a.mins;
      if (sortBy === "price") return (b.price ?? -1) - (a.price ?? -1) || b.mins - a.mins;
      return a.shortName.localeCompare(b.shortName);
    });
  }

  board.innerHTML = "";
  for (const t of TIERS) {
    if (t.id === "F" && !showF) continue;
    const tGames = sortList(filtered.filter((g) => getTierOf(g) === t.id), t.id);
    const tHrs = tGames.reduce((s, g) => s + g.hours, 0);

    const row = document.createElement("div");
    row.className = "tl-row";
    row.dataset.tier = t.id;
    row.style.setProperty("--tier-grad", t.grad);
    row.style.setProperty("--tier-clr", t.color);

    row.addEventListener("dragover", (e) => {
      if (!dragOn) return;
      e.preventDefault();
      row.classList.add("drag-over");
    });
    row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
    row.addEventListener("drop", (e) => {
      e.preventDefault();
      row.classList.remove("drag-over");
      const raw = e.dataTransfer?.getData("text/plain");
      const aid = Number(raw || draggedAppid);
      const gm = state.games.find((x) => x.appid === aid);
      if (gm && getTierOf(gm) !== t.id) {
        setTierOf(gm, t.id);
        renderBoard(root, state);
      }
    });

    const badge = document.createElement("div");
    badge.className = "tl-badge";
    badge.innerHTML = `<div class="tl-b-let">${t.id}</div><div class="tl-b-ttl">${t.title}</div><div class="tl-b-rng">${t.range}</div><div class="tl-b-st">${t.id === "F" ? `${tGames.length} игр` : `${tGames.length} игр<br>${tHrs.toFixed(1)} ч`}</div>`;

    const content = document.createElement("div");
    content.className = "tl-content";
    const cw = document.createElement("div");
    cw.className = "tl-cards";

    if (tGames.length === 0) {
      cw.innerHTML = `<div class="tl-empty">Нет игр по текущим фильтрам (можно перетащить сюда игру мышкой)</div>`;
      content.appendChild(cw);
    } else {
      const trunc = t.id === "F" && !fExpanded && !q && !activeGenre && tGames.length > F_PREVIEW_LIMIT;
      const slice = trunc ? tGames.slice(0, F_PREVIEW_LIMIT) : tGames;
      for (const g of slice) {
        const card = document.createElement("div");
        card.className = "tl-card";
        card.style.setProperty("--g-clr", g.color);
        card.style.setProperty("--tier-clr", t.color);
        card.draggable = dragOn;

        const img = document.createElement("img");
        img.className = "tl-cov";
        img.loading = "lazy";
        img.alt = g.shortName;
        attachCoverFallback(img, coverUrls(g.appid));

        const rateHtml = g.rating ? `<span class="tl-rate">★${Math.round(g.rating)}%</span>` : "";
        card.innerHTML = `<div class="tl-vig"></div><div class="tl-top">${rateHtml}<span class="tl-hrs">${fmtPillH(g)}</span></div><div class="tl-bot"><div class="tl-title" title="${esc(g.name)}">${esc(g.shortName)}</div><div class="tl-genre">${esc(g.genre)}</div></div>`;
        card.prepend(img);

        card.addEventListener("click", () => openTierModal(g, state, () => renderBoard(root, state)));
        card.addEventListener("dragstart", (e) => {
          if (!dragOn) {
            e.preventDefault();
            return;
          }
          draggedAppid = g.appid;
          card.classList.add("dragging");
          e.dataTransfer?.setData("text/plain", String(g.appid));
        });
        card.addEventListener("dragend", () => {
          card.classList.remove("dragging");
          draggedAppid = null;
          board.querySelectorAll(".tl-row.drag-over").forEach((r) => r.classList.remove("drag-over"));
        });
        cw.appendChild(card);
      }
      content.appendChild(cw);

      if (trunc) {
        const eb = document.createElement("button");
        eb.type = "button";
        eb.className = "tl-expand-btn";
        eb.textContent = `▼ Показать все ${tGames.length} игр в F-тире (сейчас первые ${F_PREVIEW_LIMIT})`;
        eb.addEventListener("click", () => {
          fExpanded = true;
          renderBoard(root, state);
        });
        content.appendChild(eb);
      } else if (t.id === "F" && fExpanded && !q && !activeGenre && tGames.length > F_PREVIEW_LIMIT) {
        const cb = document.createElement("button");
        cb.type = "button";
        cb.className = "tl-expand-btn";
        cb.textContent = `▲ Свернуть F-тир до ${F_PREVIEW_LIMIT} игр`;
        cb.addEventListener("click", () => {
          fExpanded = false;
          renderBoard(root, state);
        });
        content.appendChild(cb);
      }
    }

    row.appendChild(badge);
    row.appendChild(content);
    board.appendChild(row);
  }
}

function populateGenreSelect(root: HTMLElement, state: AppState): void {
  const sel = root.querySelector<HTMLSelectElement>("#tlGenreSel");
  if (!sel) return;
  const prev = activeGenre;
  sel.innerHTML = `<option value="">Все жанры (${state.genres.length})</option>`;
  for (const gr of state.genres) {
    const o = document.createElement("option");
    o.value = gr.name;
    o.textContent = `${gr.name} (${gr.total})`;
    sel.appendChild(o);
  }
  sel.value = prev;
}

export const tierlistView: ViewModule = {
  mount(root, state) {
    currentRoot = root;
    currentState = state;
    customOverrides = {};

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
          <option value="price">Сортировка: По цене ↓</option>
          <option value="name">Сортировка: По алфавиту A–Z</option>
        </select>
        <div class="tl-size-grp">
          <button type="button" class="tl-btn ${cardSize === "size-sm" ? "active" : ""}" data-sz="size-sm">S</button>
          <button type="button" class="tl-btn ${cardSize === "size-md" ? "active" : ""}" data-sz="size-md">M</button>
          <button type="button" class="tl-btn ${cardSize === "size-lg" ? "active" : ""}" data-sz="size-lg">L</button>
        </div>
        <button type="button" id="tlBtnF" class="tl-btn ${showF ? "active" : ""}">${showF ? "📦 F-тир: Виден" : "📦 F-тир: Скрыт"}</button>
        <button type="button" id="tlBtnDrag" class="tl-btn ${dragOn ? "active" : ""}">${dragOn ? "✋ Перетаскивание: ВКЛ" : "🔒 Перетаскивание: ВЫКЛ"}</button>
        <button type="button" id="tlBtnRst" class="tl-btn">↺ Сбросить</button>
      </div>

      <div id="tlBoard" class="tl-board ${cardSize}"></div>
    `;

    populateGenreSelect(root, state);
    const sortSel = root.querySelector<HTMLSelectElement>("#tlSortSel");
    if (sortSel) sortSel.value = sortBy;

    const searchInput = root.querySelector<HTMLInputElement>("#tlSearch");
    searchInput?.addEventListener("input", () => {
      searchQ = searchInput.value;
      renderBoard(root, state);
    });

    const genreSel = root.querySelector<HTMLSelectElement>("#tlGenreSel");
    genreSel?.addEventListener("change", () => {
      activeGenre = genreSel.value;
      renderBoard(root, state);
    });

    sortSel?.addEventListener("change", () => {
      sortBy = sortSel.value;
      renderBoard(root, state);
    });

    root.querySelectorAll<HTMLElement>(".tl-size-grp .tl-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        cardSize = btn.dataset.sz ?? "size-md";
        const b = root.querySelector("#tlBoard");
        b?.classList.remove("size-sm", "size-md", "size-lg");
        b?.classList.add(cardSize);
        root.querySelectorAll(".tl-size-grp .tl-btn").forEach((x) => x.classList.remove("active"));
        btn.classList.add("active");
      });
    });

    const btnF = root.querySelector<HTMLButtonElement>("#tlBtnF");
    btnF?.addEventListener("click", () => {
      showF = !showF;
      btnF.classList.toggle("active", showF);
      btnF.textContent = showF ? "📦 F-тир: Виден" : "📦 F-тир: Скрыт";
      renderBoard(root, state);
    });

    const btnDrag = root.querySelector<HTMLButtonElement>("#tlBtnDrag");
    btnDrag?.addEventListener("click", () => {
      dragOn = !dragOn;
      btnDrag.classList.toggle("active", dragOn);
      btnDrag.textContent = dragOn ? "✋ Перетаскивание: ВКЛ" : "🔒 Перетаскивание: ВЫКЛ";
      renderBoard(root, state);
    });

    root.querySelector("#tlBtnRst")?.addEventListener("click", () => {
      customOverrides = {};
      void idbSet(storageKey(state.steamId), customOverrides, 0);
      searchQ = "";
      activeGenre = "";
      sortBy = "hours";
      showF = true;
      fExpanded = false;
      if (searchInput) searchInput.value = "";
      if (genreSel) genreSel.value = "";
      if (sortSel) sortSel.value = "hours";
      if (btnF) {
        btnF.classList.add("active");
        btnF.textContent = "📦 F-тир: Виден";
      }
      renderBoard(root, state);
    });

    renderBoard(root, state);
    void idbGet<Record<string, TierRank>>(storageKey(state.steamId)).then((saved) => {
      if (saved && currentRoot === root) {
        customOverrides = saved;
        renderBoard(root, state);
      }
    });
  },

  onDataUpdate(state) {
    currentState = state;
    if (currentRoot) {
      populateGenreSelect(currentRoot, state);
      renderBoard(currentRoot, state);
    }
  },

  unmount() {
    currentRoot = null;
  },
};
