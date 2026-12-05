import { Link, useParams } from 'react-router-dom';
import { EvidenceRoutes } from '@biruh-enat/shared';
import { MOCK_EVIDENCE } from './EvidencePage';

export function EvidenceDetailPage() {
  const { id } = useParams();
  const item = MOCK_EVIDENCE.find((candidate) => candidate.id === id);

  if (!item) {
    return (
      <section className="evidence-panel">
        <h2>Item not found</h2>
        <p>This synthetic demo item is not available.</p>
        <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.root}>
          Return to vault
        </Link>
      </section>
    );
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-detail-title">
      <div className="evidence-section-heading">
        <div>
          <p className="evidence-page__eyebrow">Item details</p>
          <h2 id="evidence-detail-title">{item.fileName}</h2>
        </div>
        <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.root}>
          Back to vault
        </Link>
      </div>

      <div className="evidence-panel">
        <dl className="evidence-detail-grid">
          <div>
            <dt>Type</dt>
            <dd>{item.mime}</dd>
          </div>
          <div>
            <dt>Source</dt>
            <dd>{item.source}</dd>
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
