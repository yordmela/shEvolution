import { createHash, randomUUID } from "node:crypto";

export type CustodyAction =
  | "added"
  | "viewed"
  | "exported"
  | "shared"
  | "scanned";

export type EvidenceItem = {
  id: string;
  userId: string;
  sha256: string;
  mime: string;
  sizeBytes: number;
  source: "upload" | "screenshot" | "recording" | "export";
  deviceTime?: string;
  receivedAt: string;
  saltB64: string;
  ivB64: string;
  /** Client-encrypted blob only — server never has passphrase. */
  ciphertextB64: string;
  fileName: string;
};

export type CustodyEntry = {
  id: string;
  userId: string;
  evidenceId: string;
  action: CustodyAction;
  actor: string;
  ts: string;
  prevHash: string;
  entryHash: string;
};

const items = new Map<string, EvidenceItem>();
const custody: CustodyEntry[] = [];

function sha256Hex(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

function latestCustodyHash(userId: string): string {
  for (let i = custody.length - 1; i >= 0; i--) {
    if (custody[i]!.userId === userId) return custody[i]!.entryHash;
  }
  return "";
}

export function appendCustody(input: {
  userId: string;
  evidenceId: string;
  action: CustodyAction;
  actor?: string;
  evidenceSha256: string;
}): CustodyEntry {
  const prevHash = latestCustodyHash(input.userId);
  const ts = new Date().toISOString();
  const entryHash = sha256Hex(
    `${prevHash}|${input.evidenceSha256}|${input.action}|${ts}`,
  );
  const entry: CustodyEntry = {
    id: randomUUID(),
    userId: input.userId,
    evidenceId: input.evidenceId,
    action: input.action,
    actor: input.actor || "user",
    ts,
    prevHash,
    entryHash,
  };
  custody.push(entry);
  return entry;
}

export function addEvidenceItem(input: {
  userId?: string;
  sha256: string;
  mime: string;
  sizeBytes: number;
  source?: EvidenceItem["source"];
  deviceTime?: string;
  saltB64: string;
  ivB64: string;
  ciphertextB64: string;
  fileName: string;
}): { item: EvidenceItem; custody: CustodyEntry } {
  const sha256 = input.sha256.toLowerCase().replace(/^0x/, "");
  if (!/^[a-f0-9]{64}$/.test(sha256)) {
    throw new Error("sha256 must be 64-char hex");
  }
  if (!input.saltB64 || !input.ivB64 || !input.ciphertextB64) {
    throw new Error("salt, iv, and ciphertext are required");
  }

  const userId = input.userId || "demo-user";
  const item: EvidenceItem = {
    id: `ev_${Date.now().toString(36)}_${randomUUID().slice(0, 8)}`,
    userId,
    sha256,
    mime: input.mime,
    sizeBytes: input.sizeBytes,
    source: input.source || "screenshot",
    deviceTime: input.deviceTime,
    receivedAt: new Date().toISOString(),
    saltB64: input.saltB64,
    ivB64: input.ivB64,
    ciphertextB64: input.ciphertextB64,
    fileName: input.fileName || "evidence.bin",
  };
  items.set(item.id, item);
  const entry = appendCustody({
    userId,
    evidenceId: item.id,
    action: "added",
    evidenceSha256: sha256,
  });
  return { item, custody: entry };
}

export function listEvidence(userId = "demo-user") {
  return [...items.values()]
    .filter((i) => i.userId === userId)
    .map(
      ({
        ciphertextB64: _c,
        saltB64: _s,
        ivB64: _i,
        ...meta
      }) => meta,
    )
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

export function getEvidence(id: string): EvidenceItem | undefined {
  return items.get(id);
}

export function publicEvidenceMeta(item: EvidenceItem) {
  const { ciphertextB64: _, ...meta } = item;
  return meta;
}

export function listCustody(userId = "demo-user", evidenceId?: string) {
  return custody.filter(
    (c) =>
      c.userId === userId &&
      (!evidenceId || c.evidenceId === evidenceId),
  );
}

export function markExported(itemIds: string[], userId = "demo-user") {
  const entries: CustodyEntry[] = [];
  for (const id of itemIds) {
    const item = items.get(id);
    if (!item || item.userId !== userId) continue;
    entries.push(
      appendCustody({
        userId,
        evidenceId: id,
        action: "exported",
        evidenceSha256: item.sha256,
      }),
    );
  }
  return entries;
}
