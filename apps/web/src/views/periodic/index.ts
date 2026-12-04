import "./style.css";
import { getRegionConfig, type AppState, type ClientGame } from "../../store/appStore.js";
import { closeModal } from "../../ui/modal.js";
import { attachCoverFallback, coverUrls, esc, fmtMoney, headerUrl } from "../../utils/format.js";
import type { ViewModule } from "../types.js";

const PT_POS: Record<number, [number, number]> = {
  1: [1, 1], 2: [1, 18], 55: [6, 1], 56: [6, 2], 87: [7, 1], 88: [7, 2],
};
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

function computeShells(z: number): number[] {
  const caps = [2, 8, 18, 32, 32, 18, 8];
  const out: number[] = [];
  let rem = Math.max(1, z);
  for (const cap of caps) {
    if (rem <= 0) break;
    const t = Math.min(rem, cap);
    out.push(t);
    rem -= t;
  }
  if (rem > 0) out.push(rem);
  return out;
}

function buildAtomSVG(g: ClientGame): string {
  const clr = g.color || "#38BDF8";
  const z = g.rank;
  const shells = computeShells(z);
  const orbitCount = Math.min(Math.max(shells.length, 2), 4);
  const angles = orbitCount === 2 ? [-32, 32] : orbitCount === 3 ? [0, 60, 120] : [0, 45, 90, 135];
  const uid = `pt_a_${g.appid}_${Date.now()}`;
  const nucN = Math.min(4 + Math.floor(Math.log2(z + 1) * 2.2), 14);

  let nuc = "";
  for (let i = 0; i < nucN; i++) {
    const ring = i === 0 ? 0 : i < 7 ? 7.5 : 13.5;
    const th = i === 0 ? 0 : i * 2.39996;
    const nx = (100 + ring * Math.cos(th)).toFixed(1);
    const ny = (100 + ring * Math.sin(th)).toFixed(1);
    const isP = i % 2 === 0;
    nuc += `<circle cx="${nx}" cy="${ny}" r="5.1" fill="${isP ? clr : "#94A3B8"}" stroke="${isP ? "#FFFFFF" : "#334155"}" stroke-width="0.7" opacity="0.95"/>`;
  }

  let orb = "";
  let ele = "";
  angles.forEach((deg, idx) => {
    const rx = 74 - idx * 3;
    const ry = 27 + (idx % 2) * 5;
    const pid = `${uid}_o_${idx}`;
    const d = `M ${100 - rx},100 A ${rx},${ry} 0 1,0 ${100 + rx},100 A ${rx},${ry} 0 1,0 ${100 - rx},100`;
    orb += `<g transform="rotate(${deg} 100 100)"><path id="${pid}" d="${d}" fill="none" stroke="${clr}" stroke-opacity="0.35" stroke-width="1.4" stroke-dasharray="${idx % 2 ? "3 2" : "none"}"/></g>`;
    const cnt = Math.min(Math.max(1, Math.ceil((shells[idx] ?? 1) / 6)), 3);
    const dur = (3.4 + idx * 1.05).toFixed(2);
    for (let e = 0; e < cnt; e++) {
      const beg = (-e * (Number.parseFloat(dur) / cnt)).toFixed(2);
      ele += `<g transform="rotate(${deg} 100 100)"><circle r="4.2" fill="#FFFFFF" stroke="${clr}" stroke-width="1.6" filter="url(#${uid}_g)"><animateMotion dur="${dur}s" repeatCount="indefinite" begin="${beg}s"><mpath href="#${pid}"/></animateMotion></circle></g>`;
    }
  });

  return `<svg viewBox="0 0 200 200" width="154" height="154" xmlns="http://www.w3.org/2000/svg">
    <defs><filter id="${uid}_g" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    ${orb}<g class="pt-nuc-spin" filter="url(#${uid}_g)">${nuc}</g>
    <circle cx="100" cy="100" r="14" fill="rgba(7,11,20,0.72)" stroke="${clr}" stroke-width="1"/>
    <text x="100" y="105" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="900">${esc(g.symbol)}</text>
    ${ele}
  </svg>`;
}

function openElementModal(g: ClientGame, state: AppState): void {
  const modalCard = document.getElementById("modalCard");
  const modalContent = document.getElementById("modalContent");
  const modalBackdrop = document.getElementById("modalBackdrop");
  if (!modalCard || !modalContent || !modalBackdrop) return;

  const totalH = state.games.reduce((s, x) => s + x.hours, 0);
  const pct = totalH > 0 ? ((g.hours / totalH) * 100).toFixed(2) : "0.00";
  const clr = state.isCrt ? "#80FFB2" : g.color || "#38BDF8";
  const shells = computeShells(g.rank);
  const neutrons = Math.round(g.rank * 1.15);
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
        <div class="m-st"><div class="m-st-l">Цена / Рейтинг</div><div class="m-st-v">${esc(priceLabel)}</div></div>
      </div>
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
  modalBackdrop.classList.add("open");
}

