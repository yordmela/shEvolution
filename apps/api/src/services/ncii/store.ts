export type NciiStatus =
  | "draft"
  | "consented"
  | "handed_off_stopncii"
  | "submitted_by_user"
  | "monitoring"
  | "closed";

export type NciiOccurrence = {
  id: string;
  platformUrl: string;
  platform?: string;
  notedAt: string;
  evidencePackId: string;
  reportStatus: "prepared" | "user_submitted" | "unknown";
};

export type NciiCase = {
  id: string;
  createdAt: string;
  updatedAt: string;
  /** SHA-256 of file bytes — computed on device; server never needs the media. */
  sha256: string;
  mime: string;
  sizeBytes: number;
  fileName: string;
  /** Optional public post she already found. */
  knownPublicUrl?: string;
  consentAt?: string;
  consentVersion: string;
  status: NciiStatus;
  stopNciiUrl: string;
  occurrences: NciiOccurrence[];
  notes?: string;
};

const CONSENT_VERSION = "stopncii-handoff-v1";
const STOPNCII_URL = "https://stopncii.org/";

const cases = new Map<string, NciiCase>();

function id(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createNciiCase(input: {
  sha256: string;
  mime: string;
  sizeBytes: number;
  fileName: string;
  knownPublicUrl?: string;
  notes?: string;
}): NciiCase {
  const sha256 = input.sha256.toLowerCase().replace(/^0x/, "");
  if (!/^[a-f0-9]{64}$/.test(sha256)) {
    throw new Error("sha256 must be a 64-char hex digest (computed on device)");
  }

  const now = new Date().toISOString();
  const record: NciiCase = {
    id: id("ncii"),
    createdAt: now,
    updatedAt: now,
    sha256,
    mime: input.mime,
    sizeBytes: input.sizeBytes,
    fileName: input.fileName,
    knownPublicUrl: input.knownPublicUrl,
    consentVersion: CONSENT_VERSION,
    status: "draft",
    stopNciiUrl: STOPNCII_URL,
    occurrences: [],
    notes: input.notes,
  };

  if (input.knownPublicUrl) {
    record.occurrences.push(makeOccurrence(input.knownPublicUrl, record.id));
  }

  cases.set(record.id, record);
  return record;
}

function makeOccurrence(platformUrl: string, caseId: string): NciiOccurrence {
  return {
    id: id("occ"),
    platformUrl,
    platform: guessPlatform(platformUrl),
    notedAt: new Date().toISOString(),
    evidencePackId: `pack_${caseId}_${Date.now().toString(36)}`,
    reportStatus: "prepared",
  };
}

function guessPlatform(url: string): string | undefined {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("instagram") || host.includes("facebook")) return "Meta";
    if (host.includes("tiktok")) return "TikTok";
    if (host.includes("x.com") || host.includes("twitter")) return "X";
    if (host.includes("t.me") || host.includes("telegram")) return "Telegram";
    if (host.includes("reddit")) return "Reddit";
    if (host.includes("snap")) return "Snapchat";
  } catch {
    /* ignore */
  }
  return undefined;
}

export function getNciiCase(caseId: string): NciiCase | undefined {
  return cases.get(caseId);
}

export function updateNciiCase(
  caseId: string,
  patch: Partial<NciiCase>,
): NciiCase {
  const cur = cases.get(caseId);
  if (!cur) throw new Error("NCII case not found");
  const next = { ...cur, ...patch, updatedAt: new Date().toISOString() };
  cases.set(caseId, next);
  return next;
}

export function consentNciiCase(caseId: string): NciiCase {
  return updateNciiCase(caseId, {
    status: "consented",
    consentAt: new Date().toISOString(),
  });
}

export function markHandedOff(caseId: string): NciiCase {
  const cur = getNciiCase(caseId);
  if (!cur) throw new Error("NCII case not found");
  if (!cur.consentAt) throw new Error("Consent required before StopNCII handoff");
  return updateNciiCase(caseId, { status: "handed_off_stopncii" });
}

export function markUserSubmitted(caseId: string): NciiCase {
  return updateNciiCase(caseId, { status: "submitted_by_user" });
}

export function addOccurrence(caseId: string, platformUrl: string): NciiCase {
  const cur = getNciiCase(caseId);
  if (!cur) throw new Error("NCII case not found");
  const occ = makeOccurrence(platformUrl, caseId);
  return updateNciiCase(caseId, {
    status: cur.status === "draft" ? cur.status : "monitoring",
    occurrences: [...cur.occurrences, occ],
  });
}

export function buildEvidencePack(caseId: string, occurrenceId?: string) {
  const c = getNciiCase(caseId);
  if (!c) throw new Error("NCII case not found");
  const occs = occurrenceId
    ? c.occurrences.filter((o) => o.id === occurrenceId)
    : c.occurrences;

  return {
    caseId: c.id,
    generatedAt: new Date().toISOString(),
    fingerprint: {
      algorithm: "SHA-256",
      value: c.sha256,
      note: "Computed on device; original media was not uploaded for StopNCII.",
    },
    mediaMeta: {
      mime: c.mime,
      sizeBytes: c.sizeBytes,
      fileName: c.fileName,
    },
    consent: {
      version: c.consentVersion,
      consentedAt: c.consentAt ?? null,
    },
    stopNcii: {
      url: c.stopNciiUrl,
      status: c.status,
    },
    occurrences: occs.map((o) => ({
      occurrenceId: o.id,
      evidencePackId: o.evidencePackId,
      platform: o.platform,
      platformUrl: o.platformUrl,
      notedAt: o.notedAt,
      reportStatus: o.reportStatus,
    })),
    nextSteps: nextSteps(c),
  };
}

export function nextSteps(c: NciiCase): string[] {
  const steps: string[] = [];
  if (!c.consentAt) {
    steps.push("Confirm consent to create a fingerprint and use StopNCII.");
  }
  if (c.consentAt && c.status !== "submitted_by_user" && c.status !== "monitoring") {
    steps.push("Open StopNCII and submit the hash using their on-site tool (you stay in control).");
    steps.push("Keep this case ID to track copies you find later.");
  }
  steps.push("If you find a public link, add it here — we prepare a separate evidence pack.");
  steps.push("Use Google Search NCII removal if the content appears in Google results.");
  steps.push("For help in Ethiopia, contact EWLA (ewla-et.org) or toll-free 7711.");
  if (c.occurrences.length) {
    steps.push("Open each platform’s official report form with the pre-filled text from takedown channels.");
  }
  return steps;
}

export function publicCase(c: NciiCase) {
  return {
    id: c.id,
    status: c.status,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    sha256: c.sha256,
    mime: c.mime,
    sizeBytes: c.sizeBytes,
    fileName: c.fileName,
    knownPublicUrl: c.knownPublicUrl,
    consentAt: c.consentAt,
    stopNciiUrl: c.stopNciiUrl,
    occurrences: c.occurrences,
    nextSteps: nextSteps(c),
  };
}
