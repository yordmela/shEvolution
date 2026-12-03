# F3 — Threat Detection & Takedown

**Owners:** shared (coordinate Zeni evidence item → scan UI)  
**Route:** `/scan`  
**SRS:** FE-13 · media/takedown APIs · AI §4

## Selam story — Stage 3

Non-consensual image spread → upload/select → labels, EXIF, matches → pre-filled reports + StopNCII.

## Flow

1. Select evidence item (or consent to re-send decrypted copy for analysis)
2. `POST /api/media/scan` → `{ jobId }`
3. Poll `GET /api/jobs/:id`
4. Render: labels (sexual/violence + score), EXIF table (GPS warning), matches list
5. Per-platform pre-filled report: Copy + Open official form
6. StopNCII card for intimate images; Google NCII removal link when relevant

## Pipeline recommendation (demo)

- Images: OpenAI `omni-moderation-latest` + optional Cloud Vision SafeSearch
- Video: ffmpeg 1 fps → same image pipeline (stub frames OK for demo)
- Reverse search: TinEye if keyed; otherwise **manual guidance stub** with clear “demo” label
- No public Meta/X/TikTok abuse-report API — deep link + prefilled text only

## Privacy

Plaintext for scan is ephemeral; delete after job. Prefer NudeNet self-host path if she marks content intimate and time allows — otherwise synthetic labels for demo.
