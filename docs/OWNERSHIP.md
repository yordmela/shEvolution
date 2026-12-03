# Team ownership

Hackathon track: Biruh-Enat Women's Tech Innovation Hackathon 2026 · Track 3  
Build day: 5 Dec · Finals: 12 Dec

## Role map

| Person | Focus | Primary paths |
|--------|-------|----------------|
| **Heran** | Assistant page | `apps/web/src/features/assistant/**`, `apps/api/src/routes/chat.ts`, `tts.ts`, `gmail.ts`, `oauth.ts`, `apps/api/src/services/ai/prompts/p1*`, `p2*` |
| **Yordi** | Exposure Chain, USSD exploration, GitHub + architecture | `apps/web/src/features/exposure/**`, `apps/api/src/routes/exposure.ts`, `ussd.ts`, `apps/api/src/services/exposure/**`, `apps/api/src/services/ai/prompts/p3*`, root docs / `AGENTS.md` / `ARCHITECTURE.md` |
| **Melekte** | Settings, privacy, Supabase | `apps/web/src/features/settings/**`, `apps/api/src/routes/me.ts`, `apps/api/src/middleware/**`, `supabase/migrations/**`, vault server verification |
| **Zeni** | Home + Evidence vault | `apps/web/src/features/home/**`, `apps/web/src/features/evidence/**`, `apps/api/src/routes/evidence.ts`, `custody.ts`, `apps/api/src/services/evidence/**` |
| **Hiwot** | SOS + UI/UX + policy | `apps/web/src/features/sos/**`, `apps/web/src/styles/**`, `apps/web/src/components/**` (design system), `apps/api/src/routes/alert.ts`, policy docs |

## Shared (anyone may PR; ping owners)

- `apps/web/src` shell: router, quick exit, PIN, i18n, theme tokens
- `packages/shared/**`
- `apps/api/src/services/ai/provider.ts` (adapter interface)
- `docs/API_CONTRACTS.md`, `ARCHITECTURE.md`

## Conflict rule

If two people need the same file, **shared contracts first** (`packages/shared`), then thin wrappers in each feature. Do not copy-paste types.
