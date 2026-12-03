# Biruh-Enat / Daily Notes — Core Architecture

**Public product name:** Daily Notes (neutral PWA)  
**Internal codename:** Biruh-Enat  
**Stack (fixed):** React + Vite + TypeScript · Node.js 20 + Express · Supabase (Postgres, Auth, Storage) · Gemini (primary) / OpenAI (moderation adapter)  
**Sprint:** 5 Dec 2026 (build day) · Finals: 12 Dec 2026  
**Data policy:** Synthetic data and fictional accounts only for the demo.

This document is the source of truth for structure, boundaries, and contracts. Feature details live in `docs/` and the Developer SRS. If code and this file disagree, **update the code or update this file in the same PR** — never leave them divergent.

---

## 1. Goals

1. **Consent-first privacy** — process only what she selects; nothing leaves without her tap.
2. **One consistent codebase** — same folders, naming, API shapes, and error format for every feature.
3. **Mobile-first PWA** — design and implement for phone viewports first; enlarge with media queries.
4. **Demo-honest** — synthetic data only; never invent production-ready claims for unverified integrations.

---

## 2. High-level system

```
┌─────────────────────────────────────────────────────────────┐
│  apps/web  (React PWA — "Daily Notes")                      │
│  Routes: / /assistant /exposure /evidence /scan /sos /settings /notes │
│  Client crypto (evidence), i18n, React Flow, Porcupine       │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS + Bearer JWT
┌──────────────────────────▼──────────────────────────────────┐
│  apps/api  (Express)                                        │
│  Auth middleware · feature routers · pg-boss jobs            │
│  LLMProvider adapter · Africa's Talking · Google OAuth/TTS  │
└─────────────┬──────────────────────────┬────────────────────┘
              │                          │
   ┌──────────▼──────────┐    ┌──────────▼──────────┐
   │ Supabase Postgres   │    │ Supabase Storage    │
   │ Auth + RLS + pgvector│    │ private `vault`     │
   └─────────────────────┘    │ (ciphertext only)   │
                              └─────────────────────┘
```

**Hard rule:** the API never receives the vault passphrase. Evidence plaintext for scan is re-uploaded only with explicit consent and deleted after the job.

---

## 3. Monorepo layout

```
/
├── AGENTS.md                 # Entry for every AI / Cursor session
├── ARCHITECTURE.md           # This file
├── README.md
├── package.json              # npm workspaces root
├── .cursor/rules/            # Cursor rules (auto-applied)
├── docs/                     # Human + AI reference (contracts, ownership, privacy)
├── apps/
│   ├── web/                  # Frontend (Heran, Hiwot, Zeni, Yordi UI pieces)
│   └── api/                  # Backend (Melekte + feature owners for their routes)
├── packages/
│   └── shared/               # Types, Zod schemas, constants — BOTH apps import this
└── supabase/
    └── migrations/           # SQL only; never edit production by hand in demo
```

### Frontend feature folders (`apps/web/src/features/<feature>/`)

Each feature owns its UI, hooks, and local types. Cross-feature imports go through `components/`, `lib/`, or `packages/shared` — **not** peer feature folders.

| Folder | Owner | Routes |
|--------|-------|--------|
| `home/` | Zeni | `/` |
| `assistant/` | Heran | `/assistant` |
| `exposure/` | Yordi | `/exposure` |
| `evidence/` | Zeni | `/evidence` |
| `scan/` | (shared / Zeni+Yordi) | `/scan` |
| `sos/` | Hiwot | `/sos` |
| `settings/` | Melekte | `/settings` |
| `notes/` | shared shell | `/notes` (decoy / quick-exit) |

### Backend routers (`apps/api/src/routes/`)

One router file (or folder) per domain. Mount under `/api` in `apps/api/src/index.ts`.

| Router | Owner |
|--------|-------|
| `oauth.ts`, `gmail.ts`, `chat.ts`, `tts.ts` | Heran (+ Yordi AI adapter) |
| `exposure.ts` | Yordi |
| `evidence.ts`, `custody.ts` | Zeni |
| `media.ts`, `takedown.ts` | Scan owners |
| `alert.ts`, `ussd.ts` | Hiwot / Yordi (USSD) |
| `me.ts`, `jobs.ts` | Melekte / shared |

---

## 4. Request / response contracts

### Auth

- Every `/api/*` route (except health, USSD callback, `/l/:token`) requires `Authorization: Bearer <supabase_jwt>`.
- Middleware: `supabase.auth.getUser(token)` → attach `req.user`.
- RLS: `user_id = auth.uid()` on all user tables.

### Success shape

Prefer resource-specific JSON as defined in the SRS. Do not wrap everything in `{ data }` unless the endpoint already does.

### Error shape (mandatory)

```json
{
  "error": {
    "code": "CONSENT_REQUIRED",
    "message": "Human-readable, non-sensitive",
    "details": null
  }
}
```

Use stable `code` strings from `packages/shared/src/constants/errors.ts`. Never put email bodies, phone numbers, or evidence plaintext in `message`.

