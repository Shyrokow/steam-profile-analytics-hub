import "./style.css";
import { REGIONS, type RegionId } from "@steam-hub/shared";
import {
  getRegionConfig,
  setRegion,
  type AppState,
  type ClientGame,
  type ClientGenreStat,
} from "../../store/appStore.js";
import { openGameModal, openGamesListModal } from "../../ui/modal.js";
import { esc, fmtMoney, fmtNum, headerUrl } from "../../utils/format.js";
import type { ViewModule } from "../types.js";

interface SpecParticle {
  u: number;
  vRel: number;
  ridge: number;
  r: number;
  ph: number;
  sp: number;
  drift: number;
  gIdx: number;
}

interface GlobeStar {
  lat: number;
  lon: number;
  size: number;
  genre: string;
  color: string;
  phase: number;
}

interface TierCanvasItem {
  cv: HTMLCanvasElement;
  pts: Array<{ u: number; v: number; r: number; ph: number; sp: number }>;
  color: string;
}

let rafId: number | null = null;
let animRunning = true;
let activeGenreFilter: string | null = null;
let hoveredSpecIdx = -1;
let hoveredGenreName: string | null = null;
let currentViewMode = "both";
let currentRoot: HTMLElement | null = null;
let currentState: AppState | null = null;

let globeYaw = 0.4;
let globePitch = 0.28;
let globeVelYaw = 0.42;
let globeDrag = false;
let globeLX = 0;
let globeLY = 0;
let specReveal = 0;
let scanPos = 0;
let specParticles: SpecParticle[] = [];
let globeStars: GlobeStar[] = [];
let tierCanvases: TierCanvasItem[] = [];
let top24: ClientGame[] = [];
let normHeights: number[] = [];

function computeMetrics(state: AppState) {
  const games = state.games;
  const played = games.filter((g) => g.mins > 0);
  const unplayed = games.filter((g) => g.mins === 0);
  const totalHours = games.reduce((s, g) => s + g.hours, 0);
  const totalDays = totalHours / 24;
  const totalPrice = games.reduce((s, g) => s + (g.price ?? 0), 0);
  const backlogPrice = unplayed.reduce((s, g) => s + (g.price ?? 0), 0);
  const rated = games.filter((g) => g.rating != null);
  const avgRating =
    rated.length > 0 ? rated.reduce((s, g) => s + (g.rating ?? 0), 0) / rated.length : 85.0;

  const catDefs: Array<{ name: string; color: string; match: (g: ClientGame) => boolean }> = [
    { name: "В топе (100+ ч)", color: "#38BDF8", match: (g) => g.hours >= 100 },
    { name: "Активно (20–100 ч)", color: "#A855F7", match: (g) => g.hours >= 20 && g.hours < 100 },
    { name: "Играл (5–20 ч)", color: "#FACC15", match: (g) => g.hours >= 5 && g.hours < 20 },
    { name: "Попробовал (< 5 ч)", color: "#34D399", match: (g) => g.mins > 0 && g.hours < 5 },
    { name: "Не запускалась", color: "#475569", match: (g) => g.mins === 0 },
  ];
  const categories = catDefs.map((cd) => {
    const sub = games.filter(cd.match);
    const h = sub.reduce((s, g) => s + g.hours, 0);
    return {
      name: cd.name,
      color: cd.color,
      games: sub.length,
      gamesPct: games.length ? (sub.length / games.length) * 100 : 0,
      hours: h,
      hoursPct: totalHours > 0 ? (h / totalHours) * 100 : 0,
    };
  });

  const tierDefs = [
    { id: "S", range: "100+ ч", color: "#FF5E78" },
    { id: "A", range: "40–100 ч", color: "#FB923C" },
    { id: "B", range: "15–40 ч", color: "#FACC15" },
    { id: "C", range: "5–15 ч", color: "#34D399" },
    { id: "D", range: "1–5 ч", color: "#38BDF8" },
    { id: "E", range: "< 1 ч", color: "#A855F7" },
    { id: "F", range: "0 ч", color: "#94A3B8" },
  ] as const;
  const tiers = tierDefs.map((td) => ({
    ...td,
    count: games.filter((g) => g.tier === td.id).length,
  }));

  const topG = state.genres[0] ?? {
    name: "Экшен и приключения",
    color: "#2DD4BF",
    hours: 0,
    pct: 0,
    played: 0,
    total: 1,
    unplayed: 0,
  };
  return {
    totalGames: games.length,
    playedCount: played.length,
    unplayedCount: unplayed.length,
    totalHours,
    totalDays,
    totalPrice,
    backlogPrice,
    avgRating,
    titansCount: categories[0]?.games ?? 0,
    titansPct: categories[0]?.hoursPct ?? 0,
    topGenre: topG,
    categories,
    tiers,
    played,
  };
}

