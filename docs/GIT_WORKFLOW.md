# Git Workflow & Правила коммитов — Steam Profile Analytics Hub

Правила ветвления и оформления коммитов для дальнейшей разработки проекта.  
Главный принцип: **`main` — всегда стабильная рабочая ветка**, новые задачи делаются в отдельных ветках, а изменения по фронтенду, бэкенду и инфраструктуре разделяются логически.

---

## 1. Структура веток

Не пушим новые фичи напрямую в `main`. Под каждую задачу создаём короткую ветку от актуального `main`:

| Префикс ветки | Когда использовать | Примеры |
| --- | --- | --- |
| `feat/web-...` | Новая фича на фронтенде (`apps/web`) | `feat/web-leaderboard-tab`, `feat/web-compare-profiles` |
| `fix/web-...` | Исправление бага на фронтенде | `fix/web-inventory-filter`, `fix/web-crt-scroll` |
| `feat/api-...` | Новый маршрут, сервис или таблица БД (`apps/api`) | `feat/api-profile-compare`, `feat/api-price-alerts` |
| `fix/api-...` | Исправление бага на бэкенде | `fix/api-steamspy-timeout` |
| `feat/shared-...` | Изменение общих типов/констант (`packages/shared`) | `feat/shared-leaderboard-types` |
| `docs/...` | Только документация (`README.md`, `docs/*`) | `docs/api-examples` |
| `chore/...` | Конфиги, зависимости, Docker, CI (`.github/*`) | `chore/update-deps`, `chore/docker-cache` |

> Если задача затрагивает сразу и бэкенд, и фронтенд — работаем в одной фиче-ветке (например, `feat/leaderboard`), но **делим коммиты** отдельно на `shared`, `api` и `web`.

---

## 2. Формат коммитов (Conventional Commits)

```text
<type>(<scope>): <краткое описание на английском или русском>
```

### Типы (`type`)
* `feat` — новая функциональность
* `fix` — исправление бага
* `refactor` — переработка кода без изменения поведения
* `style` — правки CSS/вёрстки/форматирования без изменения логики
* `test` — добавление или обновление тестов (`Vitest`)
* `docs` — изменения в `README.md`, `docs/CHANGELOG.md` и др.
* `chore` — зависимости, конфиги, Docker, GitHub Actions (`ci`)

### Области (`scope`)
* `web` — фронтенд (`apps/web`)
* `api` — бэкенд (`apps/api`)
* `shared` — общий пакет (`packages/shared`)
* `db` — схема Prisma и миграции (`apps/api/prisma`)
* `ci` — GitHub Actions и Docker
* *(без scope)* — корневые файлы (`package.json`, `README.md`, `docs/*`)

### Примеры хороших коммитов
* `feat(shared): add LeaderboardEntry type`
* `feat(api): add profile comparison endpoint`
* `feat(web): add leaderboard table to global view`
* `fix(web): handle empty inventory gracefully`
* `test(api): add unit tests for leaderboard sorting`
* `docs: update CHANGELOG and README for v2.1`

---

## 3. Порядок работы над задачей

```powershell
# 1. Обновить main и создать ветку под задачу
git checkout main
git pull origin main
git checkout -b feat/web-my-feature

# 2. Внести изменения и проверить локально
pnpm build
pnpm typecheck
pnpm test

# 3. Закоммитить логическими частями (отдельно api / web / docs)
git add apps/api
git commit -m "feat(api): ..."

git add apps/web
git commit -m "feat(web): ..."

git add README.md docs/CHANGELOG.md
git commit -m "docs: update changelog for my-feature"

# 4. Отправить ветку в GitHub и открыть Pull Request в main
git push -u origin feat/web-my-feature
gh pr create --fill
```

После того как **GitHub Actions CI** (`typecheck`, `test`, `build`) загорится зелёным, ветка сливается в `main` (через Pull Request на GitHub или `gh pr merge --squash --delete-branch`).

---

## 4. Чек-лист перед каждым `git push`
- [ ] В `git status` нет `.env` или секретных ключей.
- [ ] Пройдены `pnpm build`, `pnpm typecheck` и `pnpm test`.
- [ ] Изменения в `api` и `web` разложены по отдельным осмысленным коммитам.
- [ ] Обновлены `README.md` (если менялась архитектура/маршруты) и `docs/CHANGELOG.md`.
