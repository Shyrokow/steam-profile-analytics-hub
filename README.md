# Steam Profile Analytics Hub (v2)

Платформа аналитики открытых профилей Steam на классическом серверном стеке: **Node.js + Fastify + TypeScript + PostgreSQL 16 + Prisma + Redis 7 + Vite**.

---

## 1. Архитектура монорепозитория

Проект организован на базе `pnpm workspaces`:

```text
site/
├── docker-compose.yml        # Локальные PostgreSQL 16 (5432) и Redis 7 (6379)
├── package.json              # Корневые скрипты (dev, build, typecheck, test, db:up)
├── pnpm-workspace.yaml       # Workspaces и разрешённые build-скрипты
├── tsconfig.base.json        # Строгий TypeScript (strict: true, ES2022)
├── .env.example              # Шаблон переменных окружения
├── packages/
│   └── shared/               # @steam-hub/shared — единые типы, 5 регионов, 24 жанра, движок сравнения профилей
├── apps/
│   ├── api/                  # @steam-hub/api — Fastify 5 + Prisma + Redis + Zod
│   │   ├── prisma/           # Схема БД (6 таблиц) и миграции
│   │   └── src/
│   │       ├── config/       # Валидация .env через Zod
│   │       ├── db/           # PrismaClient и репозитории (appRepo, profileRepo)
│   │       ├── lib/          # redisCache, circuitBreaker, httpClient, currency
│   │       ├── parsers/      # HTML-парсеры и очистка отзывов
│   │       ├── clients/      # Клиенты Steam Web API, Store, SteamSpy, Market
│   │       ├── services/     # Бизнес-логика и кэширование
│   │       ├── routes/       # HTTP-маршруты с валидацией Zod
│   │       ├── jobs/         # Фоновый Cron (marketPricesCron.ts)
│   │       └── server.ts     # Точка входа Fastify
│   │   └── tests/            # Автотесты Vitest + локальные HTML-фикстуры
│   └── web/                  # @steam-hub/web — Vite 6 + Vanilla TypeScript + IndexedDB
│       └── src/
│           ├── api/          # hubClient.ts (POST /api/apps/batch + все маршруты)
│           ├── storage/      # idbCache.ts (idb-keyval с TTL и автоочисткой)
│           ├── store/        # appStore.ts (типизированный стор вместо window.SteamHub)
│           ├── styles/       # tokens.css (Dark/Light), main.css, data-table.css
│           ├── ui/           # modal.ts, welcomePlanet.ts (интерактивная 3D-планета)
│           └── views/        # Интерфейс ViewModule и 9 аналитических модулей (вкл. compare)
└── docs/
    ├── CHANGELOG.md          # Поэтапный журнал разработки
    ├── DEV_RUNBOOK.md        # Шпаргалка быстрого запуска серверов и правил проекта
    └── GIT_WORKFLOW.md       # Правила веток, коммитов (web/api/shared) и Pull Request
```

*(Исходные файлы v1 — `index.html`, `style.css`, `core.js`, `worker.js`, `views/*.js` — удалены из рабочей ветки после завершения миграции и сохранены в истории GitHub в коммите `6d30a37`.)*

---

## 2. Быстрый старт (локально)

### Требования
* **Node.js** 22+ (установлена `26.14.0`)
* **pnpm** 10+ (установлена `12.26.0`)
* **Docker Desktop** (PostgreSQL 16 + Redis 7)

### Команды
```powershell
# 1. Поднять PostgreSQL 16 и Redis 7
pnpm db:up

# 2. Установить зависимости
pnpm install

# 3. Применить миграции БД и сгенерировать Prisma Client
pnpm --filter @steam-hub/api exec prisma migrate dev
pnpm --filter @steam-hub/api exec prisma generate

# 4. Запустить бэкенд (порт 3000) и фронтенд (порт 5173)
pnpm dev:api
pnpm dev:web
```

### Адреса в браузере
* **Фронтенд (Vite):** http://127.0.0.1:5173
* **Проверка API, БД, Redis и квоты Steam:** http://127.0.0.1:3000/api/health

---

## 3. Переменные окружения и защита Steam API

Скопируй `.env.example` в `apps/api/.env` (файл `.env` добавлен в `.gitignore` и никогда не попадает в GitHub).

