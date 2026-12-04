(function () {
  const STYLE_ID = "style-view-quiz";

  const CSS = `
  .qz-wrap { max-width: 960px; margin: 0 auto; }
  .qz-hud {
    display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center;
    gap: 12px; margin-bottom: 14px;
  }
  .qz-hud-title { font-size: 16px; font-weight: 900; color: var(--text-main); }
  .qz-hud-sub { font-size: 12px; color: var(--text-sub); margin-top: 2px; }
  .qz-pills { display: flex; gap: 8px; flex-wrap: wrap; }
  .qz-pill {
    background: rgba(14, 22, 41, 0.88); border: 1.4px solid var(--border);
    border-radius: 10px; padding: 6px 12px; text-align: center; min-width: 82px;
  }
  .qz-pill-l { font-size: 9.5px; font-weight: 700; text-transform: uppercase; color: var(--text-sub); }
  .qz-pill-v { font-size: 16px; font-weight: 900; color: var(--text-main); margin-top: 1px; }

  .qz-panel {
    background: rgba(14, 22, 41, 0.90); border: 1.5px solid var(--border);
    border-radius: 18px; padding: 22px 24px; box-shadow: 0 20px 54px rgba(0, 0, 0, 0.45);
  }
  .qz-start-t { font-size: 20px; font-weight: 800; margin-bottom: 6px; }
  .qz-start-d { font-size: 13px; color: var(--text-sub); line-height: 1.5; margin-bottom: 18px; }
  .qz-grp { margin-bottom: 16px; }
  .qz-lbl { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 1px; color: var(--accent); margin-bottom: 8px; }
  .qz-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .qz-chip {
    background: #0B1222; border: 1.5px solid #26344F; color: #CBD5E1;
    padding: 8px 12px; border-radius: 10px; font-size: 13px; font-weight: 600;
    cursor: pointer; transition: all 0.15s; user-select: none;
  }
  .qz-chip:hover { border-color: var(--accent); color: #fff; }
  .qz-chip.active { background: rgba(56, 189, 248, 0.17); border-color: #38BDF8; color: #fff; box-shadow: 0 0 12px rgba(56,189,248,0.22); }
  .qz-chip.empty { opacity: 0.55; border-style: dashed; }
  .qz-chip .cnt { opacity: 0.75; font-size: 11.5px; margin-left: 4px; }

  .qz-load-box {
    margin: 12px 0; padding: 12px 14px; border-radius: 12px;
    background: rgba(56, 189, 248, 0.10); border: 1px solid var(--accent);
  }
  .qz-load-txt { font-size: 12.5px; font-weight: 700; color: var(--accent); margin-bottom: 7px; }
  .qz-track { height: 7px; border-radius: 99px; background: #090F1E; overflow: hidden; }
  .qz-fill { height: 100%; width: 0%; border-radius: 99px; background: linear-gradient(90deg, #38BDF8, #A855F7); transition: width 0.25s ease; }

  .qz-btn-pri {
    width: 100%; margin-top: 8px; padding: 14px 20px; border: none; border-radius: 12px;
    background: linear-gradient(90deg, #2563EB 0%, #7C3AED 55%, #EC4899 100%);
    color: #fff; font-size: 15.5px; font-weight: 800; cursor: pointer;
    box-shadow: 0 10px 26px rgba(124, 58, 237, 0.36); transition: transform 0.14s, filter 0.14s;
  }
  .qz-btn-pri:hover:not(:disabled) { filter: brightness(1.12); transform: translateY(-1px); }
  .qz-btn-pri:disabled { opacity: 0.6; cursor: wait; }
  .qz-btn-sec {
    background: #131F38; border: 1px solid #2C3F66; color: #E2E8F0;
    padding: 9px 14px; border-radius: 10px; font-size: 13px; font-weight: 700; cursor: pointer;
  }
  .qz-btn-sec:hover { border-color: var(--accent); color: #fff; }

  .qz-top-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
  .qz-badge {
    display: inline-flex; align-items: center; gap: 6px; padding: 5px 11px; border-radius: 99px;
    font-size: 11.5px; font-weight: 800;
    background: color-mix(in srgb, var(--q-clr, #38BDF8) 18%, #0B1222);
    border: 1px solid var(--q-clr, #38BDF8); color: var(--q-clr, #38BDF8);
  }
  .qz-cnt-lbl { font-size: 12.5px; font-weight: 700; color: var(--text-sub); }
  .qz-prompt { font-size: clamp(17px, 2.2vw, 22px); font-weight: 800; line-height: 1.32; color: var(--text-main); margin: 16px 0 14px; }
  .qz-stim { margin-bottom: 16px; }

  .qz-rev-card { background: #0B1325; border: 1px solid #26344F; border-left: 4px solid var(--rev-clr, #38BDF8); border-radius: 14px; padding: 15px 17px; }
  .qz-rev-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; padding-bottom: 9px; margin-bottom: 9px; border-bottom: 1px solid #1B2842; }
  .qz-rev-v { font-size: 13px; font-weight: 800; }
  .qz-rev-v.up { color: #34D399; } .qz-rev-v.down { color: #F43F5E; }
  .qz-rev-h { font-size: 11.5px; color: var(--text-sub); background: #131F38; padding: 3px 9px; border-radius: 6px; }
  .qz-rev-b { font-size: 14.5px; line-height: 1.56; color: #F1F5F9; font-style: italic; }
  .qz-censor { background: #1E293B; color: #38BDF8; padding: 0 5px; border-radius: 4px; font-style: normal; font-weight: 800; }

  .qz-shot { position: relative; border-radius: 14px; overflow: hidden; border: 1.5px solid #26344F; background: #070B14; aspect-ratio: 16 / 9; max-height: 340px; margin: 0 auto; }
  .qz-shot img { width: 100%; height: 100%; object-fit: cover; display: block; transition: filter 0.32s, transform 0.32s; }
  .qz-shot.blurred img { filter: blur(6px) scale(1.06); }
  .qz-shot-btn { position: absolute; bottom: 10px; right: 10px; background: rgba(7,11,20,0.84); border: 1px solid #38BDF8; color: #38BDF8; padding: 6px 11px; border-radius: 8px; font-size: 11.5px; font-weight: 700; cursor: pointer; }

  .qz-tags-box { background: #0B1325; border: 1px solid #26344F; border-radius: 14px; padding: 15px 17px; }
  .qz-tags-list { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; }
  .qz-tag { background: #16233E; border: 1px solid #2E4268; color: #F8FAFC; padding: 5px 11px; border-radius: 99px; font-size: 12.5px; font-weight: 700; }
  .qz-clue { background: linear-gradient(135deg, #101B34 0%, #171430 100%); border: 1px solid #2C3F66; border-radius: 14px; padding: 16px 18px; }
  .qz-clue-t { font-size: 20px; font-weight: 900; color: #FACC15; }
  .qz-clue-s { font-size: 12.5px; color: var(--text-sub); margin-top: 3px; }

  .qz-opts { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  @media (max-width: 640px) { .qz-opts { grid-template-columns: 1fr; } }
  .qz-opt {
    display: flex; align-items: center; gap: 11px; text-align: left;
    background: #101A30; border: 1.5px solid #26344F; border-radius: 12px;
    padding: 12px 14px; color: var(--text-main); font-size: 14px; font-weight: 700;
    cursor: pointer; transition: all 0.15s; min-height: 58px;
  }
  .qz-opt:hover:not(:disabled) { border-color: var(--accent); background: #162544; transform: translateY(-2px); }
  .qz-opt:disabled { cursor: default; }
  .qz-key { width: 26px; height: 26px; border-radius: 7px; background: #0A1020; border: 1px solid #2D4063; display: flex; align-items: center; justify-content: center; font-size: 11.5px; font-weight: 800; color: var(--text-sub); flex-shrink: 0; }
  .qz-opt-s { font-size: 11px; font-weight: 600; color: var(--text-sub); margin-top: 2px; }
  .qz-opt.ok { background: rgba(52, 211, 153, 0.17); border-color: #34D399; color: #fff; }
  .qz-opt.ok .qz-key { background: #34D399; border-color: #34D399; color: #062117; }
  .qz-opt.bad { background: rgba(244, 63, 94, 0.17); border-color: #F43F5E; color: #fff; }
  .qz-opt.bad .qz-key { background: #F43F5E; border-color: #F43F5E; color: #fff; }
  .qz-opt.muted { opacity: 0.45; }

  .qz-fb {
    margin-top: 14px; padding: 14px 16px; border-radius: 14px; background: #0B1325; border: 1.5px solid #26344F;
    display: flex; flex-wrap: wrap; align-items: center; gap: 14px;
  }
  .qz-fb.ok { border-color: #34D399; } .qz-fb.bad { border-color: #F43F5E; }
  .qz-fb-th { width: 108px; height: 60px; border-radius: 8px; overflow: hidden; background: #070B14; flex-shrink: 0; }
  .qz-fb-th img { width: 100%; height: 100%; object-fit: cover; }
  .qz-fb-txt { flex: 1 1 240px; }
  .qz-next-btn { background: linear-gradient(90deg, #2563EB, #7C3AED); border: none; color: #fff; padding: 10px 18px; border-radius: 10px; font-size: 13px; font-weight: 800; cursor: pointer; }

  .qz-res-hero { text-align: center; padding: 10px 0 20px; border-bottom: 1px solid var(--border); margin-bottom: 18px; }
  .qz-res-sc { font-size: 48px; font-weight: 900; background: linear-gradient(90deg, #34D399, #38BDF8, #C084FC); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }
  .qz-res-rk { font-size: 19px; font-weight: 800; color: #FACC15; margin-top: 6px; }
  .qz-bd { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-bottom: 18px; }
  .qz-bd-c { background: #0B1325; border: 1px solid var(--border); border-radius: 12px; padding: 11px 13px; }
  .qz-res-btns { display: flex; flex-wrap: wrap; gap: 10px; }
  .qz-res-btns .qz-btn-pri { flex: 2 1 220px; margin-top: 0; }
  .qz-res-btns .qz-btn-sec { flex: 1 1 150px; }

  /* CRT Overrides */
  body.theme-crt .qz-panel,
  body.theme-crt .qz-pill,
  body.theme-crt .qz-rev-card,
  body.theme-crt .qz-tags-box,
  body.theme-crt .qz-clue,
  body.theme-crt .qz-fb,
  body.theme-crt .qz-bd-c,
  body.theme-crt .qz-load-box {
    background: #131C16 !important; border-color: #6DF5A4 !important;
  }
  body.theme-crt .qz-chip,
  body.theme-crt .qz-opt,
  body.theme-crt .qz-btn-sec,
  body.theme-crt .qz-tag,
  body.theme-crt .qz-rev-h,
  body.theme-crt .qz-censor {
    background: #101813 !important; border-color: #4DBB7A !important; color: #9EFFC4 !important;
    font-family: 'Consolas', monospace;
  }
  body.theme-crt .qz-chip.active,
  body.theme-crt .qz-btn-pri,
  body.theme-crt .qz-next-btn {
    background: #1D3B29 !important; border: 1.5px solid #9EFFC4 !important; color: #E8FFF1 !important;
    box-shadow: 0 0 14px rgba(109, 245, 164, 0.36) !important;
  }
  body.theme-crt .qz-fill { background: #80FFB2 !important; }
  body.theme-crt .qz-res-sc, body.theme-crt .qz-clue-t { background: none !important; -webkit-text-fill-color: #9EFFC4 !important; color: #9EFFC4 !important; }
  body.theme-crt .qz-opt.ok { background: rgba(128,255,178,0.24) !important; border-color: #C4FFDC !important; }
  body.theme-crt .qz-opt.ok .qz-key { background: #9EFFC4 !important; color: #0B150E !important; }
  body.theme-crt .qz-opt.bad { background: rgba(255,90,90,0.16) !important; border-color: #FF8A8A !important; border-style: dashed !important; }
  `;

  function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const TYPE_META = {
    review:     { label: "💬 Отзыв из Steam",     color: "#34D399" },
    screenshot: { label: "📸 Угадай по кадру",     color: "#F472B6" },
    tags:       { label: "🏷️ Жанр и теги Steam",  color: "#38BDF8" },
    desc:       { label: "📝 Описание из Steam",   color: "#A855F7" },
    personal:   { label: "🧠 Персональный вопрос", color: "#FACC15" },
    facts:      { label: "🏢 Студия и факты",      color: "#FB923C" },
  };

  let currentRoot = null, currentState = null, keyHandler = null;
  let cfgCount = 15, cfgPool = "top60";
  let enabledTypes = new Set(["review", "screenshot", "tags", "desc", "personal", "facts"]);
  let activePool = [], typeBag = [], currentQ = null, qIndex = 0, score = 0, streak = 0, maxStreak = 0, answered = false;
  let usedSigs = new Set(), statsByType = {}, bestScore = 0;

  function shuffle(a) {
    const arr = a.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  function escapeRegExp(str) {
    const sp = ".*+?^${}()|[]\\";
    let out = "";
    for (let i = 0; i < str.length; i++) {
      if (sp.indexOf(str[i]) !== -1) out += "\\";
      out += str[i];
    }
    return out;
  }

  function maskTitle(text, gameName) {
    const { esc } = window.SteamHub.utils;
    let plain = String(text || "");
    const clean = String(gameName || "").replace(/[™®]/g, "").trim();
    const stopRe = /^(the|and|for|with|from|edition|remastered|enhanced|definitive|ultimate|classic|game|year|special|part)$/i;
    const toks = clean.replace(/[^A-Za-zА-Яа-яЁё0-9]+/g, " ").split(/\s+/).filter(w => w.length >= 4 && !stopRe.test(w));
    const pats = [clean, ...toks].sort((a, b) => b.length - a.length);
    const TOK = "@@QZ_MASK@@";
    pats.forEach(p => {
      if (!p || p.length < 3) return;
      try { plain = plain.replace(new RegExp(escapeRegExp(p), "gi"), TOK); } catch (_) {}
    });
    return esc(plain).split(TOK).join('<span class="qz-censor">[█████]</span>');
  }

  function getPool(state) {
    const played = (state.games || []).filter(g => g.mins > 0);
    if (cfgPool === "10h") {
      const p = played.filter(g => g.hours >= 10);
      return p.length >= 4 ? p : played.slice(0, Math.min(30, played.length));
    }
    if (cfgPool === "top60") return played.slice(0, Math.min(60, played.length));
    return played;
  }

  function pickDistractors(target, pool, n, sameGenre) {
    const others = pool.filter(g => g.appid !== target.appid);
    if (sameGenre) {
      const s = shuffle(others.filter(g => g.genre === target.genre));
      const d = shuffle(others.filter(g => g.genre !== target.genre));
      return [...s.slice(0, 2), ...d].slice(0, n);
    }
    return shuffle(others).slice(0, n);
  }

  function countAvail(pool) {
    return {
      review:     pool.reduce((s, g) => s + ((g.reviews && g.reviews.length) ? g.reviews.length : 0), 0),
      screenshot: pool.length >= 4 ? pool.length : 0,
      tags:       pool.filter(g => g.tags && g.tags.length >= 3).length,
      desc:       pool.filter(g => g.desc && g.desc.length >= 35).length,
      personal:   pool.length >= 4 ? pool.length : 0,
      facts:      pool.filter(g => (g.dev && g.dev.length > 1) || (g.year && g.year >= 1995)).length,
    };
  }

  function refreshCounters(root, state) {
    const pool = getPool(state);
    const c = countAvail(pool);
    root.querySelectorAll("#qzTypes .qz-chip").forEach(ch => {
      const t = ch.dataset.type;
      const sp = ch.querySelector(".cnt");
      if (t === "review" && c.review === 0) {
        if (sp) sp.textContent = "(авто-загрузка)";
        ch.classList.remove("empty");
      } else {
        if (sp) sp.textContent = `(${c[t] || 0})`;
        ch.classList.toggle("empty", (c[t] || 0) === 0);
      }
    });
  }

  function genReview(pool) {
    const { esc } = window.SteamHub.utils;
    const pairs = [];
    pool.forEach(g => {
      (g.reviews || []).forEach((rev, i) => {
        if (rev && rev.text && rev.text.length >= 20) {
          const sig = `rev_${g.appid}_${i}`;
          if (!usedSigs.has(sig)) pairs.push({ g, rev, sig });
        }
      });
    });
    if (!pairs.length || pool.length < 4) return null;
    const { g, rev, sig } = pick(pairs);
    const opts = shuffle([g, ...pickDistractors(g, pool, 3, true)]);
    return {
      sig, type: "review", target: g,
      prompt: "К какой игре из библиотеки написан этот реальный отзыв в Steam?",
      stim: `<div class="qz-rev-card" style="--rev-clr:${rev.up ? '#34D399' : '#F43F5E'}">
        <div class="qz-rev-head">
          <span class="qz-rev-v ${rev.up ? 'up' : 'down'}">${rev.up ? '👍 Рекомендую' : '👎 Не рекомендую'}</span>
          <span class="qz-rev-h">${rev.hrs > 0 ? 'У автора: ' + Math.round(rev.hrs) + ' ч' : 'Отзыв Steam'}</span>
        </div>
        <div class="qz-rev-b">«${maskTitle(rev.text, g.name)}»</div>
      </div>`,
      options: opts.map(o => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
      explain: `Это отзыв к <b>${esc(g.shortName)}</b> — наиграно <b>${g.prettyTime}</b> (#${g.rank}).`
    };
  }

  function genShot(pool) {
    const { esc, headerUrl } = window.SteamHub.utils;
    if (pool.length < 4) return null;
    const withShots = pool.filter(g => g.shots && g.shots.length > 0);
    const g = pick(withShots.length >= 4 ? withShots : pool);
    const url = (g.shots && g.shots.length) ? pick(g.shots) : `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${g.appid}/library_hero.jpg`;
    const sig = `shot_${g.appid}_${url.slice(-18)}`;
    if (usedSigs.has(sig)) return null;
    const opts = shuffle([g, ...pickDistractors(g, pool, 3, true)]);
    return {
      sig, type: "screenshot", target: g,
      prompt: "Угадай игру из библиотеки по этому кадру из Steam:",
      stim: `<div id="qzShotF" class="qz-shot blurred">
        <img src="${url}" alt="Кадр" onerror="this.src='${headerUrl(g.appid)}'">
        <button type="button" class="qz-shot-btn" onclick="document.getElementById('qzShotF').classList.remove('blurred');this.remove()">🔍 Убрать размытие</button>
      </div>`,
      options: opts.map(o => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
      explain: `На кадре — <b>${esc(g.shortName)}</b> (${g.genre}). Время: <b>${g.prettyTime}</b>.`,
      onReveal: () => { const el = document.getElementById("qzShotF"); if (el) el.classList.remove("blurred"); }
    };
  }

  function genTags(pool) {
    const { esc } = window.SteamHub.utils;
    const cands = pool.filter(g => g.tags && g.tags.length >= 3);
    if (!cands.length || pool.length < 4) return null;
    const g = pick(cands);
    const sig = `tags_${g.appid}`;
    if (usedSigs.has(sig)) return null;
    const opts = shuffle([g, ...pickDistractors(g, pool, 3, false)]);
    return {
      sig, type: "tags", target: g,
      prompt: "Угадай игру по жанру и тегам сообщества Steam:",
      stim: `<div class="qz-tags-box">
        <div style="font-size:11.5px;font-weight:800;color:var(--accent);text-transform:uppercase">Жанр: ${esc(g.genre)}${g.year ? ' • ' + g.year + ' г.' : ''}</div>
        <div class="qz-tags-list">${g.tags.slice(0, 6).map(t => `<span class="qz-tag">#${esc(t)}</span>`).join("")}</div>
      </div>`,
      options: opts.map(o => ({ label: o.shortName, sub: "", ok: o.appid === g.appid })),
      explain: `Это <b>${esc(g.shortName)}</b> — время <b>${g.prettyTime}</b>.`
    };
  }

  function genDesc(pool) {
    const { esc } = window.SteamHub.utils;
    const cands = pool.filter(g => g.desc && g.desc.length >= 35);
    if (!cands.length || pool.length < 4) return null;
    const g = pick(cands);
    const sig = `desc_${g.appid}`;
    if (usedSigs.has(sig)) return null;
    const opts = shuffle([g, ...pickDistractors(g, pool, 3, true)]);
    return {
      sig, type: "desc", target: g,
      prompt: "Какой игре принадлежит это описание из магазина Steam?",
      stim: `<div class="qz-rev-card" style="--rev-clr:#A855F7">
        <div class="qz-rev-head"><span class="qz-rev-v" style="color:#C084FC">📝 Описание Steam</span><span class="qz-rev-h">${esc(g.genre)}</span></div>
        <div class="qz-rev-b">${maskTitle(g.desc, g.name)}</div>
      </div>`,
      options: opts.map(o => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
      explain: `Это <b>${esc(g.shortName)}</b> — время <b>${g.prettyTime}</b> (#${g.rank}).`
    };
  }

  function genPersonal(pool, state) {
    const { esc, headerUrl } = window.SteamHub.utils;
    if (pool.length < 4) return null;
    const sub = pick(["more_hours", "guess_hours", "rank_top", "genre_duel"]);

    if (sub === "more_hours") {
      const sorted = pool.slice().sort((a, b) => b.mins - a.mins);
      const start = Math.floor(Math.random() * Math.max(1, sorted.length - 9));
      const ch = [];
      for (const gm of shuffle(sorted.slice(start, start + 10))) {
        if (ch.every(c => Math.abs(c.mins - gm.mins) >= 15)) ch.push(gm);
        if (ch.length === 4) break;
      }
      if (ch.length < 4) return null;
      const win = ch.reduce((a, b) => a.mins > b.mins ? a : b);
      const sig = `pm_${ch.map(c => c.appid).sort().join("_")}`;
      if (usedSigs.has(sig)) return null;
      return {
        sig, type: "personal", target: win,
        prompt: "В какую из этих игр наиграно БОЛЬШЕ всего часов?",
        stim: `<div class="qz-clue"><div class="qz-clue-t">⏱️ Дуэль по часам профиля</div><div class="qz-clue-s">Все 4 игры находятся рядом в списке — проверь интуицию!</div></div>`,
        options: shuffle(ch).map(o => ({ label: o.shortName, sub: o.genre, ok: o.appid === win.appid })),
        explain: `Лидер — <b>${esc(win.shortName)}</b> (<b>${win.prettyTime}</b>).`
      };
    }

    if (sub === "guess_hours") {
      const cands = pool.filter(g => g.hours >= 3);
      if (!cands.length) return null;
      const g = pick(cands);
      const sig = `pg_${g.appid}`;
      if (usedSigs.has(sig)) return null;
      const realH = Math.round(g.hours * 10) / 10;
      const fakes = pick([[0.45, 0.72, 1.45], [0.55, 1.35, 1.85]]).map(m => {
        const v = Math.max(0.5, Math.round(realH * m * 10) / 10);
        return v === realH ? Math.round((realH + 3) * 10) / 10 : v;
      });
      return {
        sig, type: "personal", target: g,
        prompt: `Сколько часов наиграно в «${g.shortName}»?`,
        stim: `<div class="qz-shot" style="max-height:200px;aspect-ratio:460/215"><img src="${headerUrl(g.appid)}" alt=""></div>`,
        options: shuffle([{ label: `${realH} ч`, sub: "", ok: true }, ...fakes.map(v => ({ label: `${v} ч`, sub: "", ok: false }))]),
        explain: `В <b>${esc(g.shortName)}</b> ровно <b>${g.prettyTime}</b> (#${g.rank}).`
      };
    }

    if (sub === "rank_top") {
      const cands = pool.filter(g => g.rank <= 25);
      if (cands.length < 4) return null;
      const g = pick(cands);
      const sig = `pr_${g.rank}`;
      if (usedSigs.has(sig)) return null;
      const near = pool.filter(x => x.appid !== g.appid && Math.abs(x.rank - g.rank) <= 8);
      const opts = shuffle([g, ...(near.length >= 3 ? shuffle(near).slice(0, 3) : pickDistractors(g, pool, 3, false))]);
      return {
        sig, type: "personal", target: g,
        prompt: `Какая игра занимает #${g.rank} место в профиле по часам?`,
        stim: `<div class="qz-clue"><div class="qz-clue-t" style="color:#38BDF8">🏆 Позиция #${g.rank} в топе</div><div class="qz-clue-s">Жанр-подсказка: ${esc(g.genre)}</div></div>`,
        options: opts.map(o => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
        explain: `На #${g.rank} месте стоит <b>${esc(g.shortName)}</b> (${g.prettyTime}).`
      };
    }

    const gs = (state.genres || []).filter(x => x.hours > 0);
    if (gs.length >= 4) {
      const ch = shuffle(gs.slice(0, Math.min(10, gs.length))).slice(0, 4);
      const sorted = ch.slice().sort((a, b) => b.hours - a.hours);
      if (sorted[0].hours - sorted[1].hours < 2) return null;
      const win = sorted[0];
      const sig = `pgd_${ch.map(x => x.name).sort().join("_")}`;
      if (usedSigs.has(sig)) return null;
      const rep = pool.find(g => g.genre === win.name) || pool[0];
      return {
        sig, type: "personal", target: rep,
        prompt: "В какой из этих жанров наиграно БОЛЬШЕ всего часов?",
        stim: `<div class="qz-clue"><div class="qz-clue-t" style="color:#C084FC">📊 Битва жанров профиля</div><div class="qz-clue-s">Суммируются все запущенные игры каждого жанра.</div></div>`,
        options: shuffle(ch).map(o => ({ label: o.name, sub: `Игр: ${o.played}`, ok: o.name === win.name })),
        explain: `Побеждает <b>${esc(win.name)}</b> — <b>${win.hours} ч</b>.`
      };
    }
    return null;
  }

  function genFacts(pool) {
    const { esc } = window.SteamHub.utils;
    const mode = pick(["studio", "year"]);
    if (mode === "studio") {
      const wd = pool.filter(g => g.dev && g.dev.length > 1);
      if (wd.length < 4) return null;
      const g = pick(wd);
      const oth = wd.filter(x => x.dev.toLowerCase() !== g.dev.toLowerCase());
      if (oth.length < 3) return null;
      const sig = `fd_${g.appid}`;
      if (usedSigs.has(sig)) return null;
      const opts = shuffle([g, ...shuffle(oth).slice(0, 3)]);
      return {
        sig, type: "facts", target: g,
        prompt: "Какую из этих игр создала эта студия?",
        stim: `<div class="qz-clue"><div class="qz-clue-t">🏢 ${esc(g.dev)}</div><div class="qz-clue-s">${g.year ? 'Год выхода: ' + g.year + ' • ' : ''}Жанр: ${esc(g.genre)}</div></div>`,
        options: opts.map(o => ({ label: o.shortName, sub: o.genre, ok: o.appid === g.appid })),
        explain: `Студия <b>${esc(g.dev)}</b> создала <b>${esc(g.shortName)}</b>.`
      };
    }
    const wy = pool.filter(g => g.year && g.year >= 1995);
    if (wy.length < 4) return null;
    const ch = [];
    for (const g of shuffle(wy)) { if (ch.every(c => c.year !== g.year)) ch.push(g); if (ch.length === 4) break; }
    if (ch.length < 4) return null;
    const old = Math.random() < 0.5;
    const win = ch.reduce((a, b) => old ? (a.year < b.year ? a : b) : (a.year > b.year ? a : b));
    const sig = `fy_${old ? 'o' : 'n'}_${ch.map(c => c.appid).sort().join("_")}`;
    if (usedSigs.has(sig)) return null;
    return {
      sig, type: "facts", target: win,
      prompt: old ? "Какая из этих игр вышла РАНЬШЕ всех?" : "Какая из этих игр вышла ПОЗЖЕ всех (самая свежая)?",
      stim: `<div class="qz-clue"><div class="qz-clue-t" style="color:#FB923C">📅 Машина времени Steam</div><div class="qz-clue-s">Сравни даты релиза четырёх игр из библиотеки.</div></div>`,
      options: shuffle(ch).map(o => ({ label: o.shortName, sub: o.genre, ok: o.appid === win.appid })),
      explain: `Правильный ответ — <b>${esc(win.shortName)}</b> (<b>${win.year} г.</b>).`
    };
  }

  const GENS = {
    review: p => genReview(p),
    screenshot: p => genShot(p),
    tags: p => genTags(p),
    desc: p => genDesc(p),
    personal: (p, st) => genPersonal(p, st),
    facts: p => genFacts(p),
  };

  function nextQuestionObj(state) {
    if (!typeBag.length) typeBag = shuffle(Array.from(enabledTypes));
    const tried = new Set();
    for (let r = 0; r < 2; r++) {
      while (typeBag.length) {
        const t = typeBag.shift();
        if (tried.has(t)) continue;
        tried.add(t);
        const fn = GENS[t];
        if (!fn) continue;
        for (let k = 0; k < 14; k++) {
          const q = fn(activePool, state);
          if (q) { usedSigs.add(q.sig); return q; }
        }
      }
      typeBag = shuffle(Array.from(enabledTypes));
    }
    usedSigs.clear();
    for (const t of shuffle(Array.from(enabledTypes))) {
      const fn = GENS[t];
      if (!fn) continue;
      for (let k = 0; k < 10; k++) {
        const q = fn(activePool, state);
        if (q) { usedSigs.add(q.sig); return q; }
      }
    }
    return null;
  }

  async function preloadReviewsIfNeeded(root, pool) {
    if (!enabledTypes.has("review")) return;
    const need = shuffle(pool.filter(g => !g.reviews || g.reviews.length === 0)).slice(0, 16);
    if (!need.length) return;

    const box = root.querySelector("#qzLoadBox");
    const txt = root.querySelector("#qzLoadTxt");
    const fill = root.querySelector("#qzLoadFill");
    box.classList.remove("hidden");
    let done = 0, idx = 0;
    txt.textContent = `Загружаю реальные отзывы из Steam API: 0 / ${need.length}...`;
    fill.style.width = "5%";

    async function worker() {
      while (idx < need.length) {
        const g = need[idx++];
        await window.SteamHub.api.fetchReviews(g.appid);
        done++;
        if (currentRoot) {
          txt.textContent = `Загружаю реальные отзывы из Steam API: ${done} / ${need.length}...`;
          fill.style.width = `${Math.round((done / need.length) * 100)}%`;
        }
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    if (currentRoot) box.classList.add("hidden");
  }

  window.SteamHub.registerView("quiz", {
    mount(root, state) {
      ensureStyles();
      currentRoot = root;
      currentState = state;
      const bestKey = `steam_hub_quiz_best_${state.steamId}`;
      try { bestScore = Number(localStorage.getItem(bestKey) || 0) || 0; } catch (_) { bestScore = 0; }

      const playedCnt = state.games.filter(g => g.mins > 0).length;
      const { esc, headerUrl } = window.SteamHub.utils;

      root.innerHTML = `
        <div class="qz-wrap">
          <div class="qz-hud">
            <div>
              <div class="qz-hud-title">🎲 Персональный Steam-квиз — ${esc(state.nickname)}</div>
              <div class="qz-hud-sub">Запущено игр: <b>${playedCnt}</b> • Отзывы подгружаются напрямую из Steam Web API</div>
            </div>
            <div class="qz-pills">
              <div class="qz-pill"><div class="qz-pill-l">Счёт</div><div id="qzScore" class="qz-pill-v" style="color:#34D399">0</div></div>
              <div class="qz-pill"><div class="qz-pill-l">Серия</div><div id="qzStreak" class="qz-pill-v" style="color:#FACC15">🔥 0</div></div>
              <div class="qz-pill"><div class="qz-pill-l">Рекорд</div><div id="qzBest" class="qz-pill-v" style="color:#38BDF8">${bestScore}</div></div>
            </div>
          </div>

          <section id="qzStart" class="qz-panel">
            <div class="qz-start-t">Настрой свой случайный квиз</div>
            <div class="qz-start-d">Выбери длину, пул игр и типы вопросов. Если включены «Отзывы из Steam», квиз сам быстро подгрузит свежие отзывы через Cloudflare Worker перед стартом.</div>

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

      function updHud() {
        root.querySelector("#qzScore").textContent = score;
        root.querySelector("#qzStreak").textContent = `🔥 ${streak}`;
        if (score > bestScore) {
          bestScore = score;
          try { localStorage.setItem(bestKey, String(bestScore)); } catch (_) {}
          root.querySelector("#qzBest").textContent = bestScore;
        }
      }

      function showResults() {
        root.querySelector("#qzPlay").classList.add("hidden");
        root.querySelector("#qzRes").classList.remove("hidden");
        const tot = Object.values(statsByType).reduce((s, v) => s + v.total, 0);
        const pct = tot > 0 ? Math.round((score / tot) * 100) : 0;
        root.querySelector("#qzResSc").textContent = `${score} / ${tot} (${pct}%)`;
        let rk = "🌱 Гость своей библиотеки";
        if (pct >= 90) rk = "👑 Грандмастер и Архивариус Steam";
        else if (pct >= 75) rk = "⚔️ Закалённый ветеран";
        else if (pct >= 55) rk = "🧭 Уверенный знаток своих игр";
        else if (pct >= 35) rk = "🎲 Пора перепройти классику!";
        root.querySelector("#qzResRk").textContent = rk;
        root.querySelector("#qzResSub").textContent = `Лучшая серия: 🔥 ${maxStreak} • Рекорд профиля: ${bestScore}`;

        const bd = root.querySelector("#qzBd");
        bd.innerHTML = "";
        Object.entries(statsByType).forEach(([t, st]) => {
          const tm = TYPE_META[t] || { label: t, color: "#38BDF8" };
          const p = st.total > 0 ? Math.round((st.ok / st.total) * 100) : 0;
          const c = document.createElement("div");
          c.className = "qz-bd-c"; c.style.borderLeft = `3px solid ${tm.color}`;
          c.innerHTML = `<div style="font-size:12px;color:var(--text-sub);font-weight:700">${tm.label}</div><div style="font-size:18px;font-weight:900;margin-top:4px">${st.ok} / ${st.total} <span style="font-size:12.5px;color:var(--text-sub)">(${p}%)</span></div>`;
          bd.appendChild(c);
        });
      }

      function selectAns(idx) {
        if (answered || !currentQ) return;
        answered = true;
        if (currentQ.onReveal) currentQ.onReveal();
        const ok = Boolean(currentQ.options[idx]?.ok);
        if (!statsByType[currentQ.type]) statsByType[currentQ.type] = { ok: 0, total: 0 };
        statsByType[currentQ.type].total++;
        if (ok) { statsByType[currentQ.type].ok++; score++; streak++; if (streak > maxStreak) maxStreak = streak; }
        else streak = 0;
        updHud();

        root.querySelectorAll("#qzOpts .qz-opt").forEach((b, i) => {
          b.disabled = true;
          if (currentQ.options[i].ok) b.classList.add("ok");
          else if (i === idx) b.classList.add("bad");
          else b.classList.add("muted");
        });
        if (cfgCount > 0) root.querySelector("#qzProg").style.width = `${(qIndex / cfgCount) * 100}%`;

        const g = currentQ.target;
        const fb = root.querySelector("#qzFb");
        fb.className = "qz-fb " + (ok ? "ok" : "bad");
        const isLast = (cfgCount > 0 && qIndex >= cfgCount);
        fb.innerHTML = `
          <div class="qz-fb-th"><img src="${headerUrl(g.appid)}" alt="" onerror="this.style.display='none'"></div>
          <div class="qz-fb-txt">
            <div style="font-size:14.5px;font-weight:800;color:${ok ? '#34D399' : '#F43F5E'};margin-bottom:3px">${ok ? '✅ Верно!' : '❌ Мимо!'}</div>
            <div style="font-size:12.5px;color:var(--text-sub);line-height:1.4">${currentQ.explain}</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center">
            <a class="qz-btn-sec" style="text-decoration:none" href="https://store.steampowered.com/app/${g.appid}/" target="_blank" rel="noopener">Steam ↗</a>
            <button type="button" id="qzNext" class="qz-next-btn">${isLast ? 'Итоги 🏆' : 'Дальше →'}</button>
          </div>`;
        fb.querySelector("#qzNext").onclick = renderNext;
      }

      function renderNext() {
        if (cfgCount > 0 && qIndex >= cfgCount) { showResults(); return; }
        currentQ = nextQuestionObj(state);
        if (!currentQ) { showResults(); return; }
        qIndex++; answered = false;

        const tm = TYPE_META[currentQ.type] || { label: "Квиз", color: "#38BDF8" };
        const badge = root.querySelector("#qzBadge");
        badge.textContent = tm.label; badge.style.setProperty("--q-clr", tm.color);
        root.querySelector("#qzCounter").textContent = cfgCount > 0 ? `Вопрос ${qIndex} из ${cfgCount}` : `Вопрос #${qIndex} (∞)`;
        root.querySelector("#qzProg").style.width = cfgCount > 0 ? `${((qIndex - 1) / cfgCount) * 100}%` : "100%";
        root.querySelector("#qzPrompt").textContent = currentQ.prompt;
        root.querySelector("#qzStim").innerHTML = currentQ.stim;

        const ow = root.querySelector("#qzOpts");
        ow.innerHTML = "";
        currentQ.options.forEach((o, i) => {
          const b = document.createElement("button");
          b.type = "button"; b.className = "qz-opt";
          b.innerHTML = `<span class="qz-key">${i + 1}</span><div><div>${esc(o.label)}</div>${o.sub ? `<div class="qz-opt-s">${esc(o.sub)}</div>` : ""}</div>`;
          b.onclick = () => selectAns(i);
          ow.appendChild(b);
        });
        const fb = root.querySelector("#qzFb");
        fb.className = "qz-fb hidden"; fb.innerHTML = "";
      }

      async function startQuiz() {
        if (!enabledTypes.size) { alert("Выберите хотя бы один тип вопросов!"); return; }
        activePool = getPool(state);
        if (activePool.length < 4) { alert("Нужно минимум 4 запущенные игры в выбранном пуле."); return; }
        const btn = root.querySelector("#qzBtnStart");
        btn.disabled = true;
        await preloadReviewsIfNeeded(root, activePool);
        btn.disabled = false;
        if (!currentRoot) return;

        qIndex = 0; score = 0; streak = 0; maxStreak = 0;
        usedSigs.clear(); statsByType = {};
        typeBag = shuffle(Array.from(enabledTypes));
        updHud();
        root.querySelector("#qzStart").classList.add("hidden");
        root.querySelector("#qzRes").classList.add("hidden");
        root.querySelector("#qzPlay").classList.remove("hidden");
        renderNext();
      }

      root.querySelectorAll("#qzCount .qz-chip").forEach(ch => {
        ch.onclick = () => {
          cfgCount = Number(ch.dataset.val);
          root.querySelectorAll("#qzCount .qz-chip").forEach(c => c.classList.remove("active"));
          ch.classList.add("active");
        };
      });
      root.querySelectorAll("#qzPool .qz-chip").forEach(ch => {
        ch.onclick = () => {
          cfgPool = ch.dataset.val;
          root.querySelectorAll("#qzPool .qz-chip").forEach(c => c.classList.remove("active"));
          ch.classList.add("active");
          refreshCounters(root, state);
        };
      });
      root.querySelectorAll("#qzTypes .qz-chip").forEach(ch => {
        ch.onclick = () => {
          const t = ch.dataset.type;
          if (enabledTypes.has(t)) { enabledTypes.delete(t); ch.classList.remove("active"); }
          else { enabledTypes.add(t); ch.classList.add("active"); }
        };
      });

      root.querySelector("#qzBtnStart").onclick = startQuiz;
      root.querySelector("#qzReplay").onclick = startQuiz;
      root.querySelector("#qzQuit").onclick = showResults;
      root.querySelector("#qzMenu").onclick = () => {
        root.querySelector("#qzRes").classList.add("hidden");
        root.querySelector("#qzStart").classList.remove("hidden");
        refreshCounters(root, state);
      };

      keyHandler = e => {
        if (!currentRoot || root.querySelector("#qzPlay").classList.contains("hidden")) return;
        if (!answered && ["1", "2", "3", "4"].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (currentQ && idx < currentQ.options.length) selectAns(idx);
        } else if (answered && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          renderNext();
        }
      };
      document.addEventListener("keydown", keyHandler);
      refreshCounters(root, state);
    },

    onDataUpdate(state) {
      currentState = state;
      if (currentRoot) refreshCounters(currentRoot, state);
    },
    onThemeChange() {},
    unmount() {
      if (keyHandler) { document.removeEventListener("keydown", keyHandler); keyHandler = null; }
      currentRoot = null;
    }
  });
})();
