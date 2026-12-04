import { encryptFile, decryptToBytes } from "./vault-crypto.js";
import { buildEvidencePdf } from "./vault-pdf.js";

const PASS_KEY = "shevolution_vault_pass";
const SPEAK_KEY = "shevolution_speak";

const thread = document.getElementById("chat-thread");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chat-input");
const lang = document.getElementById("lang");
const shotFiles = document.getElementById("shotFiles");
const statusLine = document.getElementById("statusLine");
const vaultBadge = document.getElementById("vaultBadge");
const passDialog = document.getElementById("passDialog");
const passInput = document.getElementById("passInput");
const btnMic = document.getElementById("btnMic");
const btnSpeakToggle = document.getElementById("btnSpeakToggle");

const history = [];
let vaultItems = [];
let pendingFiles = null;
let lastSavedIds = [];
let recognition = null;
let listening = false;
let speakOn = localStorage.getItem(SPEAK_KEY) !== "0";

const LANG_BCP47 = {
  en: "en-US",
  am: "am-ET",
  om: "om-ET",
  ti: "ti-ET",
};

function setStatus(msg) {
  statusLine.textContent = msg || "";
}

function nowLabel() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getPass() {
  return sessionStorage.getItem(PASS_KEY) || "";
}

function setPass(value) {
  sessionStorage.setItem(PASS_KEY, value);
}

function updateVaultBadge() {
  vaultBadge.textContent = vaultItems.length
    ? `${vaultItems.length} in vault · encrypted`
    : "Vault empty";
}

function updateSpeakToggle() {
  btnSpeakToggle.setAttribute("aria-pressed", speakOn ? "true" : "false");
  btnSpeakToggle.innerHTML = speakOn
    ? `<span class="material-symbols-outlined text-[16px]" aria-hidden="true">volume_up</span> Voice on`
    : `<span class="material-symbols-outlined text-[16px]" aria-hidden="true">volume_off</span> Voice off`;
  btnSpeakToggle.classList.toggle("bg-lavender-tint", speakOn);
  btnSpeakToggle.classList.toggle("text-light-on-surface-variant", !speakOn);
}

function scrollThread() {
  thread.scrollTop = thread.scrollHeight;
}

