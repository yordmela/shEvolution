import { Link } from 'react-router-dom';
import { EvidenceRoutes } from '@biruh-enat/shared';
import { MOCK_EVIDENCE } from './EvidencePage';

function formatDate(value?: string) {
  if (!value) return 'Not recorded';
  return new Date(value).toLocaleString();
}

export function EvidenceIndexPage() {
  return (
    <section className="evidence-stack" aria-labelledby="evidence-list-title">
      <div className="evidence-section-heading">
        <div>
          <p className="evidence-page__eyebrow">Synthetic demo items</p>
          <h2 id="evidence-list-title">Saved items</h2>
        </div>
        <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.add}>
          Add item
        </Link>
      </div>

      <div className="evidence-list">
        {MOCK_EVIDENCE.map((item) => (
          <article className="evidence-card" key={item.id}>
            <div className="evidence-card__icon" aria-hidden>
              ▣
            </div>
            <div className="evidence-card__body">
              <h3>{item.fileName}</h3>
              <p>
                {item.mime} · {item.source}
              </p>
              <dl className="evidence-meta">
                <div>
                  <dt>Received</dt>
                  <dd>{formatDate(item.receivedAt)}</dd>
                </div>
                <div>
                  <dt>SHA-256</dt>
                  <dd className="evidence-meta__hash">{item.sha256.slice(0, 16)}…</dd>
                </div>
              </dl>
            </div>
            <Link
              className="evidence-card__link"
              to={EvidenceRoutes.detail(item.id)}
              aria-label={`Open ${item.fileName}`}
            >
              →
            </Link>
          </article>
        ))}
      </div>

      <div className="evidence-note">
        <strong>Privacy first</strong>
        <span>
          This foundation uses fictional demo metadata. Plaintext and passphrases stay in
          the browser when FE-11 is connected.
        </span>
      </div>
    </section>
  );
}
