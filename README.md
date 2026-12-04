# Daily Notes (Biruh-Enat)

Privacy-first safety companion for Ethiopian women — hackathon build (Track 3, 2026).  
**Public name:** Daily Notes · **Internal:** Biruh-Enat  
**Stack:** React + Vite + TypeScript · Node.js + Express · Supabase · Gemini / OpenAI adapter

> Demo uses **synthetic data and fictional accounts only**.

## Start here (humans + AI)

| Doc | Why |
|-----|-----|
| [`AGENTS.md`](./AGENTS.md) | Rules every Cursor/Claude/AI session must follow |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | System design, folders, boundaries |
| [`docs/OWNERSHIP.md`](./docs/OWNERSHIP.md) | Who owns which feature |
| [`docs/API_CONTRACTS.md`](./docs/API_CONTRACTS.md) | Endpoint contracts |
| [`docs/DATABASE.md`](./docs/DATABASE.md) | Schema + RLS |
| [`docs/PRIVACY.md`](./docs/PRIVACY.md) | Privacy checklist |
| [`docs/CONVENTIONS.md`](./docs/CONVENTIONS.md) | Naming & code style |
| [`docs/features/`](./docs/features/) | Per-feature build briefs (F1–F4) |

Cursor rules live in [`.cursor/rules/`](./.cursor/rules/) and auto-attach for matching files.

## Repo layout

```
apps/web          React PWA (mobile-first)
apps/api          Express API
packages/shared   Types, Zod schemas, route constants, error codes
supabase/         Migrations
docs/             Contracts & feature briefs
```

## Team (build day)

| Person | Owns |
|--------|------|
| Heran | Assistant |
| Yordi | Exposure Chain, USSD exploration, architecture/GitHub |
| Melekte | Settings, privacy, Supabase |
| Zeni | Home, Evidence vault |
| Hiwot | SOS, UI/UX |

## Setup (after secrets are shared)

```bash
npm install
cp .env.example apps/api/.env
cp .env.example apps/web/.env   # keep only VITE_* keys in web
npm run dev:api
npm run dev:web
```

Web: http://localhost:5173 · API: http://localhost:8787/api/health  
Demo assistant UI (static): http://localhost:8787/ and http://localhost:8787/assistant

## Story spine (demo)

1. **Prevention** — Exposure Chain + assistant + Gmail alerts  
2. **During** — Evidence vault → court-presentable PDF  
3. **After** — Scan & takedown + StopNCII  
4. **Last resort** — SOS / safe word + trusted contacts  

She stays in control: the app only sees what she shares; nothing goes out without her tap.
