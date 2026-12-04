# Журнал разработки (Changelog)

Поэтапная история рефакторинга **Steam Profile Analytics Hub** с zero-build serverless-монолита на **Node.js + Fastify + TypeScript + PostgreSQL 16 + Redis 7 + Vite**.

---

## Бэкап v1 — Инициализация Git и GitHub
* Установлены **MinGit 2.56.1** и **GitHub CLI 2.106.1**.
* Настроен `.gitignore` (исключены `node_modules/`, `.env*`, `dist/`, логи).
* Создан приватный репозиторий `Shyrokow/steam-profile-analytics-hub`.
* Коммит `6d30a37`: сохранён полный бэкап исходной версии v1 (17 файлов: код, 8 модулей `views/`, документация и планы).

---

## Этап 1 — Каркас монорепозитория, Docker и `@steam-hub/shared`
* Установлены **Node.js 26.14.0**, **pnpm 12.26.0** и **Docker Desktop 29.10.1**.
* Созданы корневые конфиги: `pnpm-workspace.yaml`, `package.json`, `tsconfig.base.json` (`strict: true`), `docker-compose.yml`, `.env.example`.
* Создан общий пакет `packages/shared`:
  * типы профиля, игр, цен, инвентаря и рекомендаций (`src/types/*.ts`);
  * 5 регионов и курсы валют (`src/constants/regions.ts`);
  * 24 жанра `GENRE_PALETTE`, матрица `TAG_RULES`, `classifyGenre()`, `assignTier()`, `generateChemicalSymbols()` (`src/constants/genres.ts`).
* Созданы каркасы `apps/api` (Fastify 5 + Zod + Prisma) и `apps/web` (Vite 6 + Vanilla TS с прокси `/api`).
* Проверка: `pnpm build` и `pnpm typecheck` без ошибок; проверена живая страница `http://127.0.0.1:5173`.
* Коммит `63acc8d` отправлен в GitHub.

---

## Этап 2 — PostgreSQL, схема Prisma (6 таблиц) и репозитории
* Подняты контейнеры `steam-hub-postgres` (PostgreSQL 16) и `steam-hub-redis` (Redis 7).
* В `apps/api/prisma/schema.prisma` описаны 6 таблиц: `apps`, `app_prices`, `price_history`, `app_relations`, `market_prices`, `profile_snapshots`.
* Создана и применена миграция `20261204231120_init`, сгенерирован Prisma Client.
* Реализован слой БД: `apps/api/src/db/prisma.ts`, `appRepo.ts`, `profileRepo.ts`.
* Добавлены параметры защиты Steam API в `.env.example` и `apps/api/src/config/env.ts` (`STEAM_MAX_REQ_PER_MIN=20`, `STEAM_MAX_REQ_PER_DAY=5000`, `STEAM_CONCURRENCY=2`, `STEAM_CIRCUIT_BREAKER_SEC=90`).
* Проверка: `/api/health` подтвердил `"db": "connected"`.
* Коммит `29650f2` отправлен в GitHub.

---

## Этап 3 — Модульный бэкенд, Redis, Circuit Breaker и пакетный API
* Установлены `ioredis` и `p-limit` в `apps/api`.
* Создана инфраструктура `apps/api/src/lib/`:
  * `redisCache.ts` — клиент Redis и JSON-кэш;
  * `circuitBreaker.ts` — предохранитель от `HTTP 429` и жёсткие минутный/дневной лимиты запросов к Steam;
  * `httpClient.ts` — единый HTTP-клиент с таймаутами, age-gate cookies и автоматической проверкой квот;
  * `currency.ts` — курсы валют (кэш 6 ч) и парсинг цен Steam.
* Вынесены изолированные парсеры в `apps/api/src/parsers/`: `reviewCleaner.ts`, `moreLikeParser.ts`, `devSearchParser.ts`.
* Созданы клиенты внешних API в `apps/api/src/clients/`: `steamWebClient.ts`, `steamStoreClient.ts`, `steamSpyClient.ts`, `marketClient.ts`.
* Реализованы сервисы (`services/`) и маршруты с валидацией Zod (`routes/`): все 13 совместимых GET-маршрутов + новый пакетный `POST /api/apps/batch`.
* Проверка: `pnpm build`, `pnpm typecheck` и `GET /api/health` (`"db": "connected"`, `"redis": "connected"`, `"steamQuota": { "usedMin": 0, "usedDay": 0 }`).
* Коммит `fce26a8` отправлен в GitHub.

---

## Этап 4 — Фоновый Cron цен скинов и автотесты Vitest
* Установлен `node-cron` (`+ @types/node-cron`) в `apps/api`.
* Создан планировщик `apps/api/src/jobs/marketPricesCron.ts`: раз в 6 часов (`0 */6 * * *`) обновляет оптовые цены USD для CS2 (`730`), Dota 2 (`570`), TF2 (`440`), Rust (`252490`) в PostgreSQL (`market_prices`) чанками по 500 записей и освежает курсы валют в Redis.
* Созданы локальные HTML-фикстуры (`apps/api/tests/fixtures/moreLike.html`, `devSearch.html`) и 4 тестовых файла на **Vitest**:
  * `moreLikeParser.test.ts` (3 теста);
  * `devSearchParser.test.ts` (2 теста);
  * `reviewCleaner.test.ts` (4 теста);
  * `circuitBreaker.test.ts` (3 теста — проверка OPEN после 429 и минутного лимита Steam API).
* Проверка: `pnpm test` (`12/12 passed` за 1.66 с), `pnpm build`, `pnpm typecheck`.
