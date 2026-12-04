import "./style.css";
import { hubClient } from "../../api/hubClient.js";
import { idbGet, idbSet } from "../../storage/idbCache.js";
import type { AppState, ClientGame } from "../../store/appStore.js";
import { esc, headerUrl } from "../../utils/format.js";
import type { ViewModule } from "../types.js";

type QuizType = "review" | "screenshot" | "tags" | "desc" | "personal" | "facts";

interface QuizOption {
  label: string;
  sub: string;
  ok: boolean;
}

interface QuizQuestion {
  sig: string;
  type: QuizType;
  target: ClientGame;
  prompt: string;
  stim: string;
  options: QuizOption[];
  explain: string;
  onReveal?: () => void;
}

const TYPE_META: Record<QuizType, { label: string; color: string }> = {
  review: { label: "💬 Отзыв из Steam", color: "#34D399" },
  screenshot: { label: "📸 Угадай по кадру", color: "#F472B6" },
  tags: { label: "🏷️ Жанр и теги Steam", color: "#38BDF8" },
  desc: { label: "📝 Описание из Steam", color: "#A855F7" },
  personal: { label: "🧠 Персональный вопрос", color: "#FACC15" },
  facts: { label: "🏢 Студия и факты", color: "#FB923C" },
};

let currentRoot: HTMLElement | null = null;
let keyHandler: ((e: KeyboardEvent) => void) | null = null;
let cfgCount = 15;
let cfgPool = "top60";
const enabledTypes = new Set<QuizType>(["review", "screenshot", "tags", "desc", "personal", "facts"]);
let activePool: ClientGame[] = [];
let typeBag: QuizType[] = [];
let currentQ: QuizQuestion | null = null;
let qIndex = 0;
let score = 0;
let streak = 0;
let maxStreak = 0;
let answered = false;
const usedSigs = new Set<string>();
let statsByType: Partial<Record<QuizType, { ok: number; total: number }>> = {};
let bestScore = 0;