function initParticles(playedList: ClientGame[]): void {
  top24 = playedList.slice(0, 24);
  const maxH = Math.max(...top24.map((g) => g.hours), 1);
  normHeights = top24.map((g) => Math.pow(g.hours / maxH, 0.52));
  specParticles = [];
  for (let i = 0; i < 1200; i++) {
    const u = Math.random();
    const idxF = u * Math.max(normHeights.length - 1, 1);
    const i0 = Math.floor(idxF);
    const i1 = Math.min(normHeights.length - 1, i0 + 1);
    const f = idxF - i0;
    const ridge = (normHeights[i0] ?? 0.2) * (1 - f) + (normHeights[i1] ?? 0.2) * f;
    specParticles.push({
      u,
      vRel: Math.pow(Math.random(), 0.48),
      ridge,
      r: 0.75 + Math.random() * 1.5,
      ph: Math.random() * Math.PI * 2,
      sp: 1.2 + Math.random() * 2.4,
      drift: 0.015 + Math.random() * 0.03,
      gIdx: Math.round(idxF),
    });
  }
}

function rebuildGlobeStars(genres: ClientGenreStat[]): void {
  const lats = [-0.45, 0.38, -0.12, 0.58, -0.52, 0.16, -0.28];
  globeStars = genres.slice(0, 7).map((gr, idx) => ({
    lat: lats[idx % 7] ?? 0,
    lon: idx * ((Math.PI * 2) / 7) + 0.35,
    size: 7.5 - idx * 0.45,
    genre: gr.name,
    color: gr.color,
    phase: idx * 1.1,
  }));
}

