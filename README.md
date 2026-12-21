# LifeMetricsAI

Daily gym split, warm-up, exercise/set tracking, protein & macro nutrition logging, and a gamified discipline points ledger built with Next.js + TypeScript and a `uv` Python FastAPI backend.

## Structure

- `client/` — Next.js 16 (Turbopack, React Compiler, Cache Components), TypeScript, Tailwind CSS v4, Biome
- `server/` — `uv` Python 3.13, FastAPI, Pydantic v2 (`pydantic-core` Rust JSON), SQLite WAL, Granian + Uvicorn

## Run Backend (`server/`)

From `c:\LifeMetricsAI\server`:

```bash
# Uvicorn (auto-reload dev server)
uv run uvicorn server.app:app --reload

# Uvicorn (production)
uv run uvicorn server.app:app --host 127.0.0.1 --port 8000

# Granian (Rust ASGI + winloop/rloop)
uv run server-dev
```

Or from the repo root `c:\LifeMetricsAI`:

```bash
uv --directory server run uvicorn server.app:app --reload
```

## Run Frontend (`client/`)

From `c:\LifeMetricsAI\client`:

```bash
npm run dev
```

Or from the repo root `c:\LifeMetricsAI`:

```bash
npm --prefix client run dev
```

Open `http://localhost:3000` (API calls to `/api/*` rewrite automatically to `http://127.0.0.1:8000`).

## Scoring Overview

- **100-Point Daily Protocol**: Gym session (`+25`), Warm-up done (`+15`), All planned exercises & sets (`+30`), Protein & hydration targets (`+30`).
- **Auto Penalties**: Skipped exercise or missed warm-up before lifting (`-5` each), Missed gym day (`-50`).
- **Discipline Habits & Penalties**: Positive habits (`+5` to `+25`), Junk food (`-20`), Self-control relapse (`-1000`), plus editable custom rules.

## Verification

```bash
uv --directory server run ruff check .
uv --directory server run pytest -v
npm --prefix client run lint
npm --prefix client run typecheck
npm --prefix client run build
```
