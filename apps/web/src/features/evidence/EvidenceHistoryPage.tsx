import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EvidenceRoutes, type CustodyEntry, type EvidenceMetadata } from '@biruh-enat/shared';
import { evidenceRepository } from './evidenceRepository';

export function EvidenceHistoryPage() {
  const { id } = useParams();
  const [item, setItem] = useState<EvidenceMetadata>();
  const [entries, setEntries] = useState<CustodyEntry[]>([]);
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

    void Promise.all([evidenceRepository.get(id), evidenceRepository.history(id)])
      .then(([nextItem, nextEntries]) => {
        if (!active) return;
        setItem(nextItem);
        setEntries(nextEntries);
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
          <h2>Loading custody history…</h2>
          <p>Reading custody metadata without opening plaintext.</p>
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
          <h2>History unavailable</h2>
          <p>This synthetic demo item or its custody metadata is not available.</p>
          <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.root}>
            Return to vault
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-history-title">
      <div className="evidence-section-heading">
        <div>
          <p className="evidence-page__eyebrow">Custody log · metadata only</p>
          <h2 id="evidence-history-title">{item.fileName}</h2>
        </div>
        <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.detail(item.id)}>
          Item details
        </Link>
      </div>

      {entries.length === 0 ? (
        <div className="evidence-state">
          <span className="evidence-state__mark" aria-hidden>
            —
          </span>
          <div>
            <h3>No custody entries yet</h3>
            <p>Custody history will appear after this item is added.</p>
          </div>
        </div>
      ) : (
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
      )}

      <div className="evidence-note">
        <strong>Demo custody chain</strong>
        <span>These entries are fictional metadata and will be replaced by the API response later.</span>
      </div>
    </section>
  );
}
