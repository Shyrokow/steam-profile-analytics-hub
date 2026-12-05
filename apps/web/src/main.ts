import "./styles/main.css";
import "./styles/crt.css";
import { cleanupExpiredIdbCache } from "./storage/idbCache.js";
import {
  appState,
  getLastSavedSteamId,
  initSavedPreferences,
  loadProfile,
  setActiveTab,
  setTheme,
  subscribeStore,
  type AppState,
} from "./store/appStore.js";
import { closeModal, openGameModal } from "./ui/modal.js";
import { esc } from "./utils/format.js";
import { calendarView } from "./views/calendar/index.js";
import { globalView } from "./views/global/index.js";
import { infographicView } from "./views/infographic/index.js";
import { inventoryView } from "./views/inventory/index.js";
import { periodicView } from "./views/periodic/index.js";
import { quizView } from "./views/quiz/index.js";
import { recommendView } from "./views/recommend/index.js";
import { tierlistView } from "./views/tierlist/index.js";
import type { TabId, ViewModule } from "./views/types.js";

const views: Partial<Record<TabId, ViewModule>> = {
  infographic: infographicView,
  periodic: periodicView,
  tierlist: tierlistView,
  quiz: quizView,
  calendar: calendarView,
  global: globalView,
  inventory: inventoryView,
  recommend: recommendView,
};
let mountedTab: TabId | null = null;

const TAB_LABELS: Record<TabId, string> = {
  infographic: "Инфографика",
  periodic: "Таблица Менделеева",
  tierlist: "Тир-лист S → F",
  quiz: "Квиз по профилю",
  calendar: "Календарь истории",
  global: "Мировой рейтинг",
  inventory: "Инвентарь и стоимость",
  recommend: "Умные рекомендации",
};

function closeNavDropdown(): void {
  document.getElementById("hubNavDropdown")?.classList.remove("open");
  document.getElementById("hubNavTrigger")?.setAttribute("aria-expanded", "false");
}

function syncHeaderAndBars(state: AppState): void {
  const errEl = document.getElementById("errorBanner");
  if (errEl) {
    if (state.error) {
      errEl.textContent = `⚠️ ${state.error}`;
      errEl.classList.remove("hidden");
    } else {
      errEl.textContent = "";
      errEl.classList.add("hidden");
    }
  }

  const bar = document.getElementById("statusBar");
  const txt = document.getElementById("statusText");
  const fill = document.getElementById("statusFill");
  if (bar && txt && fill) {
    if (!state.status.text) {
      bar.classList.add("hidden");
    } else {
      bar.classList.remove("hidden");
      txt.textContent = state.status.text;
      fill.style.width = `${Math.max(0, Math.min(100, state.status.pct))}%`;
    }
  }

  const btn = document.getElementById("btnLoadProfile") as HTMLButtonElement | null;
  if (btn) btn.disabled = state.loading;

  const titleEl = document.getElementById("hubTitle");
  const avEl = document.getElementById("hubAvatar");
  const shareBtn = document.getElementById("btnShareLink");
  if (titleEl && avEl && shareBtn) {
    if (!state.steamId) {
      titleEl.textContent = "Steam Analytics";
      avEl.textContent = "S";
      shareBtn.classList.add("hidden");
    } else {
      titleEl.textContent = state.nickname;
      shareBtn.classList.remove("hidden");
      if (state.avatarUrl) {
        const img = new Image();
        img.src = state.avatarUrl;
        img.alt = state.nickname;
        img.onload = () => {
          avEl.innerHTML = "";
          avEl.appendChild(img);
        };
      } else {
        avEl.textContent = (state.nickname.trim().slice(0, 1) || "S").toUpperCase();
      }
    }
  }
}

function renderPlaceholder(root: HTMLElement, tabId: TabId, state: AppState): void {
  const top12 = state.games
    .slice(0, 12)
    .map(
      (g) => `
    <div class="pg-item" data-appid="${g.appid}">
      <div class="pg-sym">${esc(g.symbol)}</div>
      <div class="pg-info">
        <div class="pg-name">#${g.rank} ${esc(g.shortName)}</div>
        <div class="pg-sub">${esc(g.prettyTime)} • ${esc(g.genre)}</div>
      </div>
    </div>`,
    )
    .join("");

  root.innerHTML = `
    <div class="placeholder-card">
      <h2>✅ Профиль «${esc(state.nickname)}» загружен (${state.games.length} игр)</h2>
      <p>Модуль <b>${esc(TAB_LABELS[tabId])}</b> готов к переносу на Этапе 5Б. Данные уже загружены через пакетный <code>POST /api/apps/batch</code> и кэш IndexedDB:</p>
      <div class="preview-games-grid">${top12}</div>
    </div>
  `;

  root.querySelectorAll<HTMLElement>(".pg-item").forEach((el) => {
    el.addEventListener("click", () => {
      const gm = state.games.find((x) => x.appid === Number(el.dataset.appid));
      if (gm) openGameModal(gm);
    });
  });
}