function project3D(lat: number, lon: number, R: number, cx: number, cy: number) {
  const cosL = Math.cos(lat);
  const sinL = Math.sin(lat);
  const x0 = cosL * Math.sin(lon + globeYaw);
  const y0 = sinL;
  const z0 = cosL * Math.cos(lon + globeYaw);
  const cosP = Math.cos(globePitch);
  const sinP = Math.sin(globePitch);
  return { x: cx + x0 * R, y: cy - (y0 * cosP - z0 * sinP) * R, z: y0 * sinP + z0 * cosP };
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 1.6;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? r : r * 0.25;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGlobe(cv: HTMLCanvasElement | null, nowSec: number, dt: number, isCrt: boolean): void {
  if (!cv) return;
  const rect = cv.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.round(rect.width * dpr);
  const H = Math.round(rect.height * dpr);
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);

  if (animRunning && !globeDrag) {
    globeVelYaw += (0.42 - globeVelYaw) * Math.min(1, dt * 2.5);
    globeYaw += globeVelYaw * dt;
  }

  const cx = W * 0.5;
  const cy = H * 0.5;
  const R = Math.min(W, H) * 0.42;
  const lineMain = isCrt ? "#80FFB2" : "#38BDF8";
  const lineSec = isCrt ? "#56DC8D" : "#A855F7";

  const halo = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, R * 1.24);
  halo.addColorStop(0, isCrt ? "rgba(109,245,164,0.22)" : "rgba(56,189,248,0.20)");
  halo.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isCrt ? "#132219" : "#0D182F";
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  [-1.05, -0.7, -0.35, 0, 0.35, 0.7, 1.05].forEach((lat) => {
    for (let s = 0; s < 44; s++) {
      const p1 = project3D(lat, (s / 44) * Math.PI * 2, R, cx, cy);
      const p2 = project3D(lat, ((s + 1) / 44) * Math.PI * 2, R, cx, cy);
      const z = (p1.z + p2.z) * 0.5;
      ctx.strokeStyle = lat === 0 ? lineMain : lineSec;
      ctx.lineWidth = (z >= 0 ? (lat === 0 ? 1.5 : 1.0) : 0.6) * dpr;
      ctx.globalAlpha = z >= 0 ? 0.45 + 0.48 * z : 0.15;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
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
      ctx.globalAlpha = z >= 0 ? 0.4 + 0.48 * z : 0.14;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 0.95;
  ctx.strokeStyle = lineMain;
  ctx.lineWidth = 1.7 * dpr;
  ctx.shadowColor = lineMain;
  ctx.shadowBlur = 10 * dpr;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  for (const st of globeStars) {
    const p = project3D(st.lat, st.lon, R * 0.96, cx, cy);
    if (p.z < -0.15) continue;
    const focus = hoveredGenreName === st.genre || activeGenreFilter === st.genre;
    const tw = 0.72 + 0.28 * Math.sin(nowSec * 3.2 + st.phase);
    const vis = Math.max(0, Math.min(1, (p.z + 0.15) / 0.85));
    const clr = isCrt ? "#E8FFF1" : focus ? "#FFFFFF" : st.color;
    drawStar(
      ctx,
      p.x,
      p.y,
      (st.size + (focus ? 4 : 0)) * dpr * tw * (0.65 + 0.35 * vis),
      clr,
      vis * (focus ? 1 : 0.92),
    );
  }
  ctx.globalAlpha = 1;
}

function drawSpectrum(cv: HTMLCanvasElement | null, nowSec: number, dt: number, isCrt: boolean): void {
  if (!cv || top24.length === 0) return;
  const rect = cv.getBoundingClientRect();
  if (rect.width < 30 || rect.height < 30) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.round(rect.width * dpr);
  const H = Math.round(rect.height * dpr);
  if (cv.width !== W || cv.height !== H) {
    cv.width = W;
    cv.height = H;
  }
  const ctx = cv.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, W, H);

  if (animRunning) {
    specReveal = Math.min(1, specReveal + dt * 1.2);
    scanPos = (scanPos + dt * 0.22) % 1.25;
  }

  const padL = 14 * dpr;
  const padR = 14 * dpr;
  const padT = 16 * dpr;
  const padB = 14 * dpr;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const baseY = H - padB;
  const n = Math.max(top24.length - 1, 1);

  const ridgePts = top24.map((g, i) => {
    const u = i / n;
    const breath = 1 + 0.014 * Math.sin(nowSec * 2.1 - i * 0.35);
    return {
      x: padL + u * plotW,
      y: baseY - (normHeights[i] ?? 0.2) * specReveal * breath * plotH * 0.92,
      g,
    };
  });

  ctx.strokeStyle = isCrt ? "rgba(109,245,164,0.12)" : "rgba(56,189,248,0.11)";
  ctx.lineWidth = 1 * dpr;
  for (let g = 1; g <= 3; g++) {
    const gy = padT + (plotH * g) / 4;
    ctx.beginPath();
    ctx.moveTo(padL, gy);
    ctx.lineTo(W - padR, gy);
    ctx.stroke();
  }

  const firstPt = ridgePts[0];
  const lastPt = ridgePts[ridgePts.length - 1];
  if (firstPt && lastPt) {
    const grad = ctx.createLinearGradient(0, padT, 0, baseY);
    grad.addColorStop(0, isCrt ? "rgba(109,245,164,0.16)" : "rgba(56,189,248,0.26)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(firstPt.x, baseY);
    ridgePts.forEach((p) => ctx.lineTo(p.x, p.y));
    ctx.lineTo(lastPt.x, baseY);
    ctx.closePath();
    ctx.fill();
  }

  for (const p of specParticles) {
    const g = top24[Math.min(p.gIdx, top24.length - 1)];
    if (!g) continue;
    const dim = Boolean(activeGenreFilter && g.genre !== activeGenreFilter);
    const curV = (p.vRel + (animRunning ? (nowSec * p.drift) % 0.12 : 0)) % 1;
    const x = padL + p.u * plotW;
    const y = baseY - curV * p.ridge * specReveal * plotH * 0.92;
    const shim = 0.55 + 0.45 * Math.sin(nowSec * p.sp + p.ph);
    const dScan = Math.abs(p.u - scanPos);
    const boost = dScan < 0.06 ? (1 - dScan / 0.06) * 0.55 : 0;
    ctx.fillStyle = isCrt ? "#9EFFC4" : g.color || "#38BDF8";
    ctx.globalAlpha = dim ? 0.1 : 0.24 + 0.58 * curV * shim + boost;
    ctx.beginPath();
    ctx.arc(x, y, (p.r + boost * 0.8) * dpr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  if (scanPos <= 1.02) {
    const sx = padL + scanPos * plotW;
    const beam = ctx.createLinearGradient(sx - 26 * dpr, 0, sx + 4 * dpr, 0);
    beam.addColorStop(0, "rgba(0,0,0,0)");
    beam.addColorStop(1, isCrt ? "rgba(158,255,196,0.28)" : "rgba(56,189,248,0.26)");
    ctx.fillStyle = beam;
    ctx.fillRect(sx - 26 * dpr, padT, 30 * dpr, plotH);
  }

  ctx.save();
  ctx.strokeStyle = isCrt ? "#9EFFC4" : "#38BDF8";
  ctx.lineWidth = 1.8 * dpr;
  ctx.shadowColor = isCrt ? "#6DF5A4" : "#38BDF8";
  ctx.shadowBlur = 9 * dpr;
  ctx.beginPath();
  ridgePts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();
  ctx.restore();

  ridgePts.forEach((p, idx) => {
    const isH = idx === hoveredSpecIdx;
    const isM = !activeGenreFilter || p.g.genre === activeGenreFilter;
    if (idx < 5 || isH || (activeGenreFilter && isM)) {
      const clr = isCrt ? "#E8FFF1" : p.g.color || "#38BDF8";
      if (isH) {
        ctx.strokeStyle = clr;
        ctx.lineWidth = 1.1 * dpr;
        ctx.globalAlpha = 0.55;
        ctx.setLineDash([4 * dpr, 3 * dpr]);
        ctx.beginPath();
        ctx.moveTo(p.x, padT);
        ctx.lineTo(p.x, baseY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = clr;
      ctx.shadowColor = clr;
      ctx.shadowBlur = (isH ? 14 : 6) * dpr;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (isH ? 5.2 : 3.0) * dpr, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  });
}

function drawTiers(nowSec: number, isCrt: boolean): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  for (const obj of tierCanvases) {
    const rect = obj.cv.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 6) continue;
    const W = Math.round(rect.width * dpr);
    const H = Math.round(rect.height * dpr);
    if (obj.cv.width !== W || obj.cv.height !== H) {
      obj.cv.width = W;
      obj.cv.height = H;
    }
    const ctx = obj.cv.getContext("2d");
    if (!ctx) continue;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = isCrt ? "#9EFFC4" : obj.color;
    for (const p of obj.pts) {
      const wv = Math.sin(nowSec * p.sp + p.ph);
      const x = (0.03 + p.u * 0.94) * W + wv * 1.1 * dpr;
      const y = (0.5 + p.v * 0.85) * H + Math.cos(nowSec * p.sp * 0.8 + p.ph) * 0.9 * dpr;
      ctx.globalAlpha = 0.42 + 0.52 * (0.5 + 0.5 * wv);
      ctx.beginPath();
      ctx.arc(x, y, p.r * dpr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function animateBars(root: HTMLElement): void {
  root.querySelectorAll<HTMLElement>(".inf-hfill").forEach((el) => {
    el.style.width = "0%";
  });
  requestAnimationFrame(() => {
    setTimeout(() => {
      if (!currentRoot) return;
      root.querySelectorAll<HTMLElement>(".inf-hfill").forEach((el) => {
        el.style.width = `${el.dataset.w ?? "0"}%`;
      });
      root.querySelectorAll<SVGCircleElement>(".inf-dseg").forEach((seg) => {
        seg.setAttribute("stroke-dashoffset", seg.dataset.target ?? "0");
      });
    }, 45);
  });
}

function toggleFilter(root: HTMLElement, gName: string | null): void {
  activeGenreFilter = activeGenreFilter === gName ? null : gName;
  const pill = root.querySelector("#infFilterPill");
  const txt = root.querySelector("#infFilterTxt");
  if (activeGenreFilter) {
    if (txt) txt.textContent = `Фильтр: ${activeGenreFilter}`;
    pill?.classList.add("visible");
  } else {
    pill?.classList.remove("visible");
  }
  root.querySelectorAll<HTMLElement>(".inf-areal-item").forEach((el) => {
    el.classList.toggle("active", el.dataset.genre === activeGenreFilter);
  });
  root.querySelectorAll<HTMLElement>("#infChartGenres .inf-hbar").forEach((el) => {
    el.classList.toggle("active-f", el.dataset.genre === activeGenreFilter);
  });
}

function renderDynamicSections(root: HTMLElement, state: AppState): void {
  const reg = getRegionConfig();
  const m = computeMetrics(state);
  rebuildGlobeStars(state.genres);

  const regSel = root.querySelector<HTMLSelectElement>("#infRegion");
  if (regSel && regSel.value !== reg.id) regSel.value = reg.id;

  const ag = root.querySelector("#infAreal");
  if (ag) {
    ag.innerHTML = "";
    state.genres.slice(0, 7).forEach((gr) => {
      const el = document.createElement("div");
      el.className = "inf-areal-item" + (activeGenreFilter === gr.name ? " active" : "");
      el.dataset.genre = gr.name;
      el.title = `${gr.name}: ${gr.hours.toFixed(1)} ч (${gr.played}/${gr.total})`;
      el.innerHTML = `<span class="inf-areal-dot" style="background:${gr.color}"></span><span>${esc(gr.name.toUpperCase().slice(0, 14))}</span>`;
      el.addEventListener("mouseenter", () => { hoveredGenreName = gr.name; });
      el.addEventListener("mouseleave", () => { hoveredGenreName = null; });
      el.addEventListener("click", () => toggleFilter(root, gr.name));
      ag.appendChild(el);
    });
  }

  const top1 = top24[0];
  const top2 = top24[1];
  const fStars = Math.max(1, Math.min(5, Math.round(m.avgRating / 20)));
  const dosRows: Array<{ lbl: string; val: string; isHtml?: boolean; act?: () => void }> = [
    { lbl: "// ИГР В БАЗЕ_", val: `${m.totalGames} ШТ`, act: () => openGamesListModal("Вся библиотека", `${m.totalGames} игр (топ-60)`, state.games) },
    { lbl: "// ЗАПУЩЕНО_", val: `${m.playedCount} (${((m.playedCount / Math.max(m.totalGames, 1)) * 100).toFixed(1)}%)`, act: () => openGamesListModal("Запущенные игры", `${m.playedCount} игр`, m.played) },
    { lbl: "// РЕЙТИНГ_", val: `<span class="inf-stars">${"★".repeat(fStars)}${"☆".repeat(5 - fStars)}</span>`, isHtml: true },
    { lbl: "// ВСЕГО ЧАСОВ_", val: `${fmtNum(m.totalHours, 1)} Ч` },
    { lbl: "// В СУТКАХ_", val: `≈ ${m.totalDays.toFixed(1)} СУТ.` },
    { lbl: "// ГЛАВНЫЙ ЖАНР_", val: m.topGenre.name.toUpperCase().slice(0, 22), act: () => toggleFilter(root, m.topGenre.name) },
    { lbl: "// ТОП-1 ИГРА_", val: top1 ? `${top1.shortName.toUpperCase().slice(0, 18)} (${Math.round(top1.hours)}Ч)` : "—", act: top1 ? () => openGameModal(top1) : undefined },
    { lbl: "// ТОП-2 ИГРА_", val: top2 ? `${top2.shortName.toUpperCase().slice(0, 18)} (${Math.round(top2.hours)}Ч)` : "—", act: top2 ? () => openGameModal(top2) : undefined },
    { lbl: "// ТИТАНЫ 100+Ч_", val: `${m.titansCount} ИГР (${m.titansPct.toFixed(1)}%)`, act: () => openGamesListModal("Титаны (100+ ч)", `${m.titansCount} игр`, state.games.filter((g) => g.hours >= 100)) },
    { lbl: "// БЭКЛОГ 0 Ч_", val: m.backlogPrice > 0 ? `${m.unplayedCount} ИГР / ${fmtMoney(m.backlogPrice, reg, true)}` : `${m.unplayedCount} ИГР`, act: () => openGamesListModal("Бэклог (0 ч)", `${m.unplayedCount} незапущенных игр`, state.games.filter((g) => g.mins === 0)) },
  ];

  const drWrap = root.querySelector("#infDosRows");
  if (drWrap) {
    drWrap.innerHTML = "";
    for (const r of dosRows) {
      const d = document.createElement("div");
      d.className = "inf-card inf-dos-pill" + (r.act ? " clk" : "");
      d.innerHTML = `<span class="inf-dr-l">${r.lbl}</span><span class="inf-dr-v">${r.isHtml ? r.val : esc(r.val)}</span>`;
      if (r.act) d.addEventListener("click", r.act);
      drWrap.appendChild(d);
    }
  }

  const kpiGrid = root.querySelector("#infKpiGrid");
  if (kpiGrid) {
    const kpiData = [
      { l: "БИБЛИОТЕКА", v: `${m.totalGames} игр`, s: `Запущено ${m.playedCount} (${((m.playedCount / Math.max(m.totalGames, 1)) * 100).toFixed(1)}%) • Бэклог ${m.unplayedCount}`, c: "#38BDF8" },
      { l: "ОБЩЕЕ ВРЕМЯ", v: `${fmtNum(m.totalHours, 1)} ч`, s: `≈ ${m.totalDays.toFixed(1)} непрерывных суток`, c: "#A855F7" },
      { l: "ЭФФЕКТ ПАРЕТО", v: `${m.titansPct.toFixed(1)}% часов`, s: `Дают всего ${m.titansCount} игр (100+ ч)`, c: "#FACC15" },
      { l: "ЛЮБИМЫЙ ЖАНР", v: m.topGenre.name.slice(0, 16), s: `${fmtNum(m.topGenre.hours, 1)} ч (${m.topGenre.pct.toFixed(1)}%)`, c: "#34D399" },
      { l: `СТОИМОСТЬ (${reg.currency})`, v: m.totalPrice > 0 ? fmtMoney(m.totalPrice, reg, true) : "Н/Д", s: m.totalPrice > 0 ? `Бэклог (0 ч): ${fmtMoney(m.backlogPrice, reg, true)}` : "Подгружается из Steam API", c: "#F43F5E" },
    ];
    kpiGrid.innerHTML = kpiData
      .map(
        (k) => `<div class="inf-kpi" style="--k-clr:${k.c}"><div class="inf-kl">${esc(k.l)}</div><div class="inf-kv">${esc(k.v)}</div><div class="inf-ks">${esc(k.s)}</div></div>`,
      )
      .join("");
  }

  const gList = state.genres;
  const chartG: Array<{ name: string; hours: number; pct: number; color: string; isOther?: boolean }> =
    gList.slice(0, 9).map((x) => ({ ...x }));
  if (gList.length > 9) {
    const rest = gList.slice(9);
    const rh = rest.reduce((s, x) => s + x.hours, 0);
    chartG.push({
      name: `Прочие (${rest.length})`,
      hours: rh,
      pct: m.totalHours > 0 ? (rh / m.totalHours) * 100 : 0,
      color: "#64748B",
      isOther: true,
    });
  }
  const maxGH = Math.max(...chartG.map((x) => x.hours), 1);
  const cgEl = root.querySelector("#infChartGenres");
  if (cgEl) {
    cgEl.innerHTML = "";
    for (const gr of chartG) {
      const r = document.createElement("div");
      r.className = "inf-hbar" + (activeGenreFilter === gr.name ? " active-f" : "");
      r.dataset.genre = gr.name;
      r.innerHTML = `
        <div class="inf-hlbl">${esc(gr.name)}</div>
        <div class="inf-htrk"><div class="inf-hfill" data-w="${((gr.hours / maxGH) * 100).toFixed(1)}" style="background:${gr.color}"></div></div>
        <div class="inf-hval">${fmtNum(gr.hours, 1)} ч (${gr.pct.toFixed(1)}%)</div>`;
      if (!gr.isOther) r.addEventListener("click", () => toggleFilter(root, gr.name));
      cgEl.appendChild(r);
    }
  }

  const t12 = top24.slice(0, 12);
  const maxT = Math.max(...t12.map((x) => x.hours), 1);
  const ctEl = root.querySelector("#infChartTop12");
  if (ctEl) {
    ctEl.innerHTML = "";
    t12.forEach((g, idx) => {
      const r = document.createElement("div");
      r.className = "inf-hbar";
      const rc = idx === 0 ? "r1" : idx === 1 ? "r2" : idx === 2 ? "r3" : "";
      r.innerHTML = `
        <div class="inf-hlbl ${rc}">#${idx + 1} ${esc(g.shortName)}</div>
        <div class="inf-htrk"><div class="inf-hfill" data-w="${((g.hours / maxT) * 100).toFixed(1)}" style="background:${g.color}"></div></div>
        <div class="inf-hval">${g.hours.toFixed(1)} ч</div>`;
      r.addEventListener("click", () => openGameModal(g));
      ctEl.appendChild(r);
    });
  }

  const pSvg = root.querySelector("#infParetoSvg");
  const pLeg = root.querySelector("#infParetoLeg");
  const dBig = root.querySelector("#infDBig");
  const dSub = root.querySelector("#infDSub");
  if (pSvg && pLeg && dBig && dSub) {
    pSvg.innerHTML = "";
    pLeg.innerHTML = "";
    const R = 74;
    const C = 2 * Math.PI * R;
    let off = 0;
    const plCats = m.categories.filter((c) => c.hours > 0);
    const sumCH = plCats.reduce((s, c) => s + c.hours, 0) || 1;
    const defBig = `${m.titansPct.toFixed(1)}%`;
    const defSub = `времени в<br>${m.titansCount} топ-играх`;
    const setCtr = (b: string, s: string) => {
      dBig.textContent = b;
      dSub.innerHTML = s;
    };
    setCtr(defBig, defSub);

    const ns = "http://www.w3.org/2000/svg";
    for (const cat of plCats) {
      const frac = cat.hours / sumCH;
      const seg = document.createElementNS(ns, "circle");
      seg.setAttribute("cx", "100");
      seg.setAttribute("cy", "100");
      seg.setAttribute("r", String(R));
      seg.setAttribute("class", "inf-dseg");
      seg.setAttribute("stroke", cat.color);
      seg.setAttribute("stroke-dasharray", `${Math.max(2, frac * C - 2.5)} ${C}`);
      seg.setAttribute("stroke-dashoffset", String(C));
      seg.dataset.target = String(-off);
      seg.addEventListener("mouseenter", () => {
        setCtr(`${cat.hoursPct.toFixed(1)}%`, `${esc(cat.name)}<br>${cat.games} игр • ${fmtNum(cat.hours, 0)} ч`);
      });
      seg.addEventListener("mouseleave", () => setCtr(defBig, defSub));
      pSvg.appendChild(seg);
      off += frac * C;
    }

    for (const cat of m.categories) {
      const r = document.createElement("div");
      r.className = "inf-prow";
      r.innerHTML = `<span class="inf-pswatch" style="background:${cat.color}"></span><div><div style="font-size:12px;font-weight:800">${esc(cat.name)}</div><div style="font-size:11px;color:var(--text-sub)">${cat.games} игр (${cat.gamesPct.toFixed(1)}%) • ${fmtNum(cat.hours, 0)} ч (${cat.hoursPct.toFixed(1)}%)</div></div>`;
      r.addEventListener("mouseenter", () => {
        setCtr(`${cat.hoursPct.toFixed(1)}%`, `${esc(cat.name)}<br>${cat.games} игр • ${fmtNum(cat.hours, 0)} ч`);
      });
      r.addEventListener("mouseleave", () => setCtr(defBig, defSub));
      pLeg.appendChild(r);
    }
  }

  const bList = [...gList].sort((a, b) => b.total - a.total).slice(0, 9);
  const maxTot = Math.max(...bList.map((x) => x.total), 1);
  const cbEl = root.querySelector("#infChartBacklog");
  if (cbEl) {
    cbEl.innerHTML = "";
    for (const gr of bList) {
      const pctP = Math.round((gr.played / Math.max(gr.total, 1)) * 100);
      const r = document.createElement("div");
      r.className = "inf-hbar";
      r.innerHTML = `
        <div class="inf-hlbl">${esc(gr.name)}</div>
        <div class="inf-htrk">
          <div class="inf-hfill sp" data-w="${((gr.played / maxTot) * 100).toFixed(1)}" style="background:#34D399"></div>
          <div class="inf-hfill sb" data-w="${((gr.unplayed / maxTot) * 100).toFixed(1)}"></div>
        </div>
        <div class="inf-hval">${gr.played}/${gr.total} (${pctP}%)</div>`;
      r.addEventListener("click", () => toggleFilter(root, gr.name));
      cbEl.appendChild(r);
    }
  }

  animateBars(root);
}

export const infographicView: ViewModule = {
  mount(root, state) {
    currentRoot = root;
    currentState = state;
    activeGenreFilter = null;
    hoveredSpecIdx = -1;
    specReveal = 0.05;

    const m = computeMetrics(state);
    initParticles(m.played);

    const projNum = state.steamId.slice(-4) || "0494";
    const regionOpts = Object.values(REGIONS)
      .map((r) => `<option value="${esc(r.id)}">${esc(r.label)}</option>`)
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
            <div style="font-size:10px;color:var(--text-sub);font-weight:700">АКТИВНОСТЬ: ${m.playedCount} / ${m.totalGames} (${((m.playedCount / Math.max(m.totalGames, 1)) * 100).toFixed(1)}%)</div>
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

    const regSel = root.querySelector<HTMLSelectElement>("#infRegion");
    if (regSel) {
      regSel.value = getRegionConfig().id;
      regSel.addEventListener("change", () => setRegion(regSel.value as RegionId));
    }

    const avIn = root.querySelector<HTMLElement>("#infAvIn");
    if (avIn) {
      avIn.textContent = (state.nickname.slice(0, 1) || "S").toUpperCase();
      if (state.avatarUrl) {
        const im = new Image();
        im.src = state.avatarUrl;
        im.alt = state.nickname;
        im.onload = () => {
          avIn.innerHTML = "";
          avIn.appendChild(im);
        };
      }
    }

    const t5 = root.querySelector("#infTop5");
    if (t5) {
      top24.slice(0, 5).forEach((g, idx) => {
        const r = document.createElement("div");
        r.className = "inf-t5-row";
        r.dataset.idx = String(idx);
        r.innerHTML = `<span class="inf-t5-name">#${idx + 1} ${esc(g.shortName.toUpperCase())}</span><span class="inf-t5-hrs">${Math.round(g.hours)}Ч</span>`;
        r.addEventListener("mouseenter", () => { hoveredSpecIdx = idx; });
        r.addEventListener("mouseleave", () => { hoveredSpecIdx = -1; });
        r.addEventListener("click", () => openGameModal(g));
        t5.appendChild(r);
      });
    }

    tierCanvases = [];
    const tmList = root.querySelector("#infTmList");
    const maxTC = Math.max(...m.tiers.map((t) => t.count), 1);
    if (tmList) {
      for (const t of m.tiers) {
        const r = document.createElement("div");
        r.className = "inf-tm-row";
        r.innerHTML = `<span class="inf-tm-let" style="color:${t.color}">${t.id}</span><div class="inf-tm-cv"><canvas></canvas></div><span class="inf-tm-cnt">${t.count}</span>`;
        r.addEventListener("click", () =>
          openGamesListModal(`${t.id}-тир (${t.range})`, `Игр: ${t.count}`, state.games.filter((g) => g.tier === t.id)),
        );
        tmList.appendChild(r);
        const cv = r.querySelector("canvas");
        if (cv) {
          const frac = Math.min(1, Math.sqrt(t.count / maxTC));
          const pts = Array.from({ length: Math.round(24 + 62 * frac) }, () => ({
            u: Math.random() * Math.max(0.14, frac),
            v: (Math.random() + Math.random() - 1) * 0.44,
            r: 0.9 + Math.random() * 1.4,
            ph: Math.random() * Math.PI * 2,
            sp: 1.4 + Math.random() * 2.1,
          }));
          tierCanvases.push({ cv, pts, color: t.color });
        }
      }
    }

    const glEl = root.querySelector("#infGlyphs");
    if (glEl) {
      top24.slice(0, 7).forEach((g) => {
        const b = document.createElement("div");
        b.className = "inf-glyph";
        b.style.setProperty("--g-clr", g.color);
        b.innerHTML = `<div class="inf-g-sym">${esc(g.symbol)}</div><div class="inf-g-hrs">${Math.round(g.hours)}Ч</div><div class="inf-g-nm">${esc(g.shortName)}</div>`;
        b.addEventListener("click", () => openGameModal(g));
        glEl.appendChild(b);
      });
    }

    const dotsEl = root.querySelector("#infDots");
    if (dotsEl) {
      const filled = Math.round(40 * (m.playedCount / Math.max(m.totalGames, 1)));
      for (let i = 0; i < 40; i++) {
        const d = document.createElement("span");
        d.className = "inf-dot" + (i < filled ? " on" : "");
        dotsEl.appendChild(d);
      }
    }

    const bcEl = root.querySelector("#infBc");
    if (bcEl) {
      let seed = 17;
      for (let i = 0; i < state.steamId.length; i++) {
        seed = (seed * 31 + state.steamId.charCodeAt(i)) % 99991;
      }
      const widths = [1, 2, 3, 5];
      for (let i = 0; i < 34; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const w = widths[seed % 4] ?? 2;
        const b = document.createElement("span");
        b.className = "inf-bc-bar";
        b.style.flex = `${w} 0 ${w * 2}px`;
        bcEl.appendChild(b);
      }
    }

    const globeCv = root.querySelector<HTMLCanvasElement>("#infGlobeCv");
    if (globeCv) {
      globeCv.addEventListener("pointerdown", (e) => {
        globeDrag = true;
        globeLX = e.clientX;
        globeLY = e.clientY;
        globeCv.setPointerCapture(e.pointerId);
      });
      globeCv.addEventListener("pointermove", (e) => {
        if (!globeDrag) return;
        const dx = e.clientX - globeLX;
        const dy = e.clientY - globeLY;
        globeLX = e.clientX;
        globeLY = e.clientY;
        globeYaw += dx * 0.012;
        globePitch = Math.max(-0.95, Math.min(0.95, globePitch + dy * 0.008));
        globeVelYaw = dx * 0.14;
      });
      globeCv.addEventListener("pointerup", () => { globeDrag = false; });
      globeCv.addEventListener("pointercancel", () => { globeDrag = false; });
    }

    const specCv = root.querySelector<HTMLCanvasElement>("#infSpecCv");
    const tip = root.querySelector<HTMLElement>("#infTip");
    if (specCv && tip) {
      specCv.addEventListener("mousemove", (e) => {
        const rect = specCv.getBoundingClientRect();
        const u = Math.max(0, Math.min(1, (e.clientX - rect.left - 14) / Math.max(1, rect.width - 28)));
        const idx = Math.round(u * Math.max(top24.length - 1, 0));
        hoveredSpecIdx = idx;
        const g = top24[idx];
        if (!g) return;
        const tipImg = root.querySelector<HTMLImageElement>("#infTipImg");
        const tipT = root.querySelector("#infTipT");
        const tipM = root.querySelector("#infTipM");
        if (tipImg) tipImg.src = headerUrl(g.appid);
        if (tipT) tipT.textContent = `#${g.rank} ${g.shortName}`;
        if (tipM) tipM.textContent = `${g.hours.toFixed(1)} ч • ${g.genre}`;
        const sr = specCv.parentElement?.getBoundingClientRect();
        if (sr) {
          let left = e.clientX - sr.left + 14;
          const top = e.clientY - sr.top - 24;
          if (left + 230 > sr.width) left = Math.max(6, e.clientX - sr.left - 236);
          tip.style.left = `${left}px`;
          tip.style.top = `${Math.max(6, Math.min(sr.height - 66, top))}px`;
        }
        tip.classList.add("show");
        root.querySelectorAll<HTMLElement>(".inf-t5-row").forEach((r) => {
          r.classList.toggle("hi", Number(r.dataset.idx) === idx);
        });
      });
      specCv.addEventListener("mouseleave", () => {
        hoveredSpecIdx = -1;
        tip.classList.remove("show");
        root.querySelectorAll(".inf-t5-row").forEach((r) => r.classList.remove("hi"));
      });
      specCv.addEventListener("click", () => {
        const g = hoveredSpecIdx >= 0 ? top24[hoveredSpecIdx] : undefined;
        if (g) openGameModal(g);
      });
    }

    root.querySelectorAll<HTMLElement>("[data-imode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        currentViewMode = btn.dataset.imode ?? "both";
        root.querySelectorAll("[data-imode]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        root.querySelector("#infSecDos")?.classList.toggle("hidden", currentViewMode === "dashboard");
        root.querySelector("#infSecDash")?.classList.toggle("hidden", currentViewMode === "dossier");
        if (currentViewMode !== "dossier") animateBars(root);
      });
    });

    root.querySelector("#infClearF")?.addEventListener("click", () => toggleFilter(root, activeGenreFilter));
    const animBtn = root.querySelector<HTMLButtonElement>("#infAnimBtn");
    animBtn?.addEventListener("click", () => {
      animRunning = !animRunning;
      animBtn.textContent = animRunning ? "⏸ Анимация: ВКЛ" : "▶ Анимация: ПАУЗА";
      animBtn.classList.toggle("active", !animRunning);
    });

    renderDynamicSections(root, state);

    let lastTs = performance.now();
    function loop(ts: number): void {
      if (!currentRoot) return;
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;
      const sec = ts / 1000;
      const isLight = currentState?.theme === "light";
      drawGlobe(globeCv, sec, dt, false);
      drawSpectrum(specCv, sec, dt, false);
      if (animRunning) drawTiers(sec, isLight ? false : false);
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
  },

  onRegionChange(_reg, state) {
    currentState = state;
    if (currentRoot) renderDynamicSections(currentRoot, state);
  },

  onDataUpdate(state) {
    currentState = state;
    if (currentRoot) renderDynamicSections(currentRoot, state);
  },

  onThemeChange(_theme) {
    specReveal = 0.25;
    if (currentRoot) {
      drawTiers(performance.now() / 1000, false);
      animateBars(currentRoot);
    }
  },

  unmount() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    currentRoot = null;
    tierCanvases = [];
  },
};
