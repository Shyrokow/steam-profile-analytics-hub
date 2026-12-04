import "./styles/main.css";
import { GENRE_PALETTE, REGIONS, classifyGenre } from "@steam-hub/shared";

interface HealthResponse {
  status: string;
  service: string;
  genresCount: number;
  timestamp: string;
}

const root = document.getElementById("app");
if (root) {
  const sampleGenre = classifyGenre({ "souls-like": 1000, "action rpg": 500 }, ["Action", "RPG"]);

  root.innerHTML = `
    <section class="boot-card">
      <div class="boot-badge">STEAM HUB v2 • MONOREPO READY</div>
      <h1>Steam Profile Analytics Hub</h1>
      <p class="boot-meta">
        Регионов: <strong>${Object.keys(REGIONS).length}</strong> ·
        Жанров: <strong>${Object.keys(GENRE_PALETTE).length}</strong> ·
        Тест классификатора: <strong>${sampleGenre}</strong>
      </p>
      <div id="apiStatus" class="boot-status">Проверка подключения к /api/health...</div>
    </section>
  `;

  const statusEl = document.getElementById("apiStatus");
  fetch("/api/health")
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as HealthResponse;
    })
    .then((data) => {
      if (statusEl) {
        statusEl.textContent = `API OK: ${data.service} (${data.genresCount} жанров)`;
      }
    })
    .catch(() => {
      if (statusEl) {
        statusEl.textContent = "API ещё не запущен (запусти: pnpm dev)";
      }
    });
}
