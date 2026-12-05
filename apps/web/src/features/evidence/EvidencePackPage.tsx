import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EvidenceRoutes } from '@biruh-enat/shared';
import { MOCK_EVIDENCE } from './EvidencePage';

export function EvidencePackPage() {
  const [selectedIds, setSelectedIds] = useState(() => MOCK_EVIDENCE.map((item) => item.id));

  function toggleItem(id: string) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((itemId) => itemId !== id) : [...current, id],
    );
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-pack-title">
      <div className="evidence-section-heading">
        <div>
          <p className="evidence-page__eyebrow">FE-12 foundation</p>
          <h2 id="evidence-pack-title">Prepare a local pack</h2>
        </div>
        <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.root}>
          Back to vault
        </Link>
      </div>

      <div className="evidence-panel">
        <p className="evidence-panel__lead">
          Select synthetic demo items for the future browser-only PDF flow.
        </p>

        <div className="evidence-select-list">
          {MOCK_EVIDENCE.map((item) => (
            <label className="evidence-select-row" key={item.id}>
              <input
                type="checkbox"
                checked={selectedIds.includes(item.id)}
                onChange={() => toggleItem(item.id)}
              />
              <span>
                <strong>{item.fileName}</strong>
                <small>{item.mime} · SHA-256 {item.sha256.slice(0, 16)}…</small>
              </span>
            </label>
          ))}
        </div>

        <div className="evidence-pack-summary">
          <strong>{selectedIds.length} item(s) selected</strong>
          <span>Summary approval, local decryption, PDF.js preview, and download come next.</span>
        </div>

        <button className="evidence-button evidence-button--primary" type="button" disabled>
          Build PDF pack
        </button>
      </div>
    </section>
  );
}
