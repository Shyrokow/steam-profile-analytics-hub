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
* Коммит `574a196` отправлен в GitHub.

---

## Этап 5А — Ядро фронтенда на Vite + TypeScript + IndexedDB
* Установлена библиотека `idb-keyval` в `apps/web`.
* Создан модуль `apps/web/src/storage/idbCache.ts` (хранение в IndexedDB с TTL и автоматической очисткой просроченных записей при старте).
* Создан типизированный API-клиент `apps/web/src/api/hubClient.ts` с использованием пакетного `POST /api/apps/batch` (1 запрос вместо 60).
* Создан типизированный стор `apps/web/src/store/appStore.ts` (полный отказ от глобального `window.SteamHub`, подписки `subscribeStore`, отмена устаревших сессий `loadSessionId`).
* Определён строгий интерфейс `ViewModule` (`apps/web/src/views/types.ts`), перенесена универсальная модалка (`apps/web/src/ui/modal.ts`), оболочка `apps/web/index.html`, стили `main.css` и отдельный файл CRT-темы `crt.css`.
* Проверка: `pnpm build` (Vite собрал бандлы с хэшами cache-busting за 156 мс), `pnpm typecheck` (0 ошибок), `pnpm test` (`12/12 passed`).
* Коммит `3f0167d` отправлен в GitHub.

---

## Этап 5Б (часть 1/4) — Модули `infographic` и `periodic`
* Перенесена **Инфографика** (`apps/web/src/views/infographic/index.ts` + `style.css`): 3D-глобус жанров на Canvas, спектр Топ-24 частиц, матрица тиров, 10 строк досье, 7 глифов, KPI-карточки, 4 графика (включая SVG-кольцо Парето), переключение регионов и CRT-тема.
* Перенесена **Таблица Менделеева** (`apps/web/src/views/periodic/index.ts` + `style.css`): раскладка 118 игр + секция изотопов, фильтры по жанрам/титанам/поиску, химический и обложечный режимы, модалка с анимированным SVG-атомом.
* Оба модуля подключены в `apps/web/src/main.ts`.
* Проверка: `pnpm build` (198 мс) и `pnpm typecheck` (0 ошибок).
* Коммит `3297818` отправлен в GitHub.

---

## Этап 5Б (часть 2/4) — Модули `tierlist` и `quiz`
* Перенесён **Тир-лист S → F** (`apps/web/src/views/tierlist/index.ts` + `style.css`): Drag & Drop между тирами, ручной перенос из модалки, сворачивание F-тира до 28 карточек, шкала распределения часов, сохранение переопределений в IndexedDB (`idbCache.ts`).
* Перенесён **Персональный квиз** (`apps/web/src/views/quiz/index.ts` + `style.css`): 6 типов вопросов (отзывы Steam с цензурой названия, размытые скриншоты, теги, описания, дуэли часов, студии/годы), управление клавишами `1–4`/`Enter`, сохранение рекорда в IndexedDB.
* Оба модуля подключены в `apps/web/src/main.ts`.
* Проверка: `pnpm build` (223 мс) и `pnpm typecheck` (0 ошибок).
* Коммит `4661822` отправлен в GitHub.

---

## Этап 5Б (часть 3/4) — Модули `calendar` и `global`
* Перенесён **Календарь истории** (`apps/web/src/views/calendar/index.ts` + `style.css`): реконструкция хронологии по ачивкам/значкам/запускам, столбчатая диаграмма по годам, тепловая карта `53×7`, инспектор дня и кэш в IndexedDB (24 ч).
* Перенесён **Мировой рейтинг** (`apps/web/src/views/global/index.ts` + `style.css`): 5 глобальных бенчмарков профиля, перцентили по часам и ачивкам через нормальное распределение (CDF), фильтр «Только 100%» и кэш сводки ачивок в IndexedDB (24 ч).
* Оба модуля подключены в `apps/web/src/main.ts`.
* Проверка: `pnpm build` (245 мс) и `pnpm typecheck` (0 ошибок).
* Коммит `1d29641` отправлен в GitHub.

---

## Этап 5Б (часть 4/4) — Модули `inventory` и `recommend` (завершение Этапа 5)
* Перенесён **Инвентарь** (`apps/web/src/views/inventory/index.ts` + `style.css`): сканирование инвентарей CS2, Dota 2, TF2, Rust и Steam (подарки/карточки), автоматическая оценка скинов по оптовой базе и точечная дооценка топ-предметов, SVG-кольцо распределения стоимости, фильтры/поиск/сортировка, модалка с ссылкой на Торговую площадку и кэш в IndexedDB (6 ч).
* Перенесён **Что поиграть (Рекомендатор)** (`apps/web/src/views/recommend/index.ts` + `style.css`): 6 режимов рекомендаций (`top`, `gem`, `similar`, `dev`, `sale`, `backlog`), ДНК-профиль вкусов с ручным исключением тегов, 4 источника кандидатов (вишлист, `More Like This`, студии, теги SteamSpy), 100-балльный скоринг, фильтрация по цене/скидке/году, сохранение дизлайков и кэш кандидатов в IndexedDB.
* Все 8 аналитических модулей подключены в `apps/web/src/main.ts` — миграция фронтенда (Этап 5) полностью завершена.
* Проверка: `pnpm build` (283 мс, 34 модуля), `pnpm typecheck` (0 ошибок), `pnpm test` (`12/12 passed`).
* Коммит `21b4bdd` отправлен в GitHub.

---

