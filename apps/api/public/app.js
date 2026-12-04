import { encryptFile, decryptToBytes } from "./vault-crypto.js";
import { buildEvidencePdf } from "./vault-pdf.js";

const chatLog = document.getElementById("chatLog");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const lang = document.getElementById("lang");
const shotFiles = document.getElementById("shotFiles");
const shotPreview = document.getElementById("shotPreview");
const shotConsent = document.getElementById("shotConsent");
const vaultPass = document.getElementById("vaultPass");
const btnProtect = document.getElementById("btnProtect");
const statusLine = document.getElementById("statusLine");

const history = [];
let shots = [];
let vaultItems = [];
/** Keep one live vault card in the thread and refresh it */
let vaultCardEl = null;

const MAX_SHOTS = 30;
const MAX_BYTES = 10 * 1024 * 1024;

function setStatus(msg) {
  statusLine.textContent = msg || "";
}

function addBubble(role, text, extraHtml = "") {
  const div = document.createElement("div");
  div.className = `bubble ${role}`;
  div.textContent = text;
  if (extraHtml) {
    const extra = document.createElement("div");
    extra.className = "citations";
    extra.innerHTML = extraHtml;
    div.appendChild(extra);
  }
  chatLog.appendChild(div);
  chatLog.scrollTop = chatLog.scrollHeight;
  return div;
}

function syncProtect() {
  btnProtect.disabled = !(shots.length && shotConsent.checked);
  shotPreview.hidden = shots.length === 0;
}

function renderShots() {
  shotPreview.innerHTML = "";
  for (const shot of shots) {
    const fig = document.createElement("figure");
    const img = document.createElement("img");
    img.src = shot.url;
    img.alt = shot.file.name;
    const rm = document.createElement("button");
    rm.type = "button";
    rm.textContent = "×";
    rm.addEventListener("click", () => {
      URL.revokeObjectURL(shot.url);
      shots = shots.filter((s) => s.id !== shot.id);
      renderShots();
    });
    fig.appendChild(img);
    fig.appendChild(rm);
    shotPreview.appendChild(fig);
  }
  syncProtect();
}

function addShotFiles(fileList) {
  const incoming = [...fileList].filter((f) => f.type.startsWith("image/"));
  let added = 0;
  for (const file of incoming) {
    if (shots.length >= MAX_SHOTS) break;
    if (file.size > MAX_BYTES) continue;
    shots.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      file,
      url: URL.createObjectURL(file),
    });
    added++;
  }
  renderShots();
  if (added) {
    addBubble(
      "system",
      `${shots.length} screenshot(s) attached · check Consent → Protect to save into evidence`,
    );
  }
}

async function pollJob(jobId) {
  for (let i = 0; i < 50; i++) {
    await new Promise((r) => setTimeout(r, 400));
    const job = await fetch(`/api/jobs/${jobId}`).then((r) => r.json());
    if (job.status === "done") return job.result;
    if (job.status === "failed") throw new Error(job.error || "job failed");
    setStatus(`Working… ${job.status}`);
  }
  throw new Error("Timed out");
}

function ensureVaultCard() {
  if (vaultCardEl && document.body.contains(vaultCardEl)) return vaultCardEl;
  vaultCardEl = document.createElement("div");
  vaultCardEl.className = "vault-card";
  vaultCardEl.innerHTML = `
    <h3>Evidence vault</h3>
    <p class="lead">Encrypted in this chat flow. Passphrase never leaves your device.</p>
    <input id="vaultNotes" class="notes-inline" type="text" placeholder="Optional note for the PDF summary" />
    <div class="vault-list" id="vaultList"></div>
    <div class="vault-actions">
      <button type="button" class="ghost" id="btnRefreshVault">Refresh</button>
      <button type="button" class="protect" id="btnBuildPack" disabled>Build evidence PDF</button>
    </div>
    <p class="hint" id="evidenceStatus"></p>
  `;
  chatLog.appendChild(vaultCardEl);
  vaultCardEl
    .querySelector("#btnRefreshVault")
    .addEventListener("click", () => refreshVault());
  vaultCardEl
    .querySelector("#btnBuildPack")
    .addEventListener("click", () => rebuildPdfFromCard());
  chatLog.scrollTop = chatLog.scrollHeight;
  return vaultCardEl;
}