function speak(text) {
  if (!speakOn || !text || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(String(text).slice(0, 600));
  u.lang = LANG_BCP47[lang.value] || "en-US";
  u.rate = 1;
  window.speechSynthesis.speak(u);
}

function addAssistant(text, { speakText = true } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "flex items-start gap-3 max-w-[92%]";
  wrap.innerHTML = `
    <div class="w-8 h-8 rounded-full bg-lavender-tint border border-light-outline-variant text-light-secondary flex items-center justify-center shrink-0 mt-0.5">
      <span class="material-symbols-outlined text-[16px]">auto_awesome</span>
    </div>
    <div class="flex flex-col gap-1 min-w-0 flex-1">
      <div class="rounded-xl rounded-tl-sm bg-white border border-light-outline-variant p-3.5 shadow-sm">
        <p class="text-sm text-light-on-surface whitespace-pre-wrap"></p>
        <button type="button" class="replay mt-2 inline-flex items-center gap-1 text-xs font-semibold text-light-secondary hover:text-light-primary">
          <span class="material-symbols-outlined text-[14px]" aria-hidden="true">volume_up</span>
          Listen
        </button>
      </div>
      <span class="text-xs text-light-on-surface-variant px-1">${nowLabel()}</span>
    </div>`;
  wrap.querySelector("p").textContent = text;
  wrap.querySelector(".replay").onclick = () => speak(text);
  thread.appendChild(wrap);
  scrollThread();
  if (speakText) speak(text);
  return wrap;
}

function addUser(text) {
  const wrap = document.createElement("div");
  wrap.className = "flex flex-col items-end gap-1";
  wrap.innerHTML = `
    <div class="rounded-xl rounded-tr-sm bg-light-primary text-white px-4 py-3 shadow-sm max-w-[85%]">
      <p class="text-sm whitespace-pre-wrap"></p>
    </div>
    <span class="text-xs text-light-on-surface-variant px-1">${nowLabel()}</span>`;
  wrap.querySelector("p").textContent = text;
  thread.appendChild(wrap);
  scrollThread();
}

function addUploadCard(files) {
  const wrap = document.createElement("div");
  wrap.className = "flex flex-col items-end gap-1";
  const thumbs = files
    .slice(0, 4)
    .map(
      (f) =>
        `<img src="${URL.createObjectURL(f)}" alt="" class="w-14 h-14 rounded-lg object-cover border border-white/40" />`,
    )
    .join("");
  wrap.innerHTML = `
    <div class="rounded-xl rounded-tr-sm bg-light-primary text-white px-3 py-3 shadow-sm max-w-[85%]">
      <div class="flex gap-1.5 mb-2">${thumbs}</div>
      <p class="text-xs opacity-90">${files.length} screenshot${files.length > 1 ? "s" : ""} → vault</p>
    </div>
    <span class="text-xs text-light-on-surface-variant px-1">${nowLabel()}</span>`;
  thread.appendChild(wrap);
  scrollThread();
}

function addPdfCard({ url, fileName, summary }) {
  const wrap = document.createElement("div");
  wrap.className = "flex items-start gap-3 max-w-[92%]";
  wrap.innerHTML = `
    <div class="w-8 h-8 rounded-full bg-lavender-tint border border-light-outline-variant text-light-secondary flex items-center justify-center shrink-0 mt-0.5">
      <span class="material-symbols-outlined text-[16px]">auto_awesome</span>
    </div>
    <div class="rounded-xl rounded-tl-sm bg-white border border-light-outline-variant p-3.5 shadow-sm flex flex-col gap-3 min-w-0 w-full">
      <div>
        <p class="text-sm font-semibold text-light-primary">Your court evidence PDF is ready</p>
        <p class="text-sm text-light-on-surface-variant mt-1 pdf-summary"></p>
      </div>
      <iframe
        class="w-full h-56 rounded-lg border border-light-outline-variant bg-light-surface-container-low"
        title="Evidence PDF preview"
      ></iframe>
      <div class="flex flex-wrap gap-2">
        <a class="open h-10 px-4 rounded-full bg-light-primary text-white text-sm font-semibold inline-flex items-center gap-1.5" target="_blank" rel="noopener">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">open_in_new</span>
          Open in chat
        </a>
        <a class="dl h-10 px-4 rounded-full border border-light-outline-variant text-light-primary text-sm font-semibold bg-lavender-tint inline-flex items-center gap-1.5" download>
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">download</span>
          Download
        </a>
        <button type="button" class="listen h-10 px-4 rounded-full border border-light-outline-variant text-sm font-semibold inline-flex items-center gap-1.5">
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">volume_up</span>
          Read summary
        </button>
      </div>
      <span class="text-xs text-light-on-surface-variant">${nowLabel()}</span>
    </div>`;
  const blurb =
    summary?.incident_summary ||
    "Evidence pack with hashes, custody chain, and screenshots.";
  wrap.querySelector(".pdf-summary").textContent = blurb;
  const iframe = wrap.querySelector("iframe");
  iframe.src = url;
  const open = wrap.querySelector(".open");
  const dl = wrap.querySelector(".dl");
  open.href = url;
  dl.href = url;
  dl.download = fileName;
  wrap.querySelector(".listen").onclick = () =>
    speak(`Your court evidence PDF is ready. ${blurb}`);
  thread.appendChild(wrap);
  scrollThread();
  speak(`Your court evidence PDF is ready. ${blurb}`);
}

function addChoiceCard({ title, body, yesLabel, noLabel, onYes, onNo }) {
  const wrap = document.createElement("div");
  wrap.className = "flex items-start gap-3 max-w-[92%]";
  wrap.innerHTML = `
    <div class="w-8 h-8 rounded-full bg-lavender-tint border border-light-outline-variant text-light-secondary flex items-center justify-center shrink-0 mt-0.5">
      <span class="material-symbols-outlined text-[16px]">auto_awesome</span>
    </div>
    <div class="rounded-xl rounded-tl-sm bg-white border border-light-outline-variant p-3.5 shadow-sm flex flex-col gap-3 min-w-0">
      <div>
        <p class="text-sm font-semibold text-light-primary"></p>
        <p class="text-sm text-light-on-surface-variant mt-1"></p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="yes h-10 px-4 rounded-full bg-light-primary text-white text-sm font-semibold"></button>
        <button type="button" class="no h-10 px-4 rounded-full border border-light-outline-variant text-light-primary text-sm font-semibold bg-lavender-tint"></button>
      </div>
    </div>`;
  const ps = wrap.querySelectorAll("p");
  ps[0].textContent = title;
  ps[1].textContent = body;
  const yesBtn = wrap.querySelector(".yes");
  const noBtn = wrap.querySelector(".no");
  yesBtn.textContent = yesLabel;
  noBtn.textContent = noLabel;
  const lock = () => {
    yesBtn.disabled = true;
    noBtn.disabled = true;
    yesBtn.classList.add("opacity-50");
    noBtn.classList.add("opacity-50");
  };
  yesBtn.onclick = async () => {
    lock();
    await onYes();
  };
  noBtn.onclick = async () => {
    lock();
    await onNo();
  };
  thread.appendChild(wrap);
  scrollThread();
  speak(`${title} ${body}`);
}

function isImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith("image/")) return true;
  return /\.(png|jpe?g|gif|webp|bmp|heic|heif)$/i.test(file.name || "");
}