## Этап 6 — Production Docker, GitHub Actions CI/CD и API лидерборда БД
* Создан multi-stage `apps/api/Dockerfile` (`node:22-alpine`, `openssl`, `prisma generate`, `pnpm prune --prod`, non-root `USER node`, встроенный `HEALTHCHECK` на `/api/health`) и корневой `.dockerignore`.
* Настроен GitHub Actions CI (`.github/workflows/ci.yml`): автоматические `prisma generate`, `pnpm typecheck`, `pnpm test` и `pnpm build` на каждый `push` в `main` и `pull_request`.
* Расширен `apps/api/src/db/profileRepo.ts` и добавлен новый модуль маршрутов `apps/api/src/routes/stats.ts`:
  * `GET /api/stats/leaderboard?sort=hours|games|value|perfect&limit=1..100` — живой лидерборд проверенных профилей с Zod-валидацией;
  * `GET /api/stats/summary` — агрегированная статистика по базе PostgreSQL (количество профилей, игр, скинов, средние показатели и рекорды).
* Добавлены 3 юнит-теста в `apps/api/tests/statsRoute.test.ts` (итого 15 автотестов Vitest).
* Обновлена документация (`README.md` с инструкцией по сборке Docker и чек-листом деплоя, `docs/CHANGELOG.md`).
* Удалены устаревшие исходники v1 из корня (`index.html`, `style.css`, `core.js`, `worker.js`, `views/` — сохранены в бэкап-коммите `6d30a37`).
* Проверка: `pnpm build`, `pnpm typecheck` (0 ошибок), `pnpm test` (`15/15 passed`).

---

## Редизайн фронтенда v2.1 — Единая дизайн-система Dark & Light (5 этапов)
* **Этап 1 (`feat/web-stage1-design-system`)**: Создана единая система семантических токенов [tokens.css](file:///c:/Users/Stefan/Desktop/Projects/site/apps/web/src/styles/tokens.css) с темами **Dark** (по умолчанию) и **Light** (синтез Snow Dashboard, Wanted Design System, Planet Earth и Data Table). Удалён устаревший CRT-стиль (`crt.css`), `appStore` переведён на `theme: "dark" | "light"` с сохранением в `localStorage`. Подключены шрифты `Inter`, `Space Grotesk`, `JetBrains Mono` и микроинтеракции (`emil-design-eng`).
* **Этап 2 (`feat/web-stage2-shell-planet`)**: Пересобран каркас приложения (`apps/web/index.html`, `main.css`, `main.ts`) — фиксированный левый сайдбар с 8 разделами, линейными SVG-иконками, мобильным drawer и sticky topbar с хлебными крошками. Добавлен новый стартовый экран с интерактивной орбитальной 3D-планетой (`apps/web/src/ui/welcomePlanet.ts`), адаптированной под Dark и Light.
* **Этап 3 (`feat/web-stage3-tables-infographic`)**: Создана переиспользуемая система таблиц `apps/web/src/styles/data-table.css` (поиск, счётчик строк, сортировка с подсветкой активной колонки, `tabular-nums`). Переработан раздел «Инфографика»: пастельные KPI-плитки, орбитальная 3D-планета жанров с адаптацией всех Canvas-графиков под Dark/Light и сортируемая таблица «Библиотека игр».
* **Этап 4 (`feat/web-stage4-all-views`)**: Все оставшиеся 7 аналитических модулей (`periodic`, `tierlist`, `inventory`, `global`, `calendar`, `quiz`, `recommend`) переведены на единую дизайн-систему Dark & Light с полным сохранением функциональности.
* **Этап 5 (`feat/web-stage5-audit-polish`)**: Проведён визуальный и адаптивный аудит во встроенном браузере (Desktop `1440×900` и Mobile `390×844`, Dark и Light, 0 ошибок в консоли). Исправлено горизонтальное переполнение календаря на мобильных, эллипсис длинных жанров, выравнивание KPI-заголовков, fallback обложек в тир-листе и длина плейсхолдеров.
* Проверка: `pnpm build`, `pnpm typecheck` (0 ошибок), `pnpm test` (`15/15 passed`).

---

## v2.2 — Страница «Сравнение профилей» (`feat/web-profile-compare`)
* **Движок сравнения (`packages/shared/src/compare.ts`)**: добавлена чистая функция `compareProfiles()` и строгие типы (`ComparableProfile`, `ProfileComparisonResult`, `CompatibilityBreakdown`, `ComparedGameRow`, `GenreCompareRow`) — расчёт индекса совместимости (пересечение библиотек, косинусное сходство по часам и по жанрам), сводных KPI, разбиения на общие/уникальные игры и топ-фаворитов.
* **Юнит-тесты (`apps/api/tests/compare.test.ts`)**: добавлены 3 теста Vitest (идентичные профили, пересечения/KPI, пустые/непересекающиеся библиотеки; итого `18/18` тестов).
* **Автономный раздел «Сравнение профилей» (`apps/web/src/views/compare/`)**:
  * независимый ввод обоих профилей (Игрок A и Игрок B) с кнопкой обмена местами, быстрой подстановкой текущего профиля и шарингом по URL (`?tab=compare&a=...&b=...`);
  * работает напрямую без обязательной загрузки главного профиля в шапке;
  * SVG-индикатор индекса совместимости (0–100%), пастельные KPI-сводки, дуэль по 7 показателям, «Общие фавориты», сравнение жанров с фоновым обогащением через пакетный API + IndexedDB и сортируемая таблица сравнения с фильтрами (`Общие`, `Все игры`, `Только A`, `Только B`) и живым поиском без перерисовки поля ввода.
* Проверка: `pnpm build`, `pnpm typecheck` (0 ошибок), `pnpm test` (`18/18 passed`), визуальный аудит в браузере (Desktop `1440×900` и Mobile `390×844`, Dark и Light, 0 ошибок в консоли, 0px горизонтального переполнения).
