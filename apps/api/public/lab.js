import { encryptFile, decryptToBytes } from "./vault-crypto.js";
import { buildEvidencePdf } from "./vault-pdf.js";

const chatLog = document.getElementById("chatLog");
const chatInput = document.getElementById("chatInput");
const lang = document.getElementById("lang");
const shotFiles = document.getElementById("shotFiles");
const shotPreview = document.getElementById("shotPreview");
const shotConsent = document.getElementById("shotConsent");
const btnRunAll = document.getElementById("btnRunAll");
const btnClearShots = document.getElementById("btnClearShots");
const scanOut = document.getElementById("scanOut");
const dropZone = document.getElementById("dropZone");
const vaultPass = document.getElementById("vaultPass");
const vaultNotes = document.getElementById("vaultNotes");
const vaultList = document.getElementById("vaultList");
const statusLine = document.getElementById("statusLine");
const btnRefreshVault = document.getElementById("btnRefreshVault");
const btnBuildPack = document.getElementById("btnBuildPack");

/** @type {{ role: string, content: string }[]} */
const history = [];
/** @type {{ id: string, file: File, url: string }[]} */
let shots = [];
/** @type {any[]} */
let vaultItems = [];

const MAX_SHOTS = 30;
const MAX_BYTES = 10 * 1024 * 1024;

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
}

function setStatus(msg) {
  statusLine.textContent = msg || "";
}

function syncButtons() {
  const ready = shots.length > 0 && shotConsent.checked;
  btnRunAll.disabled = !ready;
  btnClearShots.disabled = shots.length === 0;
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
  syncButtons();
}

function addShotFiles(fileList) {
  const incoming = [...fileList].filter((f) => f.type.startsWith("image/"));
  for (const file of incoming) {
    if (shots.length >= MAX_SHOTS) {
      addBubble("assistant", `Max ${MAX_SHOTS} screenshots per batch.`);
      break;
    }
    if (file.size > MAX_BYTES) {
      addBubble("assistant", `"${file.name}" is over 10 MB — skipped.`);
      continue;
    }
    shots.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      file,
      url: URL.createObjectURL(file),
    });
  }
  renderShots();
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

async function sendChat(presetText) {
  const text = (presetText ?? chatInput.value).trim();
  if (!text) return;
  addBubble("user", text);
  history.push({ role: "user", content: text });
  if (!presetText) chatInput.value = "";
  const thinking = document.createElement("div");
  thinking.className = "bubble assistant";
  thinking.textContent = "Thinking…";
  chatLog.appendChild(thinking);

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        lang: lang.value,
        messages: history.slice(-12),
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
    thinking.textContent = err instanceof Error ? err.message : "Chat failed";
  }
}

async function refreshVault() {
  const data = await fetch("/api/evidence").then((r) => r.json());
  vaultItems = data.items || [];
  vaultList.innerHTML = "";
  if (!vaultItems.length) {
    vaultList.innerHTML = '<p class="muted tiny">Vault empty until you run the protect flow.</p>';
    btnBuildPack.disabled = true;
    return;
  }
  for (const item of vaultItems) {
    const row = document.createElement("label");
    row.className = "vault-item";
    row.innerHTML = `
      <input type="checkbox" class="vault-check" value="${item.id}" checked />
      <div>
        <strong>${item.fileName}</strong><br/>
        <span class="muted">${item.receivedAt}</span><br/>
        <code>${item.sha256.slice(0, 24)}…</code>
      </div>`;
    vaultList.appendChild(row);
  }
  btnBuildPack.disabled = false;
}

async function buildPack(idsOptional) {
  const pass = vaultPass.value;
  if (!pass) {
    addBubble("assistant", "Enter your vault passphrase to decrypt and build the PDF.");
    vaultPass.focus();
    return null;
  }
  const ids =
    idsOptional ||
    [...document.querySelectorAll(".vault-check:checked")].map((el) => el.value);
  if (!ids.length) {
    addBubble("assistant", "No vault items selected.");
    return null;
  }

  setStatus("Decrypting locally + AI summary (metadata only)…");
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
      userNotes: vaultNotes.value.trim(),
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
  setStatus("Building PDF on this device…");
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
  setStatus("Evidence PDF downloaded.");
  return { ids, summary };
}