function fmtShortH(g: ClientGame): string {
  return g.hours >= 100
    ? `${Math.round(g.hours)}ч`
    : g.hours >= 1
      ? `${g.hours.toFixed(1)}ч`
      : `${g.mins}м`;
}

let currentRoot: HTMLElement | null = null;
let activeGenre: string | null = null;
let onlyTitans = false;
let showIsotopes = true;
let minimalMode = false;
let searchQ = "";

function renderTable(root: HTMLElement, state: AppState): void {
  const played = state.games.filter((g) => g.mins > 0);
  const titansCnt = played.filter((g) => g.hours >= 100).length;

  root.innerHTML = `
    <div class="pt-toolbar">
      <div class="pt-search"><input id="ptSearch" type="text" value="${esc(searchQ)}" placeholder="Поиск по названию, 2-буквенному символу (Bg, Do, Ck) или тегу..."></div>
      <button type="button" id="ptBtnCov" class="pt-btn ${!minimalMode ? "active" : ""}">${minimalMode ? "⚗️ Химический режим" : "🖼️ Обложки: ВКЛ"}</button>
      <button type="button" id="ptBtnIso" class="pt-btn ${showIsotopes ? "active" : ""}">${showIsotopes ? `⚛️ Все игры (${played.length})` : "🧪 Только 118 элементов"}</button>
      <button type="button" id="ptBtnTit" class="pt-btn ${onlyTitans ? "active" : ""}">🌟 Титаны 100+ ч (${titansCnt})</button>
      <button type="button" id="ptBtnRst" class="pt-btn">↺ Сбросить</button>
    </div>

    <div id="ptWrap" class="pt-scroll ${minimalMode ? "pt-minimal" : ""}">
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
      <div id="ptIsoSec" class="pt-iso-sec ${!showIsotopes ? "hidden" : ""}">
        <div id="ptIsoHead" class="pt-iso-head"></div>
        <div id="ptIsoGrid" class="pt-iso-grid"></div>
      </div>
    </div>
  `;

  const grid = root.querySelector<HTMLElement>("#ptGrid");
  const isoGrid = root.querySelector<HTMLElement>("#ptIsoGrid");
  const sample = root.querySelector<HTMLElement>("#ptSample");
  if (!grid || !isoGrid || !sample) return;

  function updateSample(g: ClientGame): void {
    if (!sample) return;
    sample.style.borderColor = g.color;
    sample.innerHTML = `<img id="ptScImg" alt=""><div class="pt-sc-ov"></div><div class="pt-sc-top"><span>#${g.rank}</span><span style="color:${g.color}">${g.hours.toFixed(1)} ч</span></div><div class="pt-sc-sym">${esc(g.symbol)}</div><div class="pt-sc-bot"><div class="pt-sc-nm">${esc(g.shortName)}</div><div class="pt-sc-ht">${esc(g.genre)}</div></div>`;
    const imgEl = sample.querySelector<HTMLImageElement>("#ptScImg");
    if (imgEl) attachCoverFallback(imgEl, coverUrls(g.appid));
  }

  let isoCnt = 0;
  let isoHrs = 0;
  for (const g of played) {
    const z = g.rank;
    const isIso = z > 118;
    const el = document.createElement("div");
    el.className = "pt-tile" + (g.hours >= 100 ? " titan" : "");
    el.style.setProperty("--el-clr", g.color);
    el.dataset.appid = String(g.appid);
    const pos = PT_POS[z];
    if (!isIso && pos) {
      el.style.gridRow = String(pos[0]);
      el.style.gridColumn = String(pos[1]);
    }

    const img = document.createElement("img");
    img.className = "pt-cov";
    img.loading = "lazy";
    img.alt = g.shortName;
    attachCoverFallback(img, coverUrls(g.appid));

    el.innerHTML = `<div class="pt-vig"></div><div class="pt-t-top"><span class="pt-t-num">${z}</span><span class="pt-t-hrs">${fmtShortH(g)}</span></div><div class="pt-t-sym">${esc(g.symbol)}</div><div class="pt-t-nm" title="${esc(g.name)}">${esc(g.shortName)}</div>`;
    el.prepend(img);
    el.addEventListener("mouseenter", () => updateSample(g));
    el.addEventListener("click", () => openElementModal(g, state));

    if (isIso) {
      isoGrid.appendChild(el);
      isoCnt++;
      isoHrs += g.hours;
    } else {
      grid.appendChild(el);
    }
  }

  const isoSec = root.querySelector<HTMLElement>("#ptIsoSec");
  const isoHead = root.querySelector<HTMLElement>("#ptIsoHead");
  if (isoCnt === 0) isoSec?.classList.add("hidden");
  else if (isoHead) {
    isoHead.textContent = `Короткоживущие изотопы (#119–#${118 + isoCnt} • ${isoCnt} игр • ${isoHrs.toFixed(1)} ч)`;
  }
  if (played[0]) updateSample(played[0]);

  const pillsWrap = root.querySelector<HTMLElement>("#ptPills");
  const playedGenres = state.genres.filter((gr) => gr.played > 0);
  if (pillsWrap) {
    for (const gr of playedGenres) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pt-pill" + (activeGenre === gr.name ? " selected" : "");
      b.style.setProperty("--pill-clr", gr.color);
      b.dataset.genre = gr.name;
      b.innerHTML = `<span class="pt-dot"></span><span>${esc(gr.name)}</span><span style="opacity:0.65;font-size:10px">(${gr.played})</span>`;
      b.addEventListener("click", () => {
        activeGenre = activeGenre === gr.name ? null : gr.name;
        applyFilters();
      });
      pillsWrap.appendChild(b);
    }
  }

  const gameByAppid = new Map(played.map((g) => [g.appid, g]));
  function applyFilters(): void {
    const q = searchQ.trim().toLowerCase();
    let matched = 0;
    root.querySelectorAll<HTMLElement>(".pt-pill").forEach((p) => {
      p.classList.toggle("selected", p.dataset.genre === activeGenre);
    });
    root.querySelectorAll<HTMLElement>(".pt-tile").forEach((tile) => {
      const g = gameByAppid.get(Number(tile.dataset.appid));
      if (!g) return;
      const vis =
        (!activeGenre || g.genre === activeGenre) &&
        (!onlyTitans || g.hours >= 100) &&
        (!q ||
          g.name.toLowerCase().includes(q) ||
          g.symbol.toLowerCase() === q ||
          g.genre.toLowerCase().includes(q) ||
          g.tags.some((t) => t.toLowerCase().includes(q)));
      tile.classList.toggle("dimmed", !vis);
      if (vis && (showIsotopes || g.rank <= 118)) matched++;
    });
    const cntEl = root.querySelector<HTMLElement>("#ptVisCnt");
    if (cntEl) cntEl.textContent = `Выбрано: ${matched}`;
  }

  const searchInput = root.querySelector<HTMLInputElement>("#ptSearch");
  searchInput?.addEventListener("input", () => {
    searchQ = searchInput.value;
    applyFilters();
  });

  const btnCov = root.querySelector<HTMLButtonElement>("#ptBtnCov");
  btnCov?.addEventListener("click", () => {
    minimalMode = !minimalMode;
    root.querySelector("#ptWrap")?.classList.toggle("pt-minimal", minimalMode);
    btnCov.classList.toggle("active", !minimalMode);
    btnCov.textContent = minimalMode ? "⚗️ Химический режим" : "🖼️ Обложки: ВКЛ";
  });

  const btnIso = root.querySelector<HTMLButtonElement>("#ptBtnIso");
  btnIso?.addEventListener("click", () => {
    showIsotopes = !showIsotopes;
    isoSec?.classList.toggle("hidden", !showIsotopes || isoCnt === 0);
    btnIso.classList.toggle("active", showIsotopes);
    btnIso.textContent = showIsotopes ? `⚛️ Все игры (${played.length})` : "🧪 Только 118 элементов";
    applyFilters();
  });

  const btnTit = root.querySelector<HTMLButtonElement>("#ptBtnTit");
  btnTit?.addEventListener("click", () => {
    onlyTitans = !onlyTitans;
    btnTit.classList.toggle("active", onlyTitans);
    applyFilters();
  });

  root.querySelector<HTMLButtonElement>("#ptBtnRst")?.addEventListener("click", () => {
    activeGenre = null;
    onlyTitans = false;
    searchQ = "";
    if (searchInput) searchInput.value = "";
    btnTit?.classList.remove("active");
    applyFilters();
  });

  applyFilters();
}

export const periodicView: ViewModule = {
  mount(root, state) {
    currentRoot = root;
    renderTable(root, state);
  },
  onDataUpdate(state) {
    if (currentRoot) renderTable(currentRoot, state);
  },
  unmount() {
    currentRoot = null;
  },
};