async function refreshVault() {
  const data = await fetch("/api/evidence").then((r) => r.json());
  vaultItems = data.items || [];
  updateVaultBadge();
}

async function encryptAndStore(files, pass) {
  const savedIds = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    setStatus(`Saving ${i + 1}/${files.length} to vault…`);
    const enc = await encryptFile(file, pass);
    const fd = new FormData();
    fd.append("sha256", enc.sha256);
    fd.append("mime", enc.mime);
    fd.append("sizeBytes", String(enc.sizeBytes));
    fd.append("salt", enc.saltB64);
    fd.append("iv", enc.ivB64);
    fd.append("fileName", enc.fileName);
    fd.append("source", "screenshot");
    fd.append("deviceTime", new Date(file.lastModified).toISOString());
    const cipherBytes = Uint8Array.from(atob(enc.ciphertextB64), (c) =>
      c.charCodeAt(0),
    );
    fd.append(
      "ciphertext",
      new Blob([cipherBytes], { type: "application/octet-stream" }),
      `${enc.fileName}.enc`,
    );
    const res = await fetch("/api/evidence", { method: "POST", body: fd }).then(
      (r) => r.json(),
    );
    if (res.error) throw new Error(res.error);
    savedIds.push(res.id);
  }
  return savedIds;
}

async function buildPack(ids, pass, notes = "") {
  if (!ids?.length) throw new Error("No vault items to include.");
  if (!pass) throw new Error("Vault password missing.");

  setStatus("Decrypting screenshots…");
  const decrypted = [];
  for (const id of ids) {
    const blob = await fetch(`/api/evidence/${id}/blob`).then((r) => r.json());
    if (blob.error) throw new Error(blob.error);
    try {
      const plain = await decryptToBytes(blob, pass);
      decrypted.push({
        id,
        fileName: blob.fileName,
        mime: blob.mime,
        sha256: blob.sha256,
        deviceTime: blob.deviceTime,
        receivedAt: blob.receivedAt,
        bytes: plain.bytes,
      });
    } catch {
      throw new Error(
        "Wrong vault password for these files. Upload a new screenshot and set the password again.",
      );
    }
  }

  setStatus("Writing summary…");
  let summary = {
    incident_summary:
      notes || `Evidence pack with ${decrypted.length} screenshot(s).`,
    applicable_provisions: [],
  };
  try {
    const res = await fetch("/api/evidence/summary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemIds: ids,
        userNotes: notes,
        metadata: decrypted.map((d) => ({
          id: d.id,
          fileName: d.fileName,
          mime: d.mime,
          sha256: d.sha256,
          deviceTime: d.deviceTime,
          receivedAt: d.receivedAt,
        })),
      }),
    }).then((r) => r.json());
    if (!res.error) summary = res;
  } catch {
    /* local fallback */
  }

  setStatus("Building PDF…");
  const custody = await fetch("/api/custody").then((r) => r.json());
  const pdfBytes = await buildEvidencePdf({
    summary,
    items: decrypted,
    custody: (custody.entries || []).filter((e) => ids.includes(e.evidenceId)),
  });

  await fetch("/api/evidence/exported", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ itemIds: ids }),
  }).catch(() => {});

  const fileName = `evidence-pack-${Date.now()}.pdf`;
  const url = URL.createObjectURL(
    new Blob([pdfBytes], { type: "application/pdf" }),
  );
  addPdfCard({ url, fileName, summary });
  setStatus("PDF ready in chat");
  return summary;
}