| Переменная | По умолчанию | Назначение |
| --- | --- | --- |
| `STEAM_API_KEY` | *(пусто)* | Ключ Steam Web API (https://steamcommunity.com/dev/apikey) |
| `STEAM_MAX_REQ_PER_MIN` | `20` | Жёсткий лимит исходящих запросов к Steam в минуту (в Redis) |
| `STEAM_MAX_REQ_PER_DAY` | `5000` | Жёсткий дневной лимит запросов к Steam (запас 20× от лимита Valve) |
| `STEAM_CONCURRENCY` | `2` | Максимум параллельных запросов к Steam (`p-limit`) |
| `STEAM_CIRCUIT_BREAKER_SEC` | `90` | Пауза на домен в Redis при получении `HTTP 429` |
| `DATABASE_URL` | `postgresql://...` | Строка подключения к PostgreSQL 16 |
| `REDIS_URL` | `redis://localhost:6379` | Строка подключения к Redis 7 |
| `PORT` | `3000` | Порт API-сервера |

---

## 4. База данных PostgreSQL (Prisma)

Описана в `apps/api/prisma/schema.prisma`:

| Таблица | Назначение |
| --- | --- |
| `apps` | Центральный справочник игр (метаданные, теги, жанр, рейтинги, медиана часов; TTL 7 дней) |
| `app_prices` | Региональные цены по `ua/us/de/pl/kz` (TTL 24 часа) |
| `price_history` | Накопительная история скидок для вычисления `historical_low` |
| `app_relations` | Кэш связок `More Like This` от Valve (TTL 7 дней) |
| `market_prices` | Оптовые цены скинов CS2, Dota 2, TF2, Rust в USD |
| `profile_snapshots` | Снапшоты проверенных профилей (основа для лидерборда и сравнения друзей) |

---

## 5. API-маршруты (`apps/api`)

| Метод и путь | Назначение | Кэш |
| --- | --- | --- |
| `GET /api/health` | Статус API, PostgreSQL, Redis и текущей квоты Steam | — |
| `GET /api/profile?input=...` | Профиль и библиотека игр Steam (+ сохранение снапшота в БД) | Redis 10 мин |
| `GET /api/appmeta?appid=...&cc=ua` | Метаданные + цена одной игры (совместимость с v1) | PostgreSQL 7 дн / 24 ч |
| `GET /api/batchprices?appids=...&cc=ua` | Пакетные цены до 60 игр | PostgreSQL 24 ч |
| `POST /api/apps/batch` | **Новый пакетный эндпоинт** `{ appids, cc }`: читает БД, догружает только отсутствующие с `p-limit` | PostgreSQL 7 дн / 24 ч |
| `GET /api/reviews?appid=...` | Очищенные отзывы Steam для модуля квиза | Redis 3 дн |
| `GET /api/achievements?steamid=...&appid=...` | Достижения игрока по игре | Redis 24 ч |
| `GET /api/badges?steamid=...` | Уровень, XP и значки профиля | Redis 1 ч |
| `GET /api/wishlist?steamid=...` | Список желаемого (`appids`) | Redis 15 мин |
| `GET /api/inventory?steamid=...&appid=...` | Пагинация инвентарей CS2/Dota2/TF2/Rust/Steam | Redis 30 мин |
| `GET /api/prices?appid=...&currency=UAH` | Оптовые цены скинов с конвертацией валюты | PostgreSQL + Redis 12 ч |
| `GET /api/itemprice?appid=...&name=...` | Точечная цена предмета на Торговой площадке | Redis 24 ч |
| `GET /api/morelike?appid=...` | Похожие игры `More Like This` | PostgreSQL 7 дн |
| `GET /api/taggames?tag=...` | Пул игр по тегу SteamSpy (Топ-120 + 45 жемчужин) | Redis 3 дн |
| `GET /api/devgames?dev=...` | Каталог базовых игр студии | Redis 7 дн |
| `GET /api/stats/leaderboard?sort=hours&limit=20` | Живой лидерборд проверенных профилей (`hours`/`games`/`value`/`perfect`) | PostgreSQL |
| `GET /api/stats/summary` | Сводка базы: всего профилей, игр, скинов, средние и рекорды | PostgreSQL |

---

## 6. Статус этапов рефакторинга

- [x] **Бэкап v1:** приватный репозиторий GitHub (`Shyrokow/steam-profile-analytics-hub`)
- [x] **Этап 1:** Каркас монорепозитория (`pnpm workspaces`, Docker Compose, `@steam-hub/shared`, Fastify API, Vite Web)
- [x] **Этап 2:** Схема PostgreSQL (6 таблиц), миграция Prisma, репозитории `appRepo` и `profileRepo`, лимиты Steam API
- [x] **Этап 3:** Модульный бэкенд (Redis, Circuit Breaker, квота Steam, `httpClient`, парсеры, клиенты, сервисы, 14 маршрутов)
- [x] **Этап 4:** Фоновый Cron обновления цен скинов и курсов валют + автотесты Vitest (12 тестов)
- [x] **Этап 5А:** Миграция ядра фронтенда (`core.js` → `appStore.ts`, `idbCache.ts`, `hubClient.ts`, `main.css` + `crt.css`) на Vite + TypeScript + IndexedDB
- [x] **Этап 5Б:** Перенос всех 8 аналитических модулей (`views/*`) в `apps/web/src/views/` (`infographic`, `periodic`, `tierlist`, `quiz`, `calendar`, `global`, `inventory`, `recommend`)
- [x] **Этап 6:** Production `Dockerfile`, GitHub Actions CI/CD, API лидерборда/статистики БД и чек-лист деплоя
- [x] **Редизайн фронтенда v2.1:** Единая дизайн-система **Dark** (по умолчанию) / **Light** (`tokens.css`, `data-table.css`), каркас Snow + Wanted (фиксированный сайдбар, sticky topbar, мобильный drawer, 3D-планета на стартовом экране) и полная унификация всех 8 аналитических вьюшек (устаревший CRT-режим удалён)
- [x] **Фича v2.2 — Сравнение профилей (`compare`):** Автономная страница сравнения двух профилей Steam (`?tab=compare&a=...&b=...`), работающая независимо от главного профиля в шапке. Включает движок `compareProfiles()` в `@steam-hub/shared` (3 юнит-теста Vitest, итого `18/18`), индекс совместимости `0–100%`, дуэль по 7 показателям, «Общие фавориты», сравнение жанров и сортируемую таблицу всех игр с фильтрами и мгновенным поиском.

> **Примечание по фронтенду (v2.1–v2.2):** все разделы (`infographic`, `compare`, `periodic`, `tierlist`, `quiz`, `calendar`, `global`, `inventory`, `recommend`) построены на единых CSS-токенах `apps/web/src/styles/tokens.css` и переиспользуемых таблицах `apps/web/src/styles/data-table.css` с полной поддержкой Dark/Light тем и адаптивностью под Desktop/Mobile. Раздел **«Сравнение профилей»** (`apps/web/src/views/compare/`) открывается напрямую без предварительной загрузки главного профиля.

---

## 7. Production, Docker и CI/CD

### Сборка Production-образа API (`apps/api/Dockerfile`)
Образ собирается из корня монорепозитория (multi-stage `node:22-alpine`, non-root `node`, встроенный `HEALTHCHECK` на `/api/health`):

```powershell
docker build -f apps/api/Dockerfile -t steam-hub-api:latest .
```

### GitHub Actions CI (`.github/workflows/ci.yml`)
На каждый `push` в `main` и `pull_request` автоматически выполняются:
1. `pnpm install --frozen-lockfile`
2. `pnpm --filter @steam-hub/api exec prisma generate`
3. `pnpm typecheck`
4. `pnpm test`
5. `pnpm build`

### Чек-лист деплоя
* **Бэкенд (`apps/api` — VPS / Railway / Render / Fly.io):**
  1. Поднять PostgreSQL 16 и Redis 7.
  2. Задать переменные окружения из `.env.example` (`STEAM_API_KEY`, `DATABASE_URL`, `REDIS_URL`, `CORS_ORIGIN=https://<твой-домен>`, `NODE_ENV=production`).
  3. Применить миграции: `pnpm --filter @steam-hub/api exec prisma migrate deploy`.
  4. Запустить контейнер из `apps/api/Dockerfile` (порт `3000`).
* **Фронтенд (`apps/web` — Cloudflare Pages / Vercel / Netlify):**
  1. Команда сборки: `pnpm --filter @steam-hub/shared build && pnpm --filter @steam-hub/web build`
  2. Директория вывода: `apps/web/dist`
  3. Переменная окружения: `VITE_API_BASE=https://api.<твой-домен>`
