const API = "/api";

const els = {
  file: document.getElementById("file"),
  hashStatus: document.getElementById("hashStatus"),
  hashOut: document.getElementById("hashOut"),
  publicUrl: document.getElementById("publicUrl"),
  consent: document.getElementById("consent"),
  btnCreate: document.getElementById("btnCreate"),
  stepCase: document.getElementById("step-case"),
  stepOcc: document.getElementById("step-occ"),
  caseId: document.getElementById("caseId"),
  caseStatus: document.getElementById("caseStatus"),
  nextSteps: document.getElementById("nextSteps"),
  btnHandoff: document.getElementById("btnHandoff"),
  btnSubmitted: document.getElementById("btnSubmitted"),
  occUrl: document.getElementById("occUrl"),
  btnOcc: document.getElementById("btnOcc"),
  occList: document.getElementById("occList"),
  packLink: document.getElementById("packLink"),
};

/** @type {{ sha256: string, mime: string, sizeBytes: number, fileName: string } | null} */
let fingerprint = null;
/** @type {string | null} */
let caseId = null;

async function sha256Hex(file) {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function syncCreateEnabled() {
  els.btnCreate.disabled = !(fingerprint && els.consent.checked);
}

els.file.addEventListener("change", async () => {
  const file = els.file.files?.[0];
  fingerprint = null;
  els.hashOut.hidden = true;
  els.hashStatus.hidden = false;
  syncCreateEnabled();
  if (!file) {
    els.hashStatus.textContent = "";
    return;
  }
  els.hashStatus.textContent = "Hashing on this device…";
  try {
    const sha256 = await sha256Hex(file);
    fingerprint = {
      sha256,
      mime: file.type || "application/octet-stream",
      sizeBytes: file.size,
      fileName: file.name,
    };
    els.hashStatus.textContent = "Fingerprint ready (file stays on your device).";
    els.hashOut.hidden = false;
    els.hashOut.textContent = `SHA-256\n${sha256}`;
    syncCreateEnabled();
  } catch (err) {
    els.hashStatus.textContent =
      err instanceof Error ? err.message : "Hash failed";
  }
});

els.consent.addEventListener("change", syncCreateEnabled);

function renderCase(c) {
  caseId = c.id;
  els.stepCase.hidden = false;
  els.stepOcc.hidden = false;
  els.caseId.textContent = c.id;
  els.caseStatus.textContent = c.status;
  els.nextSteps.innerHTML = "";
  for (const s of c.nextSteps || []) {
    const li = document.createElement("li");
    li.textContent = s;
    els.nextSteps.appendChild(li);
  }
  els.btnSubmitted.hidden = !(
    c.status === "handed_off_stopncii" || c.status === "consented"
  );
  els.occList.innerHTML = "";
  for (const o of c.occurrences || []) {
    const li = document.createElement("li");
    li.innerHTML = `<strong>${o.platform || "Link"}</strong> — <a href="${o.platformUrl}" target="_blank" rel="noopener">${o.platformUrl}</a><br/><span class="muted">Pack ${o.evidencePackId} · ${o.reportStatus}</span>`;
    els.occList.appendChild(li);
  }
  els.packLink.hidden = false;
  els.packLink.href = `${API}/ncii/cases/${c.id}/evidence-pack`;
  els.packLink.setAttribute("download", `${c.id}-evidence-pack.json`);
}

els.btnCreate.addEventListener("click", async () => {
  if (!fingerprint || !els.consent.checked) return;
  els.btnCreate.disabled = true;
  try {
    const created = await fetch(`${API}/ncii/cases`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...fingerprint,
        knownPublicUrl: els.publicUrl.value.trim() || undefined,
      }),
    }).then((r) => r.json());
    if (created.error) throw new Error(created.error);

    const consented = await fetch(`${API}/ncii/cases/${created.id}/consent`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ consent: true }),
    }).then((r) => r.json());
    if (consented.error) throw new Error(consented.error);
    renderCase(consented);
  } catch (err) {
    alert(err instanceof Error ? err.message : "Could not create case");
  } finally {
    syncCreateEnabled();
  }
});

els.btnHandoff.addEventListener("click", async () => {
  if (!caseId) return;
  const res = await fetch(`${API}/ncii/cases/${caseId}/handoff`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).then((r) => r.json());
  if (res.error) {
    alert(res.error);
    return;
  }
  renderCase(res.case);
  window.open(res.openUrl, "_blank", "noopener,noreferrer");
});

els.btnSubmitted.addEventListener("click", async () => {
  if (!caseId) return;
  const c = await fetch(`${API}/ncii/cases/${caseId}/submitted`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  }).then((r) => r.json());
  if (c.error) {
    alert(c.error);
    return;
  }
  renderCase(c);
});

els.btnOcc.addEventListener("click", async () => {
  if (!caseId) return;
  const platformUrl = els.occUrl.value.trim();
  if (!platformUrl) return;
  const res = await fetch(`${API}/ncii/cases/${caseId}/occurrences`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ platformUrl }),
  }).then((r) => r.json());
  if (res.error) {
    alert(res.error);
    return;
  }
  els.occUrl.value = "";
  renderCase(res.case);
});