async function refreshVault({ announce = false } = {}) {
  const card = ensureVaultCard();
  const list = card.querySelector("#vaultList");
  const btnBuild = card.querySelector("#btnBuildPack");
  const status = card.querySelector("#evidenceStatus");

  const data = await fetch("/api/evidence").then((r) => r.json());
  vaultItems = data.items || [];
  list.innerHTML = "";

  if (!vaultItems.length) {
    list.innerHTML =
      '<p class="lead" style="margin:0">Empty — attach screenshots and tap Protect.</p>';
    btnBuild.disabled = true;
  } else {
    for (const item of vaultItems) {
      const row = document.createElement("label");
      row.className = "vault-item";
      row.innerHTML = `
        <input type="checkbox" class="vault-check" value="${item.id}" checked />
        <div>
          <strong>${item.fileName}</strong><br/>
          <span class="lead" style="margin:0">${item.receivedAt}</span><br/>
          <code>${item.sha256.slice(0, 28)}…</code>
        </div>`;
      list.appendChild(row);
    }
    btnBuild.disabled = false;
  }

  if (announce) {
    addBubble(
      "assistant",
      vaultItems.length
        ? `Your evidence vault has ${vaultItems.length} item(s) in this chat. Select what you need and tap Build evidence PDF on the card.`
        : "Your evidence vault is empty. Attach screenshots below, check Consent, set a passphrase, and tap Protect — I'll put them on the vault card here in our chat.",
    );
  }
  status.textContent = vaultItems.length
    ? `${vaultItems.length} encrypted item(s)`
    : "";
  chatLog.scrollTop = chatLog.scrollHeight;
}