function shuffle<T>(a: readonly T[]): T[] {
  const arr = a.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function pick<T>(a: readonly T[]): T | undefined {
  return a[Math.floor(Math.random() * a.length)];
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function maskTitle(text: string, gameName: string): string {
  let plain = String(text || "");
  const clean = String(gameName || "").replace(/[™®]/g, "").trim();
  const stopRe = /^(the|and|for|with|from|edition|remastered|enhanced|definitive|ultimate|classic|game|year|special|part)$/i;
  const toks = clean
    .replace(/[^A-Za-zА-Яа-яЁё0-9]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stopRe.test(w));
  const pats = [clean, ...toks].sort((a, b) => b.length - a.length);
  const TOK = "@@QZ_MASK@@";
  for (const p of pats) {
    if (!p || p.length < 3) continue;
    try {
      plain = plain.replace(new RegExp(escapeRegExp(p), "gi"), TOK);
    } catch {
      // ignore
    }
  }
  return esc(plain).split(TOK).join('<span class="qz-censor">[█████]</span>');
}

function getPool(state: AppState): ClientGame[] {
  const played = state.games.filter((g) => g.mins > 0);
  if (cfgPool === "10h") {
    const p = played.filter((g) => g.hours >= 10);
    return p.length >= 4 ? p : played.slice(0, Math.min(30, played.length));
  }
  if (cfgPool === "top60") return played.slice(0, Math.min(60, played.length));
  return played;
}

function pickDistractors(target: ClientGame, pool: ClientGame[], n: number, sameGenre: boolean): ClientGame[] {
  const others = pool.filter((g) => g.appid !== target.appid);
  if (sameGenre) {
    const s = shuffle(others.filter((g) => g.genre === target.genre));
    const d = shuffle(others.filter((g) => g.genre !== target.genre));
    return [...s.slice(0, 2), ...d].slice(0, n);
  }
  return shuffle(others).slice(0, n);
}

function countAvail(pool: ClientGame[]): Record<QuizType, number> {
  return {
    review: pool.reduce((s, g) => s + g.reviews.length, 0),
    screenshot: pool.length >= 4 ? pool.length : 0,
    tags: pool.filter((g) => g.tags.length >= 3).length,
    desc: pool.filter((g) => g.desc.length >= 35).length,
    personal: pool.length >= 4 ? pool.length : 0,
    facts: pool.filter((g) => g.dev.length > 1 || (g.year != null && g.year >= 1995)).length,
  };
}

function refreshCounters(root: HTMLElement, state: AppState): void {
  const c = countAvail(getPool(state));
  root.querySelectorAll<HTMLElement>("#qzTypes .qz-chip").forEach((ch) => {
    const t = ch.dataset.type as QuizType | undefined;
    if (!t) return;
    const sp = ch.querySelector(".cnt");
    if (t === "review" && c.review === 0) {
      if (sp) sp.textContent = "(авто-загрузка)";
      ch.classList.remove("empty");
    } else {
      if (sp) sp.textContent = `(${c[t]})`;
      ch.classList.toggle("empty", c[t] === 0);
    }
  });
}

function genReview(pool: ClientGame[]): QuizQuestion | null {
  const pairs: Array<{ g: ClientGame; rev: ClientGame["reviews"][number]; sig: string }> = [];
  for (const g of pool) {
    g.reviews.forEach((rev, i) => {
      if (rev.text.length >= 20) {
        const sig = `rev_${g.appid}_${i}`;
        if (!usedSigs.has(sig)) pairs.push({ g, rev, sig });
      }
    });
  }
  const chosen = pick(pairs);
  if (!chosen || pool.length < 4) return null;
  const { g, rev, sig } = chosen;
  const opts = shuffle([g, ...pickDistractors(g, pool, 3, true)]);
  return {
    sig,
    type: "review",
    target: g,
    prompt: "К какой игре из библиотеки написан этот реальный отзыв в Steam?",
    stim: `<div class="qz-rev-card" style="--rev-clr:${rev.up ? "#34D399" : "#F43F5E"}">
      <div class="qz-rev-head">
        <span class="qz-rev-v ${rev.up ? "up" : "down"}">${rev.up ? "👍 Рекомендую" : "👎 Не рекомендую"}</span>
        <span class="qz-rev-h">${rev.hrs > 0 ? `У автора: ${Math.round(rev.hrs)} ч` : "Отзыв Steam"}</span>
      </div>
      <div class="qz-rev-b">«${maskTitle(rev.text, g.name)}»</div>
    </div>`,
    options: opts.map((o) => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
    explain: `Это отзыв к <b>${esc(g.shortName)}</b> — наиграно <b>${esc(g.prettyTime)}</b> (#${g.rank}).`,
  };
}

function genShot(pool: ClientGame[]): QuizQuestion | null {
  if (pool.length < 4) return null;
  const withShots = pool.filter((g) => g.shots.length > 0);
  const g = pick(withShots.length >= 4 ? withShots : pool);
  if (!g) return null;
  const url =
    g.shots.length > 0
      ? (pick(g.shots) ?? headerUrl(g.appid))
      : `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${g.appid}/library_hero.jpg`;
  const sig = `shot_${g.appid}_${url.slice(-18)}`;
  if (usedSigs.has(sig)) return null;
  const opts = shuffle([g, ...pickDistractors(g, pool, 3, true)]);
  return {
    sig,
    type: "screenshot",
    target: g,
    prompt: "Угадай игру из библиотеки по этому кадру из Steam:",
    stim: `<div id="qzShotF" class="qz-shot blurred">
      <img src="${url}" alt="Кадр" data-fallback="${headerUrl(g.appid)}">
      <button type="button" class="qz-shot-btn" data-unblur>🔍 Убрать размытие</button>
    </div>`,
    options: opts.map((o) => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
    explain: `На кадре — <b>${esc(g.shortName)}</b> (${esc(g.genre)}). Время: <b>${esc(g.prettyTime)}</b>.`,
    onReveal: () => document.getElementById("qzShotF")?.classList.remove("blurred"),
  };
}

function genTags(pool: ClientGame[]): QuizQuestion | null {
  const cands = pool.filter((g) => g.tags.length >= 3);
  const g = pick(cands);
  if (!g || pool.length < 4) return null;
  const sig = `tags_${g.appid}`;
  if (usedSigs.has(sig)) return null;
  const opts = shuffle([g, ...pickDistractors(g, pool, 3, false)]);
  return {
    sig,
    type: "tags",
    target: g,
    prompt: "Угадай игру по жанру и тегам сообщества Steam:",
    stim: `<div class="qz-tags-box">
      <div style="font-size:11.5px;font-weight:800;color:var(--accent);text-transform:uppercase">Жанр: ${esc(g.genre)}${g.year ? ` • ${g.year} г.` : ""}</div>
      <div class="qz-tags-list">${g.tags.slice(0, 6).map((t) => `<span class="qz-tag">#${esc(t)}</span>`).join("")}</div>
    </div>`,
    options: opts.map((o) => ({ label: o.shortName, sub: "", ok: o.appid === g.appid })),
    explain: `Это <b>${esc(g.shortName)}</b> — время <b>${esc(g.prettyTime)}</b>.`,
  };
}

function genDesc(pool: ClientGame[]): QuizQuestion | null {
  const cands = pool.filter((g) => g.desc.length >= 35);
  const g = pick(cands);
  if (!g || pool.length < 4) return null;
  const sig = `desc_${g.appid}`;
  if (usedSigs.has(sig)) return null;
  const opts = shuffle([g, ...pickDistractors(g, pool, 3, true)]);
  return {
    sig,
    type: "desc",
    target: g,
    prompt: "Какой игре принадлежит это описание из магазина Steam?",
    stim: `<div class="qz-rev-card" style="--rev-clr:#A855F7">
      <div class="qz-rev-head"><span class="qz-rev-v" style="color:#C084FC">📝 Описание Steam</span><span class="qz-rev-h">${esc(g.genre)}</span></div>
      <div class="qz-rev-b">${maskTitle(g.desc, g.name)}</div>
    </div>`,
    options: opts.map((o) => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
    explain: `Это <b>${esc(g.shortName)}</b> — время <b>${esc(g.prettyTime)}</b> (#${g.rank}).`,
  };
}

function genPersonal(pool: ClientGame[], state: AppState): QuizQuestion | null {
  if (pool.length < 4) return null;
  const sub = pick(["more_hours", "guess_hours", "rank_top", "genre_duel"] as const);

  if (sub === "more_hours") {
    const sorted = pool.slice().sort((a, b) => b.mins - a.mins);
    const start = Math.floor(Math.random() * Math.max(1, sorted.length - 9));
    const ch: ClientGame[] = [];
    for (const gm of shuffle(sorted.slice(start, start + 10))) {
      if (ch.every((c) => Math.abs(c.mins - gm.mins) >= 15)) ch.push(gm);
      if (ch.length === 4) break;
    }
    if (ch.length < 4) return null;
    const win = ch.reduce((a, b) => (a.mins > b.mins ? a : b));
    const sig = `pm_${ch.map((c) => c.appid).sort().join("_")}`;
    if (usedSigs.has(sig)) return null;
    return {
      sig,
      type: "personal",
      target: win,
      prompt: "В какую из этих игр наиграно БОЛЬШЕ всего часов?",
      stim: `<div class="qz-clue"><div class="qz-clue-t">⏱️ Дуэль по часам профиля</div><div class="qz-clue-s">Все 4 игры находятся рядом в списке — проверь интуицию!</div></div>`,
      options: shuffle(ch).map((o) => ({ label: o.shortName, sub: o.genre, ok: o.appid === win.appid })),
      explain: `Лидер — <b>${esc(win.shortName)}</b> (<b>${esc(win.prettyTime)}</b>).`,
    };
  }

  if (sub === "guess_hours") {
    const g = pick(pool.filter((x) => x.hours >= 3));
    if (!g) return null;
    const sig = `pg_${g.appid}`;
    if (usedSigs.has(sig)) return null;
    const realH = Math.round(g.hours * 10) / 10;
    const mults = pick([[0.45, 0.72, 1.45], [0.55, 1.35, 1.85]] as const) ?? [0.45, 0.72, 1.45];
    const fakes = mults.map((m) => {
      const v = Math.max(0.5, Math.round(realH * m * 10) / 10);
      return v === realH ? Math.round((realH + 3) * 10) / 10 : v;
    });
    return {
      sig,
      type: "personal",
      target: g,
      prompt: `Сколько часов наиграно в «${g.shortName}»?`,
      stim: `<div class="qz-shot" style="max-height:200px;aspect-ratio:460/215"><img src="${headerUrl(g.appid)}" alt=""></div>`,
      options: shuffle([{ label: `${realH} ч`, sub: "", ok: true }, ...fakes.map((v) => ({ label: `${v} ч`, sub: "", ok: false }))]),
      explain: `В <b>${esc(g.shortName)}</b> ровно <b>${esc(g.prettyTime)}</b> (#${g.rank}).`,
    };
  }

  if (sub === "rank_top") {
    const cands = pool.filter((g) => g.rank <= 25);
    const g = cands.length >= 4 ? pick(cands) : undefined;
    if (!g) return null;
    const sig = `pr_${g.rank}`;
    if (usedSigs.has(sig)) return null;
    const near = pool.filter((x) => x.appid !== g.appid && Math.abs(x.rank - g.rank) <= 8);
    const opts = shuffle([g, ...(near.length >= 3 ? shuffle(near).slice(0, 3) : pickDistractors(g, pool, 3, false))]);
    return {
      sig,
      type: "personal",
      target: g,
      prompt: `Какая игра занимает #${g.rank} место в профиле по часам?`,
      stim: `<div class="qz-clue"><div class="qz-clue-t" style="color:#38BDF8">🏆 Позиция #${g.rank} в топе</div><div class="qz-clue-s">Жанр-подсказка: ${esc(g.genre)}</div></div>`,
      options: opts.map((o) => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
      explain: `На #${g.rank} месте стоит <b>${esc(g.shortName)}</b> (${esc(g.prettyTime)}).`,
    };
  }

  const gs = state.genres.filter((x) => x.hours > 0);
  if (gs.length >= 4) {
    const ch = shuffle(gs.slice(0, Math.min(10, gs.length))).slice(0, 4);
    const sorted = ch.slice().sort((a, b) => b.hours - a.hours);
    const first = sorted[0];
    const second = sorted[1];
    if (!first || !second || first.hours - second.hours < 2) return null;
    const sig = `pgd_${ch.map((x) => x.name).sort().join("_")}`;
    if (usedSigs.has(sig)) return null;
    const rep = pool.find((g) => g.genre === first.name) ?? pool[0]!;
    return {
      sig,
      type: "personal",
      target: rep,
      prompt: "В какой из этих жанров наиграно БОЛЬШЕ всего часов?",
      stim: `<div class="qz-clue"><div class="qz-clue-t" style="color:#C084FC">📊 Битва жанров профиля</div><div class="qz-clue-s">Суммируются все запущенные игры каждого жанра.</div></div>`,
      options: shuffle(ch).map((o) => ({ label: o.name, sub: `Игр: ${o.played}`, ok: o.name === first.name })),
      explain: `Побеждает <b>${esc(first.name)}</b> — <b>${first.hours} ч</b>.`,
    };
  }
  return null;
}

function genFacts(pool: ClientGame[]): QuizQuestion | null {
  const mode = pick(["studio", "year"] as const);
  if (mode === "studio") {
    const wd = pool.filter((g) => g.dev.length > 1);
    const g = wd.length >= 4 ? pick(wd) : undefined;
    if (!g) return null;
    const oth = wd.filter((x) => x.dev.toLowerCase() !== g.dev.toLowerCase());
    if (oth.length < 3) return null;
    const sig = `fd_${g.appid}`;
    if (usedSigs.has(sig)) return null;
    const opts = shuffle([g, ...shuffle(oth).slice(0, 3)]);
    return {
      sig,
      type: "facts",
      target: g,
      prompt: "Какую из этих игр создала эта студия?",
      stim: `<div class="qz-clue"><div class="qz-clue-t">🏢 ${esc(g.dev)}</div><div class="qz-clue-s">${g.year ? `Год выхода: ${g.year} • ` : ""}Жанр: ${esc(g.genre)}</div></div>`,
      options: opts.map((o) => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
      explain: `Студия <b>${esc(g.dev)}</b> создала <b>${esc(g.shortName)}</b>.`,
    };
  }

  const wy = pool.filter((g) => g.year != null && g.year >= 1995);
  if (wy.length < 4) return null;
  const ch: ClientGame[] = [];
  for (const g of shuffle(wy)) {
    if (ch.every((c) => c.year !== g.year)) ch.push(g);
    if (ch.length === 4) break;
  }
  if (ch.length < 4) return null;
  const old = Math.random() < 0.5;
  const win = ch.reduce((a, b) => (old ? ((a.year ?? 9999) < (b.year ?? 9999) ? a : b) : (a.year ?? 0) > (b.year ?? 0) ? a : b));
  const sig = `fy_${old ? "o" : "n"}_${ch.map((c) => c.appid).sort().join("_")}`;
  if (usedSigs.has(sig)) return null;
  return {
    sig,
    type: "facts",
    target: win,
    prompt: old ? "Какая из этих игр вышла РАНЬШЕ всех?" : "Какая из этих игр вышла ПОЗЖЕ всех (самая свежая)?",
    stim: `<div class="qz-clue"><div class="qz-clue-t" style="color:#FB923C">📅 Машина времени Steam</div><div class="qz-clue-s">Сравни даты релиза четырёх игр из библиотеки.</div></div>`,
    options: shuffle(ch).map((o) => ({ label: o.shortName, sub: o.genre, ok: o.appid === win.appid })),
    explain: `Правильный ответ — <b>${esc(win.shortName)}</b> (<b>${win.year} г.</b>).`,
  };
}

const GENS: Record<QuizType, (p: ClientGame[], st: AppState) => QuizQuestion | null> = {
  review: (p) => genReview(p),
  screenshot: (p) => genShot(p),
  tags: (p) => genTags(p),
  desc: (p) => genDesc(p),
  personal: (p, st) => genPersonal(p, st),
  facts: (p) => genFacts(p),
};

function nextQuestionObj(state: AppState): QuizQuestion | null {
  if (typeBag.length === 0) typeBag = shuffle(Array.from(enabledTypes));
  const tried = new Set<QuizType>();
  for (let r = 0; r < 2; r++) {
    while (typeBag.length > 0) {
      const t = typeBag.shift();
      if (!t || tried.has(t)) continue;
      tried.add(t);
      for (let k = 0; k < 14; k++) {
        const q = GENS[t](activePool, state);
        if (q) {
          usedSigs.add(q.sig);
          return q;
        }
      }
    }
    typeBag = shuffle(Array.from(enabledTypes));
  }
  usedSigs.clear();
  for (const t of shuffle(Array.from(enabledTypes))) {
    for (let k = 0; k < 10; k++) {
      const q = GENS[t](activePool, state);
      if (q) {
        usedSigs.add(q.sig);
        return q;
      }
    }
  }
  return null;
}

async function preloadReviewsIfNeeded(root: HTMLElement, pool: ClientGame[]): Promise<void> {
  if (!enabledTypes.has("review")) return;
  const need = shuffle(pool.filter((g) => g.reviews.length === 0)).slice(0, 12);
  if (need.length === 0) return;

  const box = root.querySelector("#qzLoadBox");
  const txt = root.querySelector("#qzLoadTxt");
  const fill = root.querySelector<HTMLElement>("#qzLoadFill");
  box?.classList.remove("hidden");
  let done = 0;
  let idx = 0;
  if (txt) txt.textContent = `Загружаю отзывы из Steam API: 0 / ${need.length}...`;
  if (fill) fill.style.width = "5%";

  async function worker(): Promise<void> {
    while (idx < need.length) {
      const g = need[idx++];
      if (!g) break;
      try {
        const js = await hubClient.fetchReviews(g.appid);
        g.reviews = js.reviews;
        if (js.ratingPct != null) g.rating = js.ratingPct;
      } catch {
        // non-fatal
      }
      done++;
      if (currentRoot) {
        if (txt) txt.textContent = `Загружаю отзывы из Steam API: ${done} / ${need.length}...`;
        if (fill) fill.style.width = `${Math.round((done / need.length) * 100)}%`;
      }
    }
  }
  await Promise.all([worker(), worker()]);
  if (currentRoot) box?.classList.add("hidden");
}

export const quizView: ViewModule = {
  mount(root, state) {
    currentRoot = root;
    const bestKey = `quiz_best_v2:${state.steamId}`;
    bestScore = 0;

    const playedCnt = state.games.filter((g) => g.mins > 0).length;
    root.innerHTML = `
      <div class="qz-wrap">
        <div class="qz-hud">
          <div>
            <div class="qz-hud-title">🎲 Персональный Steam-квиз — ${esc(state.nickname)}</div>
            <div class="qz-hud-sub">Запущено игр: <b>${playedCnt}</b> • Управление клавишами 1–4 и Enter</div>
          </div>
          <div class="qz-pills">
            <div class="qz-pill"><div class="qz-pill-l">Счёт</div><div id="qzScore" class="qz-pill-v" style="color:#34D399">0</div></div>
            <div class="qz-pill"><div class="qz-pill-l">Серия</div><div id="qzStreak" class="qz-pill-v" style="color:#FACC15">🔥 0</div></div>
            <div class="qz-pill"><div class="qz-pill-l">Рекорд</div><div id="qzBest" class="qz-pill-v" style="color:#38BDF8">0</div></div>
          </div>
        </div>

        <section id="qzStart" class="qz-panel">
          <div class="qz-start-t">Настрой свой случайный квиз</div>
          <div class="qz-start-d">Выбери длину, пул игр и типы вопросов. Отзывы кэшируются на сервере в Redis.</div>

          <div class="qz-grp">
            <div class="qz-lbl">1. Количество вопросов</div>
            <div id="qzCount" class="qz-chips">
              <button type="button" class="qz-chip" data-val="10">10 вопросов</button>
              <button type="button" class="qz-chip active" data-val="15">15 вопросов</button>
              <button type="button" class="qz-chip" data-val="25">25 вопросов</button>
              <button type="button" class="qz-chip" data-val="0">♾️ Бесконечный</button>
            </div>
          </div>

          <div class="qz-grp">
            <div class="qz-lbl">2. Пул игр</div>
            <div id="qzPool" class="qz-chips">
              <button type="button" class="qz-chip active" data-val="top60">⭐ Топ-60 любимых</button>
              <button type="button" class="qz-chip" data-val="all">🎮 Все запущенные (${playedCnt})</button>
              <button type="button" class="qz-chip" data-val="10h">🔥 Только 10+ часов</button>
            </div>
          </div>

          <div class="qz-grp">
            <div class="qz-lbl">3. Типы вопросов</div>
            <div id="qzTypes" class="qz-chips">
              <button type="button" class="qz-chip active" data-type="review">💬 Отзывы из Steam<span class="cnt"></span></button>
              <button type="button" class="qz-chip active" data-type="screenshot">📸 По скриншоту<span class="cnt"></span></button>
              <button type="button" class="qz-chip active" data-type="tags">🏷️ По жанру и тегам<span class="cnt"></span></button>
              <button type="button" class="qz-chip active" data-type="desc">📝 По описанию Steam<span class="cnt"></span></button>
              <button type="button" class="qz-chip active" data-type="personal">🧠 Персональные<span class="cnt"></span></button>
              <button type="button" class="qz-chip active" data-type="facts">🏢 Студия и год<span class="cnt"></span></button>
            </div>
          </div>

          <div id="qzLoadBox" class="qz-load-box hidden">
            <div id="qzLoadTxt" class="qz-load-txt">Загрузка отзывов...</div>
            <div class="qz-track"><div id="qzLoadFill" class="qz-fill"></div></div>
          </div>

          <button type="button" id="qzBtnStart" class="qz-btn-pri">🎲 Сгенерировать квиз и начать!</button>
        </section>

        <section id="qzPlay" class="qz-panel hidden">
          <div class="qz-top-bar">
            <span id="qzBadge" class="qz-badge"></span>
            <div style="display:flex;align-items:center;gap:10px">
              <span id="qzCounter" class="qz-cnt-lbl"></span>
              <button type="button" id="qzQuit" class="qz-btn-sec" style="padding:5px 10px;font-size:11.5px">Завершить</button>
            </div>
          </div>
          <div class="qz-track"><div id="qzProg" class="qz-fill"></div></div>
          <div id="qzPrompt" class="qz-prompt"></div>
          <div id="qzStim" class="qz-stim"></div>
          <div id="qzOpts" class="qz-opts"></div>
          <div id="qzFb" class="qz-fb hidden"></div>
        </section>

        <section id="qzRes" class="qz-panel hidden">
          <div class="qz-res-hero">
            <div id="qzResSc" class="qz-res-sc"></div>
            <div id="qzResRk" class="qz-res-rk"></div>
            <div id="qzResSub" style="font-size:13px;color:var(--text-sub);margin-top:4px"></div>
          </div>
          <div id="qzBd" class="qz-bd"></div>
          <div class="qz-res-btns">
            <button type="button" id="qzReplay" class="qz-btn-pri">🔄 Новые случайные вопросы</button>
            <button type="button" id="qzMenu" class="qz-btn-sec">⚙️ Настройки</button>
          </div>
        </section>
      </div>
    `;

    void idbGet<number>(bestKey).then((saved) => {
      if (typeof saved === "number" && saved > 0 && currentRoot === root) {
        bestScore = saved;
        const el = root.querySelector("#qzBest");
        if (el) el.textContent = String(bestScore);
      }
    });

    function updHud(): void {
      const scEl = root.querySelector("#qzScore");
      const stEl = root.querySelector("#qzStreak");
      const bEl = root.querySelector("#qzBest");
      if (scEl) scEl.textContent = String(score);
      if (stEl) stEl.textContent = `🔥 ${streak}`;
      if (score > bestScore) {
        bestScore = score;
        void idbSet(bestKey, bestScore, 0);
        if (bEl) bEl.textContent = String(bestScore);
      }
    }

    function showResults(): void {
      root.querySelector("#qzPlay")?.classList.add("hidden");
      root.querySelector("#qzRes")?.classList.remove("hidden");
      const tot = Object.values(statsByType).reduce((s, v) => s + (v?.total ?? 0), 0);
      const pct = tot > 0 ? Math.round((score / tot) * 100) : 0;
      const scEl = root.querySelector("#qzResSc");
      if (scEl) scEl.textContent = `${score} / ${tot} (${pct}%)`;
      let rk = "🌱 Гость своей библиотеки";
      if (pct >= 90) rk = "👑 Грандмастер и Архивариус Steam";
      else if (pct >= 75) rk = "⚔️ Закалённый ветеран";
      else if (pct >= 55) rk = "🧭 Уверенный знаток своих игр";
      else if (pct >= 35) rk = "🎲 Пора перепройти классику!";
      const rkEl = root.querySelector("#qzResRk");
      const subEl = root.querySelector("#qzResSub");
      if (rkEl) rkEl.textContent = rk;
      if (subEl) subEl.textContent = `Лучшая серия: 🔥 ${maxStreak} • Рекорд профиля: ${bestScore}`;

      const bd = root.querySelector("#qzBd");
      if (bd) {
        bd.innerHTML = "";
        (Object.entries(statsByType) as Array<[QuizType, { ok: number; total: number }]>).forEach(([t, st]) => {
          const tm = TYPE_META[t];
          const p = st.total > 0 ? Math.round((st.ok / st.total) * 100) : 0;
          const c = document.createElement("div");
          c.className = "qz-bd-c";
          c.style.borderLeft = `3px solid ${tm.color}`;
          c.innerHTML = `<div style="font-size:12px;color:var(--text-sub);font-weight:700">${tm.label}</div><div style="font-size:18px;font-weight:900;margin-top:4px">${st.ok} / ${st.total} <span style="font-size:12.5px;color:var(--text-sub)">(${p}%)</span></div>`;
          bd.appendChild(c);
        });
      }
    }

    function selectAns(idx: number): void {
      if (answered || !currentQ) return;
      answered = true;
      currentQ.onReveal?.();
      const ok = Boolean(currentQ.options[idx]?.ok);
      const bucket = statsByType[currentQ.type] ?? { ok: 0, total: 0 };
      bucket.total++;
      if (ok) {
        bucket.ok++;
        score++;
        streak++;
        if (streak > maxStreak) maxStreak = streak;
      } else {
        streak = 0;
      }
      statsByType[currentQ.type] = bucket;
      updHud();

      root.querySelectorAll<HTMLButtonElement>("#qzOpts .qz-opt").forEach((b, i) => {
        b.disabled = true;
        if (currentQ?.options[i]?.ok) b.classList.add("ok");
        else if (i === idx) b.classList.add("bad");
        else b.classList.add("muted");
      });
      const prog = root.querySelector<HTMLElement>("#qzProg");
      if (cfgCount > 0 && prog) prog.style.width = `${(qIndex / cfgCount) * 100}%`;

      const g = currentQ.target;
      const fb = root.querySelector<HTMLElement>("#qzFb");
      if (fb) {
        fb.className = `qz-fb ${ok ? "ok" : "bad"}`;
        const isLast = cfgCount > 0 && qIndex >= cfgCount;
        fb.innerHTML = `
          <div class="qz-fb-th"><img src="${headerUrl(g.appid)}" alt=""></div>
          <div class="qz-fb-txt">
            <div style="font-size:14.5px;font-weight:800;color:${ok ? "#34D399" : "#F43F5E"};margin-bottom:3px">${ok ? "✅ Верно!" : "❌ Мимо!"}</div>
            <div style="font-size:12.5px;color:var(--text-sub);line-height:1.4">${currentQ.explain}</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <a class="qz-btn-sec" style="text-decoration:none" href="https://store.steampowered.com/app/${g.appid}/" target="_blank" rel="noopener">Steam ↗</a>
            <button type="button" id="qzNext" class="qz-next-btn">${isLast ? "Итоги 🏆" : "Дальше →"}</button>
          </div>`;
        fb.querySelector<HTMLImageElement>("img")?.addEventListener("error", (e) => {
          (e.currentTarget as HTMLImageElement).style.display = "none";
        });
        fb.querySelector("#qzNext")?.addEventListener("click", renderNext);
      }
    }

    function renderNext(): void {
      if (cfgCount > 0 && qIndex >= cfgCount) {
        showResults();
        return;
      }
      currentQ = nextQuestionObj(state);
      if (!currentQ) {
        showResults();
        return;
      }
      qIndex++;
      answered = false;

      const tm = TYPE_META[currentQ.type];
      const badge = root.querySelector<HTMLElement>("#qzBadge");
      if (badge) {
        badge.textContent = tm.label;
        badge.style.setProperty("--q-clr", tm.color);
      }
      const counter = root.querySelector("#qzCounter");
      if (counter) counter.textContent = cfgCount > 0 ? `Вопрос ${qIndex} из ${cfgCount}` : `Вопрос #${qIndex} (∞)`;
      const prog = root.querySelector<HTMLElement>("#qzProg");
      if (prog) prog.style.width = cfgCount > 0 ? `${((qIndex - 1) / cfgCount) * 100}%` : "100%";
      const prompt = root.querySelector("#qzPrompt");
      if (prompt) prompt.textContent = currentQ.prompt;

      const stim = root.querySelector("#qzStim");
      if (stim) {
        stim.innerHTML = currentQ.stim;
        stim.querySelector<HTMLImageElement>("img[data-fallback]")?.addEventListener("error", (e) => {
          const img = e.currentTarget as HTMLImageElement;
          const fb = img.dataset.fallback;
          if (fb && img.src !== fb) img.src = fb;
        });
        stim.querySelector("[data-unblur]")?.addEventListener("click", (e) => {
          document.getElementById("qzShotF")?.classList.remove("blurred");
          (e.currentTarget as HTMLElement).remove();
        });
      }

      const ow = root.querySelector("#qzOpts");
      if (ow) {
        ow.innerHTML = "";
        currentQ.options.forEach((o, i) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "qz-opt";
          b.innerHTML = `<span class="qz-key">${i + 1}</span><div><div>${esc(o.label)}</div>${o.sub ? `<div class="qz-opt-s">${esc(o.sub)}</div>` : ""}</div>`;
          b.addEventListener("click", () => selectAns(i));
          ow.appendChild(b);
        });
      }
      const fb = root.querySelector<HTMLElement>("#qzFb");
      if (fb) {
        fb.className = "qz-fb hidden";
        fb.innerHTML = "";
      }
    }

    async function startQuiz(): Promise<void> {
      if (enabledTypes.size === 0) {
        alert("Выберите хотя бы один тип вопросов!");
        return;
      }
      activePool = getPool(state);
      if (activePool.length < 4) {
        alert("Нужно минимум 4 запущенные игры в выбранном пуле.");
        return;
      }
      const btn = root.querySelector<HTMLButtonElement>("#qzBtnStart");
      if (btn) btn.disabled = true;
      await preloadReviewsIfNeeded(root, activePool);
      if (btn) btn.disabled = false;
      if (!currentRoot) return;

      qIndex = 0;
      score = 0;
      streak = 0;
      maxStreak = 0;
      usedSigs.clear();
      statsByType = {};
      typeBag = shuffle(Array.from(enabledTypes));
      updHud();
      root.querySelector("#qzStart")?.classList.add("hidden");
      root.querySelector("#qzRes")?.classList.add("hidden");
      root.querySelector("#qzPlay")?.classList.remove("hidden");
      renderNext();
    }

    root.querySelectorAll<HTMLElement>("#qzCount .qz-chip").forEach((ch) => {
      ch.addEventListener("click", () => {
        cfgCount = Number(ch.dataset.val);
        root.querySelectorAll("#qzCount .qz-chip").forEach((c) => c.classList.remove("active"));
        ch.classList.add("active");
      });
    });

    root.querySelectorAll<HTMLElement>("#qzPool .qz-chip").forEach((ch) => {
      ch.addEventListener("click", () => {
        cfgPool = ch.dataset.val ?? "top60";
        root.querySelectorAll("#qzPool .qz-chip").forEach((c) => c.classList.remove("active"));
        ch.classList.add("active");
        refreshCounters(root, state);
      });
    });

    root.querySelectorAll<HTMLElement>("#qzTypes .qz-chip").forEach((ch) => {
      ch.addEventListener("click", () => {
        const t = ch.dataset.type as QuizType | undefined;
        if (!t) return;
        if (enabledTypes.has(t)) {
          enabledTypes.delete(t);
          ch.classList.remove("active");
        } else {
          enabledTypes.add(t);
          ch.classList.add("active");
        }
      });
    });

    root.querySelector("#qzBtnStart")?.addEventListener("click", () => void startQuiz());
    root.querySelector("#qzReplay")?.addEventListener("click", () => void startQuiz());
    root.querySelector("#qzQuit")?.addEventListener("click", showResults);
    root.querySelector("#qzMenu")?.addEventListener("click", () => {
      root.querySelector("#qzRes")?.classList.add("hidden");
      root.querySelector("#qzStart")?.classList.remove("hidden");
      refreshCounters(root, state);
    });

    keyHandler = (e: KeyboardEvent) => {
      if (root.querySelector("#qzPlay")?.classList.contains("hidden")) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (!answered && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        selectAns(Number(e.key) - 1);
      } else if (answered && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        renderNext();
      }
    };
    document.addEventListener("keydown", keyHandler);

    refreshCounters(root, state);
  },

  onDataUpdate(state) {
    if (currentRoot) refreshCounters(currentRoot, state);
  },

  unmount() {
    if (keyHandler) {
      document.removeEventListener("keydown", keyHandler);
      keyHandler = null;
    }
    currentRoot = null;
  },
};
