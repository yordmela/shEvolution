import type {
  CustodyEntry,
  EvidenceMetadata,
  EvidenceSource,
} from '@biruh-enat/shared';

export interface EvidenceRepository {
  list(): Promise<EvidenceMetadata[]>;
  get(id: string): Promise<EvidenceMetadata | undefined>;
  history(id: string): Promise<CustodyEntry[]>;
}

export interface MockEvidenceRepositoryOptions {
  custody?: CustodyEntry[];
  evidence?: EvidenceMetadata[];
  fail?: boolean;
  latencyMs?: number;
}

const DEMO_HASH_A = 'a'.repeat(64);
const DEMO_HASH_B = 'b'.repeat(64);
const DEMO_HASH_C = 'c'.repeat(64);

export const MOCK_EVIDENCE: EvidenceMetadata[] = [
  {
    id: 'ev_demo_001',
    fileName: 'daily-note-01.png',
    mime: 'image/png',
    sha256: DEMO_HASH_A,
    chainHash: DEMO_HASH_B,
    deviceTime: '2026-12-05T07:40:00+03:00',
    receivedAt: '2026-12-05T04:41:10Z',
    sizeBytes: 48231,
    source: 'screenshot',
  },
  {
    id: 'ev_demo_002',
    fileName: 'daily-note-02.jpg',
    mime: 'image/jpeg',
    sha256: DEMO_HASH_C,
    chainHash: DEMO_HASH_A,
    deviceTime: '2026-12-05T08:15:00+03:00',
    receivedAt: '2026-12-05T05:16:22Z',
    sizeBytes: 73104,
    source: 'upload',
  },
];

export const MOCK_CUSTODY: CustodyEntry[] = [
  {
    id: 'custody_demo_001',
    userId: 'demo-user',
    evidenceId: 'ev_demo_001',
    action: 'added',
    actor: 'user',
    ts: '2026-12-05T04:41:10Z',
    prevHash: '',
    entryHash: DEMO_HASH_B,
  },
  {
    id: 'custody_demo_002',
    userId: 'demo-user',
    evidenceId: 'ev_demo_002',
    action: 'added',
    actor: 'user',
    ts: '2026-12-05T05:16:22Z',
    prevHash: DEMO_HASH_B,
    entryHash: DEMO_HASH_A,
  },
  {
    id: 'custody_demo_003',
    userId: 'demo-user',
    evidenceId: 'ev_demo_001',
    action: 'viewed',
    actor: 'user',
    ts: '2026-12-05T05:20:00Z',
    prevHash: DEMO_HASH_A,
    entryHash: DEMO_HASH_C,
  },
];

function cloneEvidence(items: EvidenceMetadata[]) {
  return items.map((item) => ({ ...item }));
}

function cloneCustody(entries: CustodyEntry[]) {
  return entries.map((entry) => ({ ...entry }));
}

export function createMockEvidenceRepository(
  options: MockEvidenceRepositoryOptions = {},
): EvidenceRepository {
  const evidence = options.evidence ?? MOCK_EVIDENCE;
  const custody = options.custody ?? MOCK_CUSTODY;
  const latencyMs = options.latencyMs ?? 180;

  async function read<T>(value: T): Promise<T> {
    await new Promise<void>((resolve) => window.setTimeout(resolve, latencyMs));
    if (options.fail) throw new Error('The demo evidence repository is unavailable.');
    return value;
  }

  return {
    async list() {
      return read(cloneEvidence(evidence));
    },
    async get(id) {
      const item = evidence.find((candidate) => candidate.id === id);
      return read(item ? { ...item } : undefined);
    },
    async history(id) {
      return read(cloneCustody(custody.filter((entry) => entry.evidenceId === id)));
    },
  };
}

export const evidenceRepository = createMockEvidenceRepository();

export const EVIDENCE_SOURCE_LABELS: Record<EvidenceSource, string> = {
  upload: 'Upload',
  screenshot: 'Screenshot',
  recording: 'Recording',
  export: 'Export',
};
