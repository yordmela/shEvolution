# Coding conventions

## Naming

| Kind | Convention | Example |
|------|------------|---------|
| React components | PascalCase file | `BreakLinkPanel.tsx` |
| Hooks | `use` + camelCase | `useExposureChain.ts` |
| API routes | kebab path, camel handlers | `/api/exposure/ingest` |
| DB tables / columns | snake_case | `evidence_items.sha256` |
| Shared types | PascalCase | `ExposureInference` |
| Env vars | SCREAMING_SNAKE | `SUPABASE_URL` |
| Feature IDs | Keep SRS IDs in comments | `// FE-9` |

## TypeScript

- `strict` true in both apps and shared.
- No `any` unless behind a clearly named escape hatch with a comment and issue note.
- Prefer `unknown` + narrowing for external JSON.
- Validate API bodies with Zod schemas from `packages/shared`.

## React

- Functional components only.
- Feature UI lives under `features/<name>/`.
- Reusable presentational pieces → `components/`.
- One `lib/api.ts` for HTTP.
- Do not add `useMemo` / `useCallback` by default unless needed for a real dependency (e.g. React Flow nodes).
- Mobile-first CSS; use CSS variables from `styles/tokens.css`.

## Express

- Router per domain under `routes/`.
- Business logic in `services/`, not in route handlers.
- Always run `requireAuth` except allowlisted public routes.
- Return the standard error JSON shape.
- Jobs via pg-boss; never block HTTP on long AI/vision work.

## Commits / PRs (when asked)

- Small PRs per feature ID when possible.
- Title: `feat(exposure): FE-9 chain graph` / `fix(evidence): custody hash order`
- Mention privacy impact if touching vault, alerts, or OAuth.

## i18n

- Every user-visible string goes through `t('key')`.
- Keys nested by feature: `assistant.disclaimer`, `sos.cancelCountdown`.
- Bundles: `am`, `om`, `ti`, `en` — 100% key parity.

## Styling

- Theme: purple primary + defined secondary (from team palette). CSS variables only — no hardcoded one-off purples scattered in components.
- Prefer calm, clear UI over decorative cards.
- SOS control label stays disguised ("Sync notes") per SRS.
