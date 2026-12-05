import { Link, useParams } from 'react-router-dom';
import { EvidenceRoutes } from '@biruh-enat/shared';
import { MOCK_CUSTODY, MOCK_EVIDENCE } from './EvidencePage';

export function EvidenceHistoryPage() {
  const { id } = useParams();
  const item = MOCK_EVIDENCE.find((candidate) => candidate.id === id);
  const entries = MOCK_CUSTODY.filter((entry) => entry.evidenceId === id);

  if (!item) {
    return (
      <section className="evidence-panel">
        <h2>History unavailable</h2>
        <p>This synthetic demo item is not available.</p>
        <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.root}>
          Return to vault
        </Link>
      </section>
    );
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-history-title">
      <div className="evidence-section-heading">
        <div>
          <p className="evidence-page__eyebrow">Custody log</p>
          <h2 id="evidence-history-title">{item.fileName}</h2>
        </div>
        <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.detail(item.id)}>
          Item details
        </Link>
      </div>

      <div className="evidence-timeline">
        {entries.map((entry) => (
          <article className="evidence-timeline__entry" key={entry.id}>
            <span className="evidence-timeline__dot" aria-hidden />
            <div>
              <strong>{entry.action}</strong>
              <p>
                {entry.actor} · {entry.ts}
              </p>
              <small className="evidence-meta__hash">Entry {entry.entryHash.slice(0, 16)}…</small>
            </div>
          </article>
        ))}
      </div>

      <div className="evidence-note">
        <strong>Demo custody chain</strong>
        <span>These entries are fictional and will be replaced by the API response later.</span>
      </div>
    </section>
  );
}
