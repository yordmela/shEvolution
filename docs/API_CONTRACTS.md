# API contracts

Base: `/api` · Auth: Bearer Supabase JWT unless noted · Errors: `{ error: { code, message, details } }`

Types live in `packages/shared`. Keep this file in sync when routes change.

## Health / public

| Method | Path | Auth | Notes |
|--------|------|------|-------|
| GET | `/api/health` | no | `{ ok: true, ts }` |
| GET | `/l/:token` | no | Alert location page; **410** after 10 min |
| POST | `/api/ussd` | Africa's Talking | USSD callback |

## OAuth / Gmail

| Method | Path | Body / query | Response |
|--------|------|--------------|----------|
| GET | `/api/oauth/google/start` | — | redirect (PKCE + state) |
| GET | `/api/oauth/google/callback` | code, state | redirect to app |
| DELETE | `/api/oauth/google` | — | 204 |
| POST | `/api/gmail/summary` | — | `{ alerts: GmailAlert[] }` |

`GmailAlert`: `{ type, date, sender, evidence_snippet?, action }`  
`type`: `new_signin | password_change | recovery_change | breach_notice | 2fa_change | other`

## Chat / TTS

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/chat` | `{ lang, messages[] }` | SSE stream of assistant tokens + final `{ reply, citations[] }` |
| POST | `/api/tts` | `{ text, lang }` text ≤1000 | `audio/mpeg` or **501** if lang unsupported |

Citations: `{ instrument, article, url }`

## Exposure

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/exposure/ingest` | multipart screenshots/ZIP or `{ source }` after OAuth | `{ batchId, expiresAt }` |
| POST | `/api/exposure/analyze` | `{ batchId }` | `{ jobId }` |
| GET | `/api/exposure/chains/:batchId` | — | graph JSON (SRS §3.3) |
| PATCH | `/api/exposure/inferences/:id` | `{ status: "fixed" \| "dismissed" }` | updated inference + risk |

## Evidence / custody

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/evidence` | multipart ciphertext + `{ sha256, deviceTime, mime, source }` | `{ id, sha256, chainHash, receivedAt }` |
| GET | `/api/evidence` | — | metadata list |
| GET | `/api/evidence/:id/blob` | — | signed URL (60s) to ciphertext |
| GET | `/api/custody` | — | custody log |
| GET | `/api/custody/verify` | — | `{ valid, brokenAt? }` |
| POST | `/api/evidence/summary` | `{ itemIds[], userNotes }` | structured pack summary JSON |

## Media / takedown

| Method | Path | Body | Response |
|--------|------|------|----------|
| POST | `/api/media/scan` | `{ evidenceId, plaintextUpload }` | `{ jobId }` |
| GET | `/api/takedown/:evidenceId` | — | `TakedownChannel[]` |

`TakedownChannel`: `{ platform, formUrl, prefilledText, channel: "form" \| "email" \| "stopncii" }`

## Jobs / alerts / account

| Method | Path | Body | Response |
|--------|------|------|----------|
| GET | `/api/jobs/:id` | — | `{ status, resultId?, error? }` status: `queued\|running\|done\|failed` |
| POST | `/api/alert` | `{ locationLabel, contactIds? }` | `{ alertId, expiresAt }` |
| DELETE | `/api/me` | — | 204 — deletes all user data |

## Limits (enforce server-side)

- Screenshots: ≤10 MB each, ≤30 per batch, JPEG/PNG/WebP  
- Export ZIP: ≤200 MB  
- Evidence image ≤10 MB; video/audio ≤100 MB  
- TTS text ≤1000 chars  
- Gmail: max 50 messages, headers + snippet only  