async function buildPack(ids, pass, notes) {
  const decrypted = [];
  for (const id of ids) {
    const blob = await fetch(`/api/evidence/${id}/blob`).then((r) => r.json());
    if (blob.error) throw new Error(blob.error);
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
  }

  const summary = await fetch("/api/evidence/summary", {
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
  if (summary.error) throw new Error(summary.error);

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
  });

  const file = new Blob([pdfBytes], { type: "application/pdf" });
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = `evidence-pack-${Date.now()}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
  return summary;
}

async function rebuildPdfFromCard() {
  const pass = vaultPass.value;
  const card = ensureVaultCard();
  const status = card.querySelector("#evidenceStatus");
  const notes = card.querySelector("#vaultNotes")?.value?.trim() || "";
  if (!pass) {
    status.textContent = "Enter your vault passphrase below first.";
    vaultPass.focus();
    return;
  }
  const ids = [...card.querySelectorAll(".vault-check:checked")].map(
    (el) => el.value,
  );
  if (!ids.length) {
    status.textContent = "Select at least one item.";
    return;
  }
  try {
    status.textContent = "Building PDF in this chat…";
    await buildPack(ids, pass, notes);
    status.textContent = "PDF downloaded.";
    addBubble(
      "assistant",
      "Evidence PDF is ready. It includes hashes, custody chain, and your screenshots. Want help with what to do next?",
    );
  } catch (err) {
    status.textContent = err instanceof Error ? err.message : "Build failed";
  }
}

function isEvidenceIntent(text) {
  const t = text.toLowerCase();
  return (
    t.includes("evidence") ||
    t.includes("vault") ||
    t.includes("pdf") ||
    t.includes("court") ||
    t.includes("pack") ||
    t.includes("custody")
  );
}

async function sendChat(textIn) {
  const text = (textIn ?? chatInput.value).trim();
  if (!text) return;
  addBubble("user", text);
  history.push({ role: "user", content: text });
  if (!textIn) chatInput.value = "";

  if (isEvidenceIntent(text)) {
    await refreshVault({ announce: true });
  }

  const thinking = document.createElement("div");
  thinking.className = "bubble assistant";
  thinking.textContent = "…";
  chatLog.appendChild(thinking);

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
            content: `[Context: evidence vault currently has ${vaultItems.length} encrypted item(s). Protect flow scans, encrypts, and can build a PDF from the vault card in this chat.]`,
          },
        ],
      }),
    }).then((r) => r.json());
    thinking.remove();
    if (res.error) {
      addBubble("assistant", res.error);
      return;
    }
    const reply = res.reply || "(empty)";
    history.push({ role: "assistant", content: reply });
    const cites = (res.citations || [])
      .map((c) => `${c.instrument} Art. ${c.article}`)
      .join(" · ");
    addBubble("assistant", reply, cites);
  } catch (err) {
    thinking.textContent = err instanceof Error ? err.message : "Failed";
  }
}

async function protectFlow() {
  if (!shots.length || !shotConsent.checked) return;
  const pass = vaultPass.value;
  if (!pass || pass.length < 6) {
    addBubble(
      "assistant",
      "Set a vault passphrase under the chat (6+ characters). It stays on this device and unlocks your evidence PDF.",
    );
    vaultPass.focus();
    return;
  }

  btnProtect.disabled = true;
  const savedIds = [];
  let flagged = 0;

  try {
    addBubble("system", "Protect running in chat — scan → encrypt → vault → PDF");
    ensureVaultCard();

    for (let i = 0; i < shots.length; i++) {
      const shot = shots[i];
      setStatus(`Scanning ${i + 1}/${shots.length}`);
      const fd = new FormData();
      fd.append("evidenceId", `shot-${Date.now()}-${i}`);
      fd.append("plaintextUpload", shot.file, shot.file.name);
      const { jobId, error } = await fetch("/api/media/scan", {
        method: "POST",
        body: fd,
      }).then((r) => r.json());
      if (error) throw new Error(error);
      const result = await pollJob(jobId);
      if (result?.moderation?.flagged) flagged++;
    }

    for (const shot of shots) {
      setStatus(`Encrypting ${shot.file.name}`);
      const enc = await encryptFile(shot.file, pass);
      const fd = new FormData();
      fd.append("sha256", enc.sha256);
      fd.append("mime", enc.mime);
      fd.append("sizeBytes", String(enc.sizeBytes));
      fd.append("salt", enc.saltB64);
      fd.append("iv", enc.ivB64);
      fd.append("fileName", enc.fileName);
      fd.append("source", "screenshot");
      fd.append("deviceTime", new Date(shot.file.lastModified).toISOString());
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

    const notes =
      ensureVaultCard().querySelector("#vaultNotes")?.value?.trim() || "";
    setStatus("Building evidence PDF…");
    await buildPack(savedIds, pass, notes);
    setStatus("Done — PDF downloaded");
    await refreshVault();

    for (const s of shots) URL.revokeObjectURL(s.url);
    shots = [];
    renderShots();

    await sendChat(
      [
        `I just protected ${savedIds.length} screenshot(s) into the evidence vault in this chat and downloaded a PDF.`,
        `Scan flagged: ${flagged}.`,
        "Confirm what’s in my vault card and tell me the next safe step.",
      ].join(" "),
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Protect failed";
    setStatus(msg);
    addBubble("assistant", msg);
  } finally {
    syncProtect();
  }
}

shotFiles.addEventListener("change", () => {
  if (shotFiles.files?.length) addShotFiles(shotFiles.files);
  shotFiles.value = "";
});
shotConsent.addEventListener("change", syncProtect);

chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendChat();
});
btnProtect.addEventListener("click", protectFlow);

window.addEventListener("paste", (e) => {
  const items = [...(e.clipboardData?.items || [])];
  const imgs = items.filter((i) => i.type.startsWith("image/"));
  if (!imgs.length) return;
  const files = imgs
    .map((i, idx) => {
      const blob = i.getAsFile();
      if (!blob) return null;
      return new File([blob], `paste-${Date.now()}-${idx}.png`, {
        type: blob.type || "image/png",
      });
    })
    .filter(Boolean);
  if (files.length) {
    e.preventDefault();
    addShotFiles(files);
  }
});

addBubble(
  "assistant",
  "I'm your aide in this chat. Attach screenshots with ＋, then Protect — evidence lands as a vault card right here in the conversation. You can also type “show my evidence”.",
);
refreshVault().catch(() => {});
