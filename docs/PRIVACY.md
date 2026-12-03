# Privacy & safety checklist

Use this before merging anything that touches data, AI, SMS, OAuth, or recording.

## Consent

- [ ] Explicit consent UI before Gmail connect, social OAuth, ZIP/screenshot upload, evidence upload, scan re-upload, SOS start
- [ ] She selects individual items — no “process my whole inbox / all posts” silent defaults
- [ ] Disconnect / revoke paths work (Google OAuth DELETE)

## Data handling

- [ ] Vault: encrypt in browser; server stores ciphertext + hash metadata only
- [ ] Gmail: headers + snippets only; raw bodies not stored
- [ ] Exposure values that are sensitive stored encrypted at rest (`*_enc` columns)
- [ ] Scan plaintext deleted after job completion
- [ ] Auto-delete honors `auto_delete_hours` (default 24)
- [ ] `DELETE /api/me` removes rows, storage objects, OAuth tokens

## Communications

- [ ] SMS via Africa's Talking: neutral wording + link only
- [ ] Alert location token expires in 10 minutes (HTTP 410)
- [ ] No GBV terms in PWA name, icon, or OS notifications chrome

## UI safety

- [ ] Quick exit: `×` + Esc×2 within 1s → `location.replace('/notes')` <300ms; clears in-memory state
- [ ] Decoy PIN opens empty notes
- [ ] SOS disguised label (“Sync notes”)
- [ ] Recording limits disclosed (browser indicator; stops on background/lock) — FE-16
- [ ] Safe word (Porcupine) only while SOS screen open & foregrounded; audio not sent for detection

## AI

- [ ] Legal answers cite retrieved chunks only; disclaimer + EWLA (7711 / ewla-et.org)
- [ ] Never instruct her to confront an abuser
- [ ] Immediate danger → emergency steps first
- [ ] Exposure: do not identify/profile other people (use `person_present` only)
- [ ] Paid-tier / documented retention; no training on user data
- [ ] Demo uses synthetic dataset and fictional accounts only

## Compliance honesty (demo)

- PDP Proc. 1321/2024 data residency: production needs Ethiopia hosting or regulator guidance — **demo = synthetic only**
- Gmail restricted scope verification not achievable before finals — Testing mode
- Court admissibility not guaranteed — say so in evidence UI copy
