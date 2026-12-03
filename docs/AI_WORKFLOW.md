# How each teammate should prompt their AI

Paste this (or point the agent at these files) at the start of every coding session:

```
You are working in the Biruh-Enat / Daily Notes monorepo.
1. Read AGENTS.md
2. Read ARCHITECTURE.md
3. Read docs/OWNERSHIP.md — only implement my owned paths unless asked
4. Read the feature brief under docs/features/ for my feature
5. Use types from packages/shared; do not invent parallel API shapes
6. Mobile-first, purple theme tokens in apps/web/src/styles/tokens.css
7. Synthetic data only; privacy rules in docs/PRIVACY.md
```

## Per person starter prompts

**Heran**
> Implement the Assistant page (FE-5–FE-7) in `apps/web/src/features/assistant` and related API routes. Follow docs/features/F1-assistant-exposure.md (assistant half).

**Yordi**
> Implement Exposure Chain (FE-8–FE-10) in `apps/web/src/features/exposure` + `apps/api` exposure routes/services. Enforce ExposureChainSchema from `@biruh-enat/shared`. Explore USSD per F4.

**Melekte**
> Implement settings/privacy UI and finish Supabase migrations + auth middleware + DELETE /api/me. Follow docs/DATABASE.md and docs/PRIVACY.md.

**Zeni**
> Implement Home + Evidence vault (FE-11–FE-12) with browser-side crypto and custody chain APIs. Follow docs/features/F2-evidence.md.

**Hiwot**
> Implement SOS (FE-14–FE-16), refine AppShell/theme for mobile, keep disguised "Sync notes" label. Follow docs/features/F4-sos.md.

## Stitch / design

If using Google Stitch, export or link screens into the session and ask the AI to match **tokens.css** (primary/secondary), not one-off hex values from screenshots.