function offerCourtPdf(ids) {
  lastSavedIds = ids;
  addChoiceCard({
    title: "Saved to your evidence vault.",
    body: "Want me to prepare a court-presentable PDF (hashes, custody chain, and images)?",
    yesLabel: "Yes, prepare PDF",
    noLabel: "Not now",
    onYes: async () => {
      let pass = getPass();
      if (!pass) {
        const typed = window.prompt(
          "Enter your vault password to build the PDF",
        );
        if (!typed || typed.length < 6) {
          addAssistant(
            "PDF cancelled — vault password is required to unlock the screenshots.",
          );
          return;
        }
        setPass(typed);
        pass = typed;
      }
      try {
        setStatus("Preparing court PDF…");
        await buildPack(ids, pass);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Could not build PDF";
        setStatus(msg);
        addAssistant(msg);
      }
    },
    onNo: async () => {
      addAssistant(
        "Okay — it’s safely in your vault. Say “prepare PDF” anytime if you change your mind.",
      );
    },
  });
}

async function uploadToVault(files) {
  const images = [...files].filter(isImageFile).slice(0, 30);
  if (!images.length) {
    setStatus("Please choose image screenshots (PNG/JPG).");
    return;
  }

  let pass = getPass();
  if (!pass || pass.length < 6) {
    pendingFiles = images;
    passInput.value = "";
    if (typeof passDialog.showModal === "function") passDialog.showModal();
    else passDialog.setAttribute("open", "");
    return;
  }

  addUploadCard(images);
  try {
    const ids = await encryptAndStore(images, pass);
    await refreshVault();
    setStatus(`Saved ${ids.length} to vault`);
    history.push({
      role: "user",
      content: `Uploaded ${ids.length} screenshot(s) into my evidence vault.`,
    });
    offerCourtPdf(ids);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed";
    setStatus(msg);
    addAssistant(msg);
  }
}

async function sendChat(preset) {
  const text = (preset ?? chatInput.value).trim();
  if (!text) return;
  addUser(text);
  history.push({ role: "user", content: text });
  if (!preset) chatInput.value = "";

  const lower = text.toLowerCase();
  if (
    lastSavedIds.length &&
    getPass() &&
    /\b(yes|prepare|pdf|court|evidence pack)\b/.test(lower) &&
    !/\b(not now|no)\b/.test(lower)
  ) {
    try {
      setStatus("Preparing court PDF…");
      await buildPack(lastSavedIds, getPass());
      return;
    } catch (err) {
      addAssistant(err instanceof Error ? err.message : "PDF failed");
    }
  }

  const thinking = document.createElement("p");
  thinking.className = "text-xs text-light-on-surface-variant px-1";
  thinking.textContent = "Thinking…";
  thread.appendChild(thinking);

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lang: lang.value,
        messages: [
          ...history.slice(-12),
          {
            role: "user",
            content: `[Context: Vault has ${vaultItems.length} encrypted screenshot(s). Uploads auto-save to vault. Offer court PDF only when user has evidence; never force it. Keep replies concise for voice reading.]`,
          },
        ],
      }),
    }).then((r) => r.json());
    thinking.remove();
    if (res.error) {
      addAssistant(res.error);
      return;
    }
    const reply = res.reply || "(empty)";
    history.push({ role: "assistant", content: reply });
    addAssistant(reply);
  } catch (err) {
    thinking.textContent = err instanceof Error ? err.message : "Failed";
  }
}

function speechSupported() {
  return Boolean(
    window.SpeechRecognition || window.webkitSpeechRecognition,
  );
}

