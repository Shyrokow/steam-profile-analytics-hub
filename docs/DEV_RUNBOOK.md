# Dev Runbook — Steam Profile Analytics Hub (v2)

Краткая шпаргалка для быстрого старта локального окружения (после перезапуска ПК, нового чата или `/compact`).

## 1. Обновление PATH в новой PowerShell-сессии (Windows)
Если `node`, `pnpm`, `git` или `docker` не находятся в новой сессии:
```powershell
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
```

## 2. Поднять PostgreSQL 16 и Redis 7 (Docker)
```powershell
docker compose up -d
docker compose ps
```
Оба контейнера (`steam-hub-postgres` на `5432` и `steam-hub-redis` на `6379`) должны быть `healthy`.

## 3. Запустить бэкенд (Fastify API — порт 3000)
Запускать в отдельном фоновом процессе (вне sandbox, чтобы был доступен браузеру):
```powershell
pnpm dev:api
```
Проверка: `http://127.0.0.1:3000/api/health` (`db: connected`, `redis: connected`).

## 4. Запустить фронтенд (Vite — порт 5173)
Запускать в отдельном фоновом процессе (вне sandbox, явный `--host 127.0.0.1`):
```powershell
pnpm --filter @steam-hub/web exec vite --host 127.0.0.1 --port 5173
```
Открывать в браузере: `http://127.0.0.1:5173/`

## 5. Проверка сборки, типов и тестов (без живых запросов в Steam API)
```powershell
pnpm build
pnpm typecheck
pnpm test
```

## 6. Важные правила проекта
* **Секреты:** `STEAM_API_KEY` хранится только в локальном `apps/api/.env` (в `.gitignore`). Никогда не коммитить `.env` и не писать ключ в `.env.example`.
* **Защита Steam API:** во время автотестов и проверок не делать живых запросов к Steam (`steamQuota.usedMin === 0`).
* **Документация:** после значимых изменений обновлять `README.md` и `docs/CHANGELOG.md`.
* **Ветки и коммиты:** новые фичи не пушить напрямую в `main`, разделять коммиты по `web` / `api` / `shared` — подробнее в `docs/GIT_WORKFLOW.md`.
* **Git на Windows:** `git add/commit/push` и `pnpm install/add` выполнять вне sandbox (`BypassSandbox: true`).
