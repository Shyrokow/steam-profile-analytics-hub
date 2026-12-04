import { appState, getRegionConfig, type ClientGame } from "../store/appStore.js";
import { esc, fmtMoney, headerUrl } from "../utils/format.js";

export function closeModal(): void {
  document.getElementById("modalBackdrop")?.classList.remove("open");
}

export function openGameModal(g: ClientGame): void {
  const modalCard = document.getElementById("modalCard");
  const modalContent = document.getElementById("modalContent");
  const modalBackdrop = document.getElementById("modalBackdrop");
  if (!modalCard || !modalContent || !modalBackdrop) return;

  const totalH = appState.games.reduce((s, x) => s + x.hours, 0);
  const pct = totalH > 0 ? ((g.hours / totalH) * 100).toFixed(2) : "0.00";
  const clr = appState.isCrt ? "#80FFB2" : g.color || "#38BDF8";
  modalCard.style.borderColor = clr;

  const tagsHtml = g.tags.slice(0, 8).map((t) => `<span class="m-tag">#${esc(t)}</span>`).join("");
  const priceOrRating = g.rating
    ? `★ ${g.rating}%`
    : g.price !== null
      ? g.price === 0
        ? "Free"
        : fmtMoney(g.price, getRegionConfig())
      : "Н/Д";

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
          <div style="font-size:12px;font-weight:700;color:${clr};margin-top:3px">${esc(g.genre)} • Тир ${g.tier}${g.year ? ` • ${g.year}` : ""}</div>
        </div>
      </div>
    </div>
    <div class="m-body">
      <div class="m-stats">
        <div class="m-st"><div class="m-st-l">Наиграно</div><div class="m-st-v">${esc(g.prettyTime)}</div></div>
        <div class="m-st"><div class="m-st-l">Доля профиля</div><div class="m-st-v">${pct}%</div></div>
        <div class="m-st"><div class="m-st-l">Цена / Рейтинг</div><div class="m-st-v">${esc(priceOrRating)}</div></div>
      </div>
      <div class="m-desc">${g.desc ? esc(g.desc) : "Описание подгружается из Steam Store API или отсутствует."}</div>
      ${tagsHtml ? `<div class="m-tags">${tagsHtml}</div>` : ""}
      <div class="m-links">
        <a class="m-btn-st" href="https://store.steampowered.com/app/${g.appid}/" target="_blank" rel="noopener">Открыть в Steam ↗</a>
        <a class="m-btn-db" href="https://steamdb.info/app/${g.appid}/" target="_blank" rel="noopener">Открыть на SteamDB ↗</a>
      </div>
    </div>
  `;

  modalContent.querySelector<HTMLImageElement>("img")?.addEventListener("error", (e) => {
    (e.currentTarget as HTMLImageElement).style.display = "none";
  });
  modalContent.querySelector("[data-close-modal]")?.addEventListener("click", closeModal);
  modalBackdrop.classList.add("open");
}

export function openGamesListModal(
  title: string,
  subtitle: string,
  gamesList: readonly ClientGame[],
): void {
  const modalContent = document.getElementById("modalContent");
  const modalBackdrop = document.getElementById("modalBackdrop");
  if (!modalContent || !modalBackdrop) return;

  const rows = gamesList
    .slice(0, 60)
    .map(
      (g) => `
    <div class="tlm-item" data-appid="${g.appid}">
      <img src="${headerUrl(g.appid)}" alt="" loading="lazy">
      <div style="flex:1;min-width:0">
        <div class="tlm-name">#${g.rank} ${esc(g.shortName)}</div>
        <div style="font-size:10.5px;color:var(--text-sub)">${esc(g.genre)}${g.rating ? ` • ★ ${g.rating}%` : ""}</div>
      </div>
      <div class="tlm-hrs">${g.mins > 0 ? `${g.hours.toFixed(1)} ч` : "0 ч"}</div>
    </div>`,
    )
    .join("");

  modalContent.innerHTML = `
    <div class="m-body">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <div>
          <div style="font-size:17px;font-weight:900;color:var(--text-main)">${esc(title)}</div>
          <div style="font-size:11.5px;color:var(--text-sub);margin-top:2px">${esc(subtitle)}</div>
        </div>
        <button type="button" class="hub-btn" data-close-modal>✕</button>
      </div>
      <div class="tier-list-modal">${rows || '<div style="color:var(--text-sub);font-size:13px">Нет игр в этой выборке</div>'}</div>
    </div>
  `;

  modalContent.querySelector("[data-close-modal]")?.addEventListener("click", closeModal);
  modalContent.querySelectorAll<HTMLElement>(".tlm-item").forEach((el) => {
    el.addEventListener("click", () => {
      const gm = appState.games.find((x) => x.appid === Number(el.dataset.appid));
      if (gm) openGameModal(gm);
    });
  });
  modalBackdrop.classList.add("open");
}
