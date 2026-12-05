# Steam Profile Analytics Hub (v2) — Project Instructions

## 1. Architecture & Tech Stack
- **Monorepo**: `pnpm` workspaces (`packages/shared`, `apps/api`, `apps/web`)
- **Shared (`@steam-hub/shared`)**: TypeScript domain types and contracts (`strict: true`). Must be built (`pnpm --filter @steam-hub/shared build`) before typechecking `apps/api` and `apps/web` on a clean checkout.
- **Backend (`apps/api`)**: Node.js 22 + Fastify 5 + TypeScript (`strict: true`) + Zod + Prisma + PostgreSQL 16 + Redis 7 + Vitest.
- **Frontend (`apps/web`)**: Vite 6 + Vanilla TypeScript (`strict: true`, no React/Vue) + unified Dark/Light CSS (`src/styles/tokens.css`, `src/styles/main.css`, `src/styles/data-table.css`) + IndexedDB (`idb-keyval`).

## 2. Local Development & Ports
Full runbook: `docs/DEV_RUNBOOK.md`.
- **Infrastructure**: `docker compose up -d` (PostgreSQL `:5432`, Redis `:6379`).
- **Backend API**: `pnpm dev:api` -> `http://127.0.0.1:3000` (health check: `GET /api/health`).
- **Frontend Web**: `pnpm --filter @steam-hub/web exec vite --host 127.0.0.1 --port 5173` -> `http://127.0.0.1:5173`.
- **Verification**:
  - `pnpm build`
  - `pnpm typecheck`
  - `pnpm test`

## 3. Hard Constraints (Do Not Break)
- **Strict TypeScript**: `strict: true` everywhere, no `any`.
- **Preserve Core Frontend Data Layer**: When redesigning or refactoring UI, do NOT break:
  - `apps/web/src/api/hubClient.ts` (API client contracts)
  - `apps/web/src/store/appStore.ts` (centralized profile/library state)
  - `apps/web/src/storage/idbCache.ts` (IndexedDB persistence)
  - All 9 analytical views under `apps/web/src/views/`: `infographic`, `compare` (standalone 2-profile comparison), `periodic`, `tierlist`, `quiz`, `calendar`, `global`, `inventory`, `recommend`.
- **API & Secrets**: Never commit `.env` or secrets. Never make live Steam API calls in automated tests (`steamQuota` must stay untouched; use mocks/fixtures in Vitest).
- **No Heavy Binaries in Git**: Never commit `.pdf` files or third-party skill bundles (`.agents/skills/` is gitignored).

## 4. Frontend Redesign Workflow
- **Local Design Skills** (installed locally in `.agents/skills/`):
  - `taste-skill` (`Leonxlnx/taste-skill`) — composition, typography, anti-slop visual standards
  - `emil-design-eng` (`emilkowalski/skills`) — micro-interactions, easing, animation craft
  - `impeccable` (`pbakaus/impeccable`) — UI critique, polish, layout, and accessibility audit
- **Visual Verification**: After UI changes, inspect the running app at `http://127.0.0.1:5173` in the browser across desktop and mobile viewports and fix layout/contrast/overflow issues before finishing.

## 5. Git Workflow & Documentation
- Strictly follow `docs/GIT_WORKFLOW.md`:
  - Never push features directly to `main`. Create a topic branch (`feat/web-...`, `feat/api-...`, `fix/web-...`, `chore/...`).
  - Split commits logically by scope (`feat(web):`, `feat(api):`, `feat(shared):`, `test(api):`, `docs:`, `chore:`).
  - Open a Pull Request and wait for CI (`.github/workflows/ci.yml`) to pass before merging.
- Update `README.md` (if architecture/routes change) and `docs/CHANGELOG.md` after meaningful changes.
