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
│   └── shared/               # @steam-hub/shared — единые типы, 5 регионов, 24 жанра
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
│           ├── styles/       # main.css и crt.css
│           ├── ui/           # modal.ts
│           └── views/        # Интерфейс ViewModule и 8 аналитических модулей
└── docs/
    └── CHANGELOG.md          # Поэтапный журнал разработки
```

*(Исходные файлы v1 — `index.html`, `style.css`, `core.js`, `worker.js`, `views/*.js` — сохранены в корне до завершения Этапа 5 и забэкаплены в GitHub.)*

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

---

## 6. Статус этапов рефакторинга

- [x] **Бэкап v1:** приватный репозиторий GitHub (`Shyrokow/steam-profile-analytics-hub`)
- [x] **Этап 1:** Каркас монорепозитория (`pnpm workspaces`, Docker Compose, `@steam-hub/shared`, Fastify API, Vite Web)
- [x] **Этап 2:** Схема PostgreSQL (6 таблиц), миграция Prisma, репозитории `appRepo` и `profileRepo`, лимиты Steam API
- [x] **Этап 3:** Модульный бэкенд (Redis, Circuit Breaker, квота Steam, `httpClient`, парсеры, клиенты, сервисы, 14 маршрутов)
- [x] **Этап 4:** Фоновый Cron обновления цен скинов и курсов валют + автотесты Vitest (12 тестов)
- [x] **Этап 5А:** Миграция ядра фронтенда (`core.js` → `appStore.ts`, `idbCache.ts`, `hubClient.ts`, `main.css` + `crt.css`) на Vite + TypeScript + IndexedDB
- [ ] **Этап 5Б:** Перенос 8 аналитических модулей (`views/*`) в `apps/web/src/views/` (готово: **4/8** — `infographic`, `periodic`, `tierlist`, `quiz`; осталось: `calendar`, `global`, `inventory`, `recommend`)
- [ ] **Этап 6:** Production Dockerfile, GitHub Actions CI/CD, деплой и новые фичи (лидерборд, сравнение профилей)