function mountActiveTab(force = false): void {
  if (!appState.steamId) return;
  const root = document.getElementById("viewRoot");
  if (!root) return;

  if (mountedTab && (mountedTab !== appState.activeTab || force)) {
    try {
      views[mountedTab]?.unmount?.();
    } catch {
      // ignore
    }
  }

  root.innerHTML = "";
  mountedTab = appState.activeTab;
  const mod = views[appState.activeTab];
  if (mod) {
    mod.mount(root, appState);
  } else {
    renderPlaceholder(root, appState.activeTab, appState);
  }
}

function applyThemeDom(isCrt: boolean): void {
  document.body.classList.toggle("theme-crt", isCrt);
  const btn = document.getElementById("btnThemeToggle");
  if (btn) btn.textContent = isCrt ? "🎨 Стандарт" : "📟 ПРОЕКТ // CRT";
}

function syncNavDropdown(tab: TabId): void {
  document.querySelectorAll<HTMLElement>(".hub-tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === tab);
  });
  const activeItem = document.querySelector<HTMLElement>(`.hub-tab[data-tab="${tab}"]`);
  const lbl = document.getElementById("hubNavLabel");
  if (lbl && activeItem?.dataset.label) lbl.textContent = activeItem.dataset.label;
  closeNavDropdown();
}

subscribeStore((event, state) => {
  syncHeaderAndBars(state);

  if (event.type === "profile_loaded") {
    const input = document.getElementById("steamInput") as HTMLInputElement | null;
    if (input) input.value = state.steamId;
    document.getElementById("welcomeScreen")?.classList.add("hidden");
    document.getElementById("viewRoot")?.classList.remove("hidden");
    mountActiveTab(true);
  } else if (event.type === "data_updated") {
    const mod = views[state.activeTab];
    const root = document.getElementById("viewRoot");
    if (mod?.onDataUpdate) mod.onDataUpdate(state);
    else if (!mod && root && state.steamId) renderPlaceholder(root, state.activeTab, state);
  } else if (event.type === "region_changed") {
    views[state.activeTab]?.onRegionChange?.(event.region, state);
  } else if (event.type === "theme_changed") {
    applyThemeDom(event.isCrt);
    views[state.activeTab]?.onThemeChange?.(event.isCrt);
  } else if (event.type === "tab_changed") {
    syncNavDropdown(event.tab);
    mountActiveTab(false);
  }
});

// Wire UI events
document.getElementById("profileForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("steamInput") as HTMLInputElement | null;
  if (input) void loadProfile(input.value);
});

document.getElementById("hubNavTrigger")?.addEventListener("click", (e) => {
  e.stopPropagation();
  const dd = document.getElementById("hubNavDropdown");
  const tr = document.getElementById("hubNavTrigger");
  if (!dd) return;
  const open = dd.classList.toggle("open");
  tr?.setAttribute("aria-expanded", open ? "true" : "false");
});

document.querySelectorAll<HTMLElement>(".hub-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab as TabId | undefined;
    if (tab) setActiveTab(tab);
  });
});

document.addEventListener("click", (e) => {
  const dd = document.getElementById("hubNavDropdown");
  if (dd && !dd.contains(e.target as Node)) closeNavDropdown();
});

document.getElementById("btnThemeToggle")?.addEventListener("click", () => {
  setTheme(!appState.isCrt);
});

document.getElementById("btnShareLink")?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    const b = document.getElementById("btnShareLink");
    if (b) {
      b.textContent = "✅";
      setTimeout(() => {
        b.textContent = "🔗";
      }, 1400);
    }
  } catch {
    // ignore
  }
});

document.getElementById("modalBackdrop")?.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).id === "modalBackdrop") closeModal();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeModal();
    closeNavDropdown();
  }
});

// Bootstrap
initSavedPreferences();
applyThemeDom(appState.isCrt);
syncNavDropdown(appState.activeTab);
void cleanupExpiredIdbCache();

const qa = document.getElementById("quickActions");
if (qa) {
  const lastId = getLastSavedSteamId();
  if (lastId) {
    const b1 = document.createElement("button");
    b1.type = "button";
    b1.className = "hub-btn hub-btn-primary";
    b1.textContent = `⚡ Открыть последний профиль (${lastId})`;
    b1.addEventListener("click", () => void loadProfile(lastId));
    qa.appendChild(b1);
  }
  const bDemo = document.createElement("button");
  bDemo.type = "button";
  bDemo.className = "hub-btn";
  bDemo.textContent = "🎮 Загрузить демо-профиль (76561198065100435)";
  bDemo.addEventListener("click", () => void loadProfile("76561198065100435"));
  qa.appendChild(bDemo);
}

const urlId = new URLSearchParams(window.location.search).get("id");
if (urlId) void loadProfile(urlId);
