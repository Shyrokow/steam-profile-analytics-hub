import "./styles/tokens.css";
import "./styles/main.css";
import "./styles/data-table.css";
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
  type ThemeMode,
} from "./store/appStore.js";
import { closeModal, openGameModal } from "./ui/modal.js";
import { createWelcomePlanet, type WelcomePlanetController } from "./ui/welcomePlanet.js";
import { esc } from "./utils/format.js";
import { calendarView } from "./views/calendar/index.js";
import { compareView } from "./views/compare/index.js";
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
  compare: compareView,
  periodic: periodicView,
  tierlist: tierlistView,
  quiz: quizView,
  calendar: calendarView,
  global: globalView,
  inventory: inventoryView,
  recommend: recommendView,
};
const STANDALONE_TABS = new Set<TabId>(["compare"]);
let mountedTab: TabId | null = null;
let welcomePlanet: WelcomePlanetController | null = null;

const TAB_LABELS: Record<TabId, string> = {
  infographic: "Инфографика",
  compare: "Сравнение профилей",
  periodic: "Таблица Менделеева",
  tierlist: "Тир-лист S → F",
  quiz: "Квиз по профилю",
  calendar: "Календарь истории",
  global: "Мировой рейтинг",
  inventory: "Инвентарь и стоимость",
  recommend: "Умные рекомендации",
};

