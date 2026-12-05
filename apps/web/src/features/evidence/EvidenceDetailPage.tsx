import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EvidenceRoutes, type EvidenceMetadata } from '@biruh-enat/shared';
import { EVIDENCE_SOURCE_LABELS, evidenceRepository } from './evidenceRepository';

export function EvidenceDetailPage() {
  const { id } = useParams();
  const [item, setItem] = useState<EvidenceMetadata>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);

    if (!id) {
      setLoading(false);
      setError(true);
      return () => {
        active = false;
      };
    }

    void evidenceRepository
      .get(id)
      .then((nextItem) => {
        if (active) setItem(nextItem);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <section className="evidence-state" role="status" aria-live="polite">
        <span className="evidence-state__mark" aria-hidden>
          …
        </span>
        <div>
          <h2>Loading item metadata…</h2>
          <p>No plaintext preview is opened automatically.</p>
        </div>
      </section>
    );
  }

  if (error || !item) {
    return (
      <section className="evidence-state evidence-state--error" role="alert">
        <span className="evidence-state__mark" aria-hidden>
          !
        </span>
        <div>
          <h2>Item not available</h2>
          <p>This synthetic demo item could not be loaded.</p>
          <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.root}>
            Return to vault
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-detail-title">
      <div className="evidence-section-heading">
        <div>
          <p className="evidence-page__eyebrow">Item details · metadata only</p>
          <h2 id="evidence-detail-title">{item.fileName}</h2>
        </div>
        <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.root}>
          Back to vault
        </Link>
      </div>

      <div className="evidence-panel">
        <div className="evidence-detail-privacy">
          <strong>Encrypted before upload</strong>
          <span>Plaintext stays on your device. This screen shows metadata and hashes only.</span>
        </div>

        <dl className="evidence-detail-grid">
          <div>
            <dt>Type</dt>
            <dd>{item.mime}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{EVIDENCE_SOURCE_LABELS[item.source]}</dd>
          </div>
          <div>
            <dt>Size</dt>
            <dd>{item.sizeBytes === undefined ? 'Not recorded' : `${item.sizeBytes} bytes`}</dd>
          </div>
          <div>
            <dt>Device time</dt>
            <dd>{item.deviceTime ?? 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Server time</dt>
            <dd>{item.receivedAt}</dd>
          </div>
          <div className="evidence-detail-grid__wide">
            <dt>SHA-256</dt>
            <dd className="evidence-meta__hash">{item.sha256}</dd>
          </div>
          <div className="evidence-detail-grid__wide">
            <dt>Chain hash</dt>
            <dd className="evidence-meta__hash">{item.chainHash ?? 'Not recorded'}</dd>
          </div>
        </dl>

        <div className="evidence-button-row">
          <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.history(item.id)}>
            View custody history
          </Link>
          <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.pack}>
            Add to pack
          </Link>
        </div>
      </div>
    </section>
  );
}