function ensureRecognition() {
  if (recognition) return recognition;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  recognition = new SR();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;
  recognition.onstart = () => {
    listening = true;
    btnMic.classList.add("listening");
    btnMic.setAttribute("aria-label", "Stop voice input");
    setStatus("Listening… speak now");
  };
  recognition.onend = () => {
    listening = false;
    btnMic.classList.remove("listening");
    btnMic.setAttribute("aria-label", "Start voice input");
    if (statusLine.textContent === "Listening… speak now") setStatus("");
  };
  recognition.onerror = (ev) => {
    listening = false;
    btnMic.classList.remove("listening");
    const map = {
      "not-allowed": "Microphone permission blocked — allow mic access in the browser.",
      "no-speech": "No speech heard. Tap the mic and try again.",
      "network": "Voice recognition network error. Check connection.",
    };
    setStatus(map[ev.error] || `Voice error: ${ev.error}`);
  };
  recognition.onresult = (ev) => {
    let interim = "";
    let finalText = "";
    for (let i = ev.resultIndex; i < ev.results.length; i++) {
      const r = ev.results[i];
      if (r.isFinal) finalText += r[0].transcript;
      else interim += r[0].transcript;
    }
    if (interim) {
      chatInput.value = interim;
      setStatus("Listening…");
    }
    if (finalText.trim()) {
      chatInput.value = finalText.trim();
      setStatus("");
      sendChat(finalText.trim());
    }
  };
  return recognition;
}

function toggleMic() {
  if (!speechSupported()) {
    setStatus("Voice input isn’t supported in this browser. Try Chrome or Edge.");
    speak("Voice input is not supported in this browser.");
    return;
  }
  const rec = ensureRecognition();
  if (!rec) return;
  if (listening) {
    rec.stop();
    return;
  }
  window.speechSynthesis?.cancel();
  rec.lang = LANG_BCP47[lang.value] || "en-US";
  try {
    rec.start();
  } catch {
    setStatus("Could not start microphone. Try again.");
  }
}

document.getElementById("passCancel").onclick = () => {
  pendingFiles = null;
  passDialog.close?.();
  passDialog.removeAttribute("open");
  setStatus("Upload cancelled");
};

document.getElementById("passSave").onclick = async () => {
  const value = passInput.value.trim();
  if (value.length < 6) {
    passInput.focus();
    return;
  }
  setPass(value);
  passDialog.close?.();
  passDialog.removeAttribute("open");
  const files = pendingFiles;
  pendingFiles = null;
  if (files?.length) await uploadToVault(files);
};

shotFiles.addEventListener("change", () => {
  if (shotFiles.files?.length) uploadToVault(shotFiles.files);
  shotFiles.value = "";
});

document.getElementById("btnAttach")?.addEventListener("click", (e) => {
  if (e.target === shotFiles) return;
  e.preventDefault();
  shotFiles.click();
});

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendChat();
});

btnMic.addEventListener("click", toggleMic);
btnSpeakToggle.addEventListener("click", () => {
  speakOn = !speakOn;
  localStorage.setItem(SPEAK_KEY, speakOn ? "1" : "0");
  updateSpeakToggle();
  if (!speakOn) window.speechSynthesis?.cancel();
  else speak("Voice replies are on.");
});
lang.addEventListener("change", () => {
  if (recognition) recognition.lang = LANG_BCP47[lang.value] || "en-US";
});

document.getElementById("btnHide").onclick = () => {
  window.speechSynthesis?.cancel();
  if (listening) recognition?.stop();
  document.getElementById("quick-hide-cover").classList.remove("hidden");
};
document.getElementById("btnRestore").onclick = () =>
  document.getElementById("quick-hide-cover").classList.add("hidden");

window.addEventListener("paste", (e) => {
  const imgs = [...(e.clipboardData?.items || [])]
    .filter((i) => i.type.startsWith("image/"))
    .map((i, idx) => {
      const b = i.getAsFile();
      return b
        ? new File([b], `paste-${Date.now()}-${idx}.png`, {
            type: b.type || "image/png",
          })
        : null;
    })
    .filter(Boolean);
  if (!imgs.length) return;
  e.preventDefault();
  uploadToVault(imgs);
});

updateSpeakToggle();
if (!speechSupported()) {
  btnMic.title = "Voice input not supported in this browser";
  btnMic.classList.add("opacity-50");
}

addAssistant(
  "Ask me by typing or tapping the mic. Upload screenshots anytime — they go into your vault, and I’ll show the court PDF here in chat when you want it.",
);
refreshVault().catch(() => {});