/** One-button flow: scan → vault encrypt → PDF pack → assistant brief */
async function runFullFlow() {
  if (!shots.length || !shotConsent.checked) return;
  const pass = vaultPass.value;
  if (!pass || pass.length < 6) {
    addBubble(
      "assistant",
      "Set a vault passphrase (6+ characters) first — it stays on your device and unlocks the PDF later.",
    );
    vaultPass.focus();
    return;
  }

  btnRunAll.disabled = true;
  scanOut.hidden = false;
  const scanResults = [];
  const savedIds = [];

  try {
    addBubble(
      "assistant",
      `Starting full protect flow on ${shots.length} screenshot(s): scan → encrypt → evidence PDF.`,
    );

    // 1) Scan
    for (let i = 0; i < shots.length; i++) {
      const shot = shots[i];
      setStatus(`Scanning ${i + 1}/${shots.length}: ${shot.file.name}`);
      const fd = new FormData();
      fd.append("evidenceId", `shot-${Date.now()}-${i}`);
      fd.append("plaintextUpload", shot.file, shot.file.name);
      const { jobId, error } = await fetch("/api/media/scan", {
        method: "POST",
        body: fd,
      }).then((r) => r.json());
      if (error) throw new Error(error);
      const result = await pollJob(jobId);
      scanResults.push({
        fileName: shot.file.name,
        moderation: result?.moderation,
      });
    }

    // 2) Encrypt + vault
    for (const shot of shots) {
      setStatus(`Encrypting ${shot.file.name}…`);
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

    await refreshVault();

    // 3) PDF pack
    const pack = await buildPack(savedIds);

    scanOut.textContent = JSON.stringify(
      { scans: scanResults, vaultIds: savedIds, summary: pack?.summary },
      null,
      2,
    );

    const flagged = scanResults.filter((r) => r.moderation?.flagged).length;
    const note = vaultNotes.value.trim();
    await sendChat(
      [
        `I just ran the full protect flow on ${shots.length} screenshot(s).`,
        note ? `My note: ${note}` : "",
        `Scan flagged count: ${flagged}.`,
        "They are in my encrypted vault and I downloaded an evidence PDF.",
        flagged
          ? "If anything looked intimate/non-consensual, remind me about StopNCII (/ncii/)."
          : "",
        "Briefly tell me what I should do next, calmly.",
      ]
        .filter(Boolean)
        .join("\n"),
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Flow failed";
    setStatus(msg);
    scanOut.textContent = msg;
    addBubble(
      "assistant",
      msg.includes("OperationError") || msg.toLowerCase().includes("decrypt")
        ? "Something failed decrypting — use the same passphrase you set for this vault."
        : msg,
    );
  } finally {
    syncButtons();
  }
}

function clearShots() {
  for (const s of shots) URL.revokeObjectURL(s.url);
  shots = [];
  shotFiles.value = "";
  renderShots();
  scanOut.hidden = true;
  scanOut.textContent = "";
  setStatus("");
}

shotFiles.addEventListener("change", () => {
  if (shotFiles.files?.length) addShotFiles(shotFiles.files);
  shotFiles.value = "";
});
shotConsent.addEventListener("change", syncButtons);

["dragenter", "dragover"].forEach((ev) => {
  dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropZone.classList.add("drag");
  });
});
["dragleave", "drop"].forEach((ev) => {
  dropZone.addEventListener(ev, (e) => {
    e.preventDefault();
    dropZone.classList.remove("drag");
  });
});
dropZone.addEventListener("drop", (e) => {
  const files = e.dataTransfer?.files;
  if (files?.length) addShotFiles(files);
});

window.addEventListener("paste", (e) => {
  const items = [...(e.clipboardData?.items || [])];
  const imageItems = items.filter((i) => i.type.startsWith("image/"));
  if (!imageItems.length) return;
  const files = imageItems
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
    addBubble(
      "assistant",
      `Got ${files.length} pasted screenshot(s). Check consent, set your passphrase, then tap Run full protect flow.`,
    );
  }
});

document.getElementById("btnChat").addEventListener("click", () => sendChat());
chatInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") sendChat();
});
btnRunAll.addEventListener("click", runFullFlow);
btnClearShots.addEventListener("click", clearShots);
btnRefreshVault.addEventListener("click", () => refreshVault());
btnBuildPack.addEventListener("click", () =>
  buildPack().then((r) => {
    if (r) addBubble("assistant", "PDF rebuilt and downloaded from your vault selection.");
  }),
);

refreshVault().catch(() => {});
addBubble(
  "assistant",
  "I'm your personal aide in one place. Chat with me on the left; on the right, add screenshots and tap Run full protect flow — I'll scan, encrypt, and build your evidence PDF together.",
);