const SUN_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
const MOON_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
const LINK_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`;
const CHECK_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;

function setSidebarOpen(open: boolean): void {
  document.getElementById("appSidebar")?.classList.toggle("open", open);
  document.getElementById("sidebarBackdrop")?.classList.toggle("open", open);
  document.getElementById("btnMobileNav")?.setAttribute("aria-expanded", open ? "true" : "false");
}

function showWelcomeScreen(): void {
  document.getElementById("welcomeScreen")?.classList.remove("hidden");
  document.getElementById("viewRoot")?.classList.add("hidden");
  const crumb = document.getElementById("topbarBreadcrumb");
  if (crumb) crumb.textContent = "Главная";
  welcomePlanet?.start();
}

function showWorkspaceView(tab: TabId): void {
  document.getElementById("welcomeScreen")?.classList.add("hidden");
  document.getElementById("viewRoot")?.classList.remove("hidden");
  const crumb = document.getElementById("topbarBreadcrumb");
  if (crumb) crumb.textContent = TAB_LABELS[tab];
  welcomePlanet?.stop();
}

function syncHeaderAndBars(state: AppState): void {
  const errEl = document.getElementById("errorBanner");
  if (errEl) {
    if (state.error) {
      errEl.textContent = state.error;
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
  const heroBtn = document.getElementById("btnHeroLoad") as HTMLButtonElement | null;
  if (heroBtn) heroBtn.disabled = state.loading;

  const titleEl = document.getElementById("hubTitle");
  const subEl = document.getElementById("hubSubtitle");
  const avEl = document.getElementById("hubAvatar");
  const shareBtn = document.getElementById("btnShareLink");
  const statsBox = document.getElementById("sidebarProfileStats");
  const gamesCountEl = document.getElementById("sidebarGamesCount");
  const hoursCountEl = document.getElementById("sidebarHoursCount");

  if (titleEl && avEl && shareBtn) {
    if (!state.steamId) {
      titleEl.textContent = "Steam Analytics";
      if (subEl) subEl.textContent = "Профиль не выбран";
      avEl.textContent = "S";
      shareBtn.classList.add("hidden");
      statsBox?.classList.add("hidden");
    } else {
      titleEl.textContent = state.nickname;
      if (subEl) subEl.textContent = state.steamId;
      shareBtn.classList.remove("hidden");

      if (statsBox && gamesCountEl && hoursCountEl) {
        const totalHours = Math.round(state.games.reduce((s, g) => s + g.hours, 0));
        gamesCountEl.textContent = state.games.length.toLocaleString("ru-RU");
        hoursCountEl.textContent = totalHours.toLocaleString("ru-RU");
        statsBox.classList.remove("hidden");
      }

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
      <h2>Профиль «${esc(state.nickname)}» загружен (${state.games.length} игр)</h2>
      <p>Модуль <b>${esc(TAB_LABELS[tabId])}</b>:</p>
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
  if (!appState.steamId && !STANDALONE_TABS.has(appState.activeTab)) return;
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

function applyThemeDom(theme: ThemeMode): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  const btn = document.getElementById("btnThemeToggle");
  if (btn) {
    const isDark = theme === "dark";
    btn.innerHTML = `${isDark ? SUN_SVG : MOON_SVG}<span>${isDark ? "Светлая" : "Тёмная"}</span>`;
    btn.setAttribute("aria-label", isDark ? "Переключить на светлую тему" : "Переключить на тёмную тему");
    btn.title = isDark ? "Переключить на светлую тему" : "Переключить на тёмную тему";
  }
  welcomePlanet?.setTheme(theme);
}

function syncNavSelection(tab: TabId): void {
  document.querySelectorAll<HTMLElement>(".hub-tab").forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle("active", active);
    b.setAttribute("aria-current", active ? "page" : "false");
  });
  if (appState.steamId || STANDALONE_TABS.has(tab)) {
    const crumb = document.getElementById("topbarBreadcrumb");
    if (crumb) crumb.textContent = TAB_LABELS[tab];
  }
  setSidebarOpen(false);
}

subscribeStore((event, state) => {
  syncHeaderAndBars(state);

  if (event.type === "profile_loaded") {
    const input = document.getElementById("steamInput") as HTMLInputElement | null;
    if (input) input.value = state.steamId;
    const heroInput = document.getElementById("heroSteamInput") as HTMLInputElement | null;
    if (heroInput) heroInput.value = state.steamId;
    showWorkspaceView(state.activeTab);
    mountActiveTab(true);
  } else if (event.type === "data_updated") {
    const mod = views[state.activeTab];
    const root = document.getElementById("viewRoot");
    if (mod?.onDataUpdate) mod.onDataUpdate(state);
    else if (!mod && root && state.steamId) renderPlaceholder(root, state.activeTab, state);
  } else if (event.type === "region_changed") {
    views[state.activeTab]?.onRegionChange?.(event.region, state);
  } else if (event.type === "theme_changed") {
    applyThemeDom(event.theme);
    views[state.activeTab]?.onThemeChange?.(event.theme);
  } else if (event.type === "tab_changed") {
    syncNavSelection(event.tab);
    if (state.steamId || STANDALONE_TABS.has(event.tab)) {
      showWorkspaceView(event.tab);
      mountActiveTab(false);
    } else {
      showWelcomeScreen();
    }
  }
});

// Wire UI events
document.getElementById("profileForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("steamInput") as HTMLInputElement | null;
  if (input) void loadProfile(input.value);
});

document.getElementById("heroProfileForm")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("heroSteamInput") as HTMLInputElement | null;
  if (input) void loadProfile(input.value);
});

document.getElementById("hubBrandBtn")?.addEventListener("click", () => {
  showWelcomeScreen();
  setSidebarOpen(false);
});

document.getElementById("btnMobileNav")?.addEventListener("click", () => {
  const sidebar = document.getElementById("appSidebar");
  setSidebarOpen(!sidebar?.classList.contains("open"));
});

document.getElementById("btnCloseSidebar")?.addEventListener("click", () => {
  setSidebarOpen(false);
});

document.getElementById("sidebarBackdrop")?.addEventListener("click", () => {
  setSidebarOpen(false);
});

document.querySelectorAll<HTMLElement>(".hub-tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.dataset.tab as TabId | undefined;
    if (!tab) return;
    if (appState.steamId || STANDALONE_TABS.has(tab)) {
      showWorkspaceView(tab);
    }
    setActiveTab(tab);
  });
});

document.getElementById("btnThemeToggle")?.addEventListener("click", () => {
  setTheme(appState.theme === "dark" ? "light" : "dark");
});

document.getElementById("btnShareLink")?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(window.location.href);
    const b = document.getElementById("btnShareLink");
    if (b) {
      b.innerHTML = CHECK_SVG;
      setTimeout(() => {
        b.innerHTML = LINK_SVG;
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
    setSidebarOpen(false);
  }
});

// Bootstrap
initSavedPreferences();

const planetCanvas = document.getElementById("welcomePlanetCanvas") as HTMLCanvasElement | null;
if (planetCanvas) {
  welcomePlanet = createWelcomePlanet(planetCanvas, appState.theme);
  welcomePlanet.start();
}

applyThemeDom(appState.theme);
syncNavSelection(appState.activeTab);
void cleanupExpiredIdbCache();

const qa = document.getElementById("quickActions");
if (qa) {
  const lastId = getLastSavedSteamId();
  if (lastId) {
    const b1 = document.createElement("button");
    b1.type = "button";
    b1.className = "hub-btn";
    b1.textContent = `Последний профиль (${lastId})`;
    b1.addEventListener("click", () => void loadProfile(lastId));
    qa.appendChild(b1);
  }
  const bDemo = document.createElement("button");
  bDemo.type = "button";
  bDemo.className = "hub-btn";
  bDemo.textContent = "Демо-профиль (76561198065100435)";
  bDemo.addEventListener("click", () => void loadProfile("76561198065100435"));
  qa.appendChild(bDemo);

  const bCompare = document.createElement("button");
  bCompare.type = "button";
  bCompare.className = "hub-btn";
  bCompare.textContent = "Сравнить два профиля";
  bCompare.addEventListener("click", () => setActiveTab("compare"));
  qa.appendChild(bCompare);
}

const urlParams = new URLSearchParams(window.location.search);
const urlId = urlParams.get("id");
const urlTab = urlParams.get("tab") as TabId | null;
if (urlTab === "compare" || (urlParams.get("a") && urlParams.get("b"))) {
  setActiveTab("compare");
}
if (urlId) void loadProfile(urlId);
