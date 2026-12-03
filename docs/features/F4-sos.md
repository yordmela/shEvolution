# F4 — Emergency Button / Safe Word

**Owner:** Hiwot (SOS UI) · Yordi (USSD exploration) · Melekte (contacts in settings)  
**Route:** `/sos`  
**SRS:** FE-14–FE-17 · `/api/alert` · `/api/ussd` · `/l/:token`

## Selam story — Stage 4

Physical danger → one tap (“Sync notes”) or spoken safe word → encrypted recording chunks + alert trusted contacts. Location = typed/preset label, **never GPS**.

## SOS screen

- Large disguised button label: **Sync notes** (+ PWA shortcut)
- Tap → **5s cancel countdown** → MediaRecorder (audio; video only if she enables)
- Chunks every 10s: hash + encrypt + upload (same vault crypto pattern as evidence)
- `POST /api/alert` with selected preset location label
- Show FE-16 browser limits notice (indicator visible; stops on background/lock/close)

## Safe word

- Porcupine Web WASM, on-device, opt-in
- Listen **only** while SOS screen is open and foregrounded
- Detection audio never sent to server

## Contacts & alerts

- Up to 5 trusted contacts (name, phone, sms/ussd) in settings
- SMS: neutral text + `/l/:token` link; token expires 10 min → 410
- USSD (Africa's Talking): menu 1 alert contacts · 2 hotlines · 3 safety tips (am/om/ti/en)

## Do not claim

- Covert recording
- Background recording in mobile browser (needs native app later — listed in SRS future)
