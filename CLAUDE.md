# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

"Cổng Thông Tin Sáng Kiến Công Đoàn Petrovietnam": an innovation-initiative portal for union members. Users submit initiatives ("sáng kiến"), export them as DOCX on an official template, browse and "like" others' work, and chat with an AI advisor. Admins review and approve. Product and UX spec (Vietnamese): [docs/cong-thong-tin-sang-kien-design-brief.md](docs/cong-thong-tin-sang-kien-design-brief.md). It defines the roles (guest / employee / admin) and which features are Phase 2.

Monorepo: `backend/` (FastAPI + async SQLAlchemy + PostgreSQL + MinIO) and `frontend/` (Next.js 16 / React 19 / Tailwind 4).

## Commands

Full stack (Postgres on host port **5433**, MinIO on 9000/9001, backend on 8000, frontend on 3000):
```bash
docker compose up --build
```

Backend (run from `backend/`, Python 3.11, copy `.env.example` to `.env`):
```bash
pip install -r requirements.txt
alembic upgrade head                       # schema is Alembic-managed only; nothing is auto-created at startup
uvicorn app.main:app --reload --port 8000
alembic revision --autogenerate -m "msg"   # after changing app/models/*
ruff check app && ruff format app          # ruff config lives in pyproject.toml (strict: ANN, S, DTZ, T20, ...)
```
Startup calls `minio_service.ensure_bucket_exists`, so MinIO must be reachable before the API boots. Local Postgres from compose is at `localhost:5433`.

Frontend (run from `frontend/`, Node >= 22.13):
```bash
npm install
npm run dev      # vinext (Vite-based Next.js) dev server
npm run lint
npx next build   # what the Dockerfile uses for production (output: "standalone")
```
`NEXT_PUBLIC_API_URL` (default `http://localhost:8000`) is baked in at build time.

There is no test suite in either package yet.

## Architecture

**Backend request flow:** `app/main.py` mounts four routers under `/api/v1` (`auth`, `initiatives`, `chatbot`, `admin`) and exposes `/health`. Routes take dependencies `DbDep` (`app/core/database.py`, which commits on success and rolls back on exception, so routes don't commit themselves) and `CurrentUserDep` (`app/core/security.py`).

**Auth:** Azure AD OAuth2 handled entirely by the backend. `/auth/login` redirects to Microsoft, `/auth/callback` exchanges the code and sets a signed `session` cookie (itsdangerous, 8h). `is_admin` comes from the `admin` value in the Azure AD token's `roles` claim; `admin.py` checks it per route. The frontend never touches tokens: `useAuth` calls `/auth/me`, and every fetch in `lib/api/client.ts` sends `credentials: "include"`. That is why CORS origins must be listed explicitly in `BACKEND_CORS_ORIGINS`.

**Vietnamese domain naming + camelCase boundary:** Models use Vietnamese snake_case fields (`ten`, `linh_vuc`, `tac_gia`, `trang_thai`, ...). Enum values are Vietnamese display strings (`LinhVuc`, `TrangThai` in `app/models/initiative.py`) that must match the `Field` / `Status` types in `frontend/lib/types.ts`. Pydantic schemas use `alias_generator=to_camel`, and responses are serialized `by_alias`. `POST /initiatives/` takes **multipart form data** with explicit camelCase `Form(alias=...)` params (to allow an optional file upload), not a JSON body. When adding a field, update the model, an Alembic migration, the schemas, the form params in `initiatives.py`, `docx_service.py` if it's printed, and `frontend/lib/types.ts` + `hooks/useInitiativeForm.ts`.

**DOCX generation** (`app/services/docx_service.py`): renders `app/templates/mau_sang_kien.docx` with docxtpl for scalar variables. The author table is populated separately with python-docx by cloning the template row, deliberately avoiding docxtpl `{%tr%}` tags. Used by `/{id}/export-docx` (saved initiative) and `/preview-docx` (unsaved form data). The root-level `.docx` files are the source forms the template was derived from.

**File storage:** uploads go to MinIO through `app/services/minio_service.py` (aioboto3); `app/models/file.py` stores metadata. Writes are recorded in `audit_log`.

**Chatbot:** `/chatbot/stream` streams from `app/services/ai_service.py`, which is currently a **keyword-based simulation** (no LLM call). The module docstring marks the swap-in point.

**Two data sources (`NEXT_PUBLIC_DATA_SOURCE`, see `frontend/.env.example`):** `api` (default) talks to FastAPI. `supabase` is a temporary serverless demo mode (Vercel + Supabase, no backend; guide in [docs/deploy-supabase-demo.md](docs/deploy-supabase-demo.md)). The switch is `lib/dataSource.ts` and is applied in `lib/api/initiatives.ts`, `hooks/useAuth.ts`, `hooks/useInitiativeForm.ts` (DOCX export) and `app/page.tsx` (login). Keep both paths working: `backend/` is the long-term target.
- In Supabase mode, accounts are rows in `public.app_users` (bcrypt via pgcrypto), **not** Supabase Auth. `app_login()` returns a session token (`app_sessions`, 8h) that the frontend keeps in localStorage (`lib/supabase/auth.ts`) and passes as `p_token` to every RPC. Clients have no table privileges except `select` on `initiatives`: all writes and admin actions are `security definer` functions that call `app_require_user(token, admin)`. Errors raised with SQLSTATE 28000/42501/22023 carry Vietnamese messages that the UI shows as-is (`lib/supabase/errors.ts`). Admin account management UI: `components/UserManagement.tsx`.
- Supabase's default privileges grant EXECUTE to `anon` on new functions, so every new function must be revoked from `public, anon, authenticated` explicitly and then granted only if it's an API entry point.
- Migrations in `supabase/migrations/` are applied by hand in the SQL editor and may already have run on the demo project: never edit an applied file, add a new one. Each new one should also upgrade an existing database (`if exists` drops).
- In `api` mode the header's login buttons are still a prototype role switcher; real auth there is Azure AD via `useAuth().login`.
- DOCX in Supabase mode is rendered in the browser by `lib/docx/renderInitiativeDocx.ts` (docxtemplater) from `public/templates/mau_sang_kien.docx`, a copy of the backend template. If the template changes, update both copies. The module has no `@/` imports so it can run under plain Node for testing.
- The Supabase schema mirrors the SQLAlchemy model by hand. When adding a field, also add a new migration (column + `submit_initiative()`), then update `INSERTABLE_FIELDS` and the row mapping in `lib/supabase/initiatives.ts`.

**Frontend:** effectively a single-page client app. Nearly all UI (views, role gating, chatbot panel, admin screens, icons) lives in one ~3k-line `app/page.tsx` that switches on a `View` state, not on routes. Data and logic live in `hooks/` (`useAuth`, `useInitiatives`, `useInitiativeForm`) over `lib/api/`.

**Frontend scaffolding not in use:** the frontend was created from a "vinext / Sites" starter. `vite.config.ts`, `worker/index.ts`, `build/sites-vite-plugin.ts`, `.openai/hosting.json`, `app/chatgpt-auth.ts`, `db/`, `drizzle*`, `examples/d1/` and the content of `frontend/README.md` come from that template. `examples/` and `worker/` are excluded in `tsconfig.json`, because they need Cloudflare types and otherwise break `next build`. The real app uses neither D1/Drizzle nor ChatGPT sign-in; persistence and auth go through the FastAPI backend. Production is the Next.js standalone build in `frontend/Dockerfile`.
