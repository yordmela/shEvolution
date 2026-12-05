/** Owner: Zeni — FE-11 / FE-12 · see docs/features/F2-evidence.md */
import { NavLink, Outlet } from 'react-router-dom';
import {
  EvidenceRoutes,
  type CustodyEntry,
  type EvidenceMetadata,
} from '@biruh-enat/shared';
import './evidence.css';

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

export function EvidencePage() {
  return (
    <section className="evidence-page">
      <header className="evidence-page__header">
        <div>
          <p className="evidence-page__eyebrow">Private space</p>
          <h1>Evidence Vault</h1>
          <p className="evidence-page__intro">
            Keep selected files encrypted on your device before they are saved.
          </p>
        </div>

        <nav className="evidence-page__nav" aria-label="Evidence vault">
          <NavLink to={EvidenceRoutes.root} end>
            Vault
          </NavLink>
          <NavLink to={EvidenceRoutes.add}>Add item</NavLink>
          <NavLink to={EvidenceRoutes.pack}>Make a pack</NavLink>
        </nav>
      </header>

      <div className="evidence-page__content">
        <Outlet />
      </div>
    </section>
  );
}
