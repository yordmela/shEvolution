# AGENTS.md — Instructions for AI coding assistants

Read this file **before** writing or editing any code in this repository. Then read `ARCHITECTURE.md`. Feature work also requires the matching file under `docs/features/`.

You are building **Daily Notes** (internal: Biruh-Enat): a privacy-first safety companion for Ethiopian women. The visible app name must stay neutral.

---

## Always do

1. Follow the monorepo layout in `ARCHITECTURE.md` — put code in the correct `apps/web`, `apps/api`, or `packages/shared` path.
2. Prefer editing `packages/shared` when adding types, enums, Zod schemas, route paths, or error codes used by more than one place.
3. Mobile-first UI. Primary breakpoint thinking starts at ~360–400px.
4. Keep the product name **Daily Notes** in manifest, title, favicon, and home-screen label. No GBV / abuse terms in chrome.
5. Preserve quick-exit and PIN/decoy flows; never remove or bypass them.
6. Use synthetic / fictional data only in demos, seeds, and screenshots.
7. Match existing patterns (API client, error shape, feature folder structure) instead of inventing parallel ones.
8. When adding an API route, update `docs/API_CONTRACTS.md` and shared types in the same change set.

## Never do

1. Never store vault passphrases or evidence plaintext on the server (scan re-upload is ephemeral and deleted after the job).
2. Never put incident details, names of abusers, or evidence text in SMS bodies.
3. Never scrape social platforms or bulk-read Gmail beyond the SRS query (headers + snippets, max 50).
4. Never train or log user content into model fine-tuning pipelines.
5. Never add Google Fonts network calls — use self-hosted Noto Sans Ethiopic.
6. Never create a second API client, second auth middleware, or duplicate router mounting.
7. Never claim covert recording — browsers show mic/camera indicators; document the limit in UI (FE-16).
8. Never commit `.env` secrets.

## Stack locks

| Layer | Technology |
|-------|------------|
| Web | React + Vite + TypeScript + react-router + react-i18next + PWA |
| API | Node.js 20 + Express |
| Data | Supabase Postgres + Auth + Storage + RLS |
| Jobs | pg-boss on Supabase Postgres (not Redis for demo) |
| AI | `LLMProvider` adapter — Gemini primary, OpenAI moderation secondary |
| Graph | React Flow for Exposure Chain (list fallback <400px / a11y) |

## Ownership (do not take over another person's core page without ask)

| Person | Owns |
|--------|------|
| Heran | Assistant page (`/assistant`), chat/TTS/Gmail UI+API touchpoints |
| Yordi | Exposure Chain (`/exposure`), USSD exploration, repo/architecture |
| Melekte | Settings & privacy (`/settings`), Supabase schema/RLS, vault server side |
| Zeni | Home (`/`), Evidence vault (`/evidence`) |
| Hiwot | SOS (`/sos`), UI/UX system, policy docs |

Shared shell (routing, quick exit, PIN, i18n, theme) is collaborative — change carefully and announce in the team chat.

## Response format for agents

When implementing a feature:

1. State which feature ID you are implementing (e.g. FE-9, BE-V2).
2. List files you will create/change.
3. Implement against shared types first if contracts change.
4. Note any SRS caveat you are stubbing for the demo (e.g. TinEye mocked).

## Privacy one-liner (repeat in sensitive PRs)

Consent first. She chooses every item. Ciphertext in vault. Neutral SMS. Quick exit. Synthetic demo data.
