# F1 — Info & Email Assistant + Exposure Chain

**Owners:** Heran (assistant), Yordi (Exposure Chain)  
**Routes:** `/assistant`, `/exposure`  
**SRS:** FE-5–FE-10 · chat/tts/gmail/oauth · exposure ingest/analyze/chain

## Selam story — Stage 1 (Prevention)

Selam posts university, café, workplace TikTok. Exposure Chain shows how fragments become a daily route and offers break-this-link fixes. Assistant answers GBV questions with Ethiopian law citations. Gmail card flags suspicious sign-ins (synthetic).

## Assistant must

- Chat list + text + optional mic → `/api/chat` (SSE)
- Citations like `[Proc. 958/2016 Art. 13]` + fixed disclaimer + EWLA/hotline card
- TTS ▶ → `POST /api/tts`; cache last 20 clips in memory; speeds 0.75× / 1×
- Gmail connect (read-only) → alert list; Disconnect
- Languages: `am` | `om` | `ti` | `en` (~grade-6 reading level, ≤120 words)

## Exposure Chain must

- Ingest tabs: Instagram/TikTok OAuth (stub if needed), ZIP ≤200MB, screenshots ≤10MB ≤30
- Consent checkbox required before upload
- Analyze → job poll → React Flow graph: fragments → inferences; colour by risk
- List view fallback for screen readers and width <400px
- Break-this-link panel: fix type, instruction, platform deep-link; Done / Not relevant → PATCH inference

## Shared schema (enforce)

Use Zod in `packages/shared` matching SRS §3.3:

- `clue_type`: school | workplace | home_area | venue | gym | route | schedule | person_present | vehicle | other
- `method`: caption | ocr | exif_gps | landmark | visual | timestamp
- `harm_type`: identity | routine | relationships | whereabouts
- `risk`: low | medium | high
- `fix.type`: delete | archive | remove_geotag | crop | restrict_audience | camera_location_off | delay_posting

## Demo stubs allowed

- OAuth social: accept synthetic ZIP / screenshots as primary path
- Reverse-image / live Instagram personal accounts: out of scope for sprint — document in UI