### Job polling

Long work returns `{ jobId }`. Clients poll `GET /api/jobs/:id` until `status` is `done` | `failed`.

---

## 5. Shared package rules

`packages/shared` is the **only** place for:

- API request/response TypeScript types
- Zod schemas used by both web and api
- Route path constants
- Risk levels, clue types, harm types, fix types (Exposure Chain enums)
- Error codes
- i18n language codes: `am` | `om` | `ti` | `en`

If a type is used by more than one app or feature, it belongs in `shared` first.

---

## 6. Privacy & security architecture (non-negotiable)

| Rule | Implementation |
|------|----------------|
| Consent per feature | UI checkbox / explicit confirm before upload or OAuth |
| She selects every item | No bulk inbox; Gmail = headers+snippets only, max 50 |
| Client-side vault crypto | AES-256-GCM; PBKDF2-SHA256 600k; salt 16B; IV 12B; SHA-256 of plaintext |
| Server stores ciphertext | `vault` bucket; verify sha256 format only |
| Auto-delete | Default 24h; `profiles.auto_delete_hours` |
| Quick exit | `×` or Esc×2 in 1s → `location.replace('/notes')` <300ms |
| Neutral branding | Manifest/name/icon = "Daily Notes"; no GBV terms in title/favicon |
| SMS content | Neutral text + short link only — never incident details |
| No model training on her data | Paid Gemini / documented OpenAI retention; synthetic demo data |

Full checklist: `docs/PRIVACY.md`.

---

## 7. AI architecture

```
apps/api/src/services/ai/
  provider.ts          # interface LLMProvider { chat, vision, embed, structured }
  gemini.ts            # primary
  openai.ts            # moderation + fallback
  prompts/             # P1–P4 system prompts from SRS §3.2
  rag.ts               # law_chunks pgvector retrieve top-5
```

- **Never** hardcode provider calls inside route handlers — always go through `LLMProvider`.
- Legal answers: retrieve → cite `[Instrument Art. N]` → disclaimer + EWLA card.
- Exposure Chain: enforce structured JSON schema from SRS §3.3 (`packages/shared` Zod).
- Intimate images she marks as such: prefer on-server NudeNet path when available; demo may use synthetic labels.

---

## 8. Data model (summary)

Authoritative columns: `docs/DATABASE.md` and Supabase migrations.

Core tables: `profiles`, `trusted_contacts`, `oauth_tokens`, `evidence_items`, `custody_log`, `exposure_batches`, `exposure_fragments`, `chains`, `inferences`, `alerts`, `law_chunks`.

**Custody chain:** each insert locks latest `entry_hash` (`FOR UPDATE`); `entry_hash = sha256(prev_hash ‖ evidence_sha256 ‖ action ‖ ts)`.

---

## 9. Frontend shell requirements

Implement once in `apps/web` (do not reimplement per feature):

1. **Router** — paths listed in FE-1  
2. **Quick exit** — FE-2  
3. **PIN lock + decoy PIN** — FE-3  
4. **i18n** — FE-4 (`react-i18next`, Noto Sans Ethiopic self-hosted)  
5. **Theme** — CSS variables; purple primary + secondary from design palette; mobile-first  
6. **API client** — single `lib/api.ts` with JWT attach + error parsing  

Feature pages compose shell components; they do not invent parallel auth or exit flows.

---

## 10. Environment

Copy `.env.example` → `apps/web/.env` and `apps/api/.env`. Never commit secrets. Demo keys stay in team vault / password manager.

Required groups: Supabase URL + anon/service keys · Google OAuth/TTS · Gemini · OpenAI (moderation) · Africa's Talking sandbox · server KMS key for OAuth token encryption.

---

## 11. Definition of done (every PR)

- [ ] Touches only owned feature folders + shared contracts when needed  
- [ ] Types/schemas updated in `packages/shared` if API changed  
- [ ] Privacy rules respected (consent, no sensitive SMS, no plaintext vault on server)  
- [ ] Mobile viewport usable (<400px list fallbacks where graphs exist)  
- [ ] Synthetic / fictional data only  
- [ ] Neutral naming in UI chrome  

---

## 12. What not to build in the sprint

- Real scraping of social platforms  
- Covert recording claims (browser always shows mic indicator)  
- Production Gmail restricted-scope verification / CASA  
- Redis/BullMQ unless pg-boss is proven insufficient  
- Cards-heavy marketing landing (product UI, not a landing page scramble)  

---

## Related docs

| Doc | Purpose |
|-----|---------|
| `AGENTS.md` | How AIs must work in this repo |
| `docs/OWNERSHIP.md` | Who owns what |
| `docs/API_CONTRACTS.md` | Endpoint contracts |
| `docs/DATABASE.md` | Tables + RLS |
| `docs/CONVENTIONS.md` | Naming, folders, code style |
| `docs/PRIVACY.md` | Privacy checklist |
| `docs/features/*.md` | Per-feature build briefs |
