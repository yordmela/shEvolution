import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EvidenceRoutes, type EvidenceMetadata, type EvidenceSource } from '@biruh-enat/shared';
import {
  EVIDENCE_SOURCE_LABELS,
  evidenceRepository,
} from './evidenceRepository';

type EvidenceFilter = 'all' | EvidenceSource;

const FILTERS: Array<{ value: EvidenceFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'screenshot', label: 'Screenshots' },
  { value: 'upload', label: 'Uploads' },
  { value: 'recording', label: 'Recordings' },
  { value: 'export', label: 'Exports' },
];

function formatDate(value?: string) {
  if (!value) return 'Not recorded';
  return new Date(value).toLocaleString();
}

function formatBytes(value?: number) {
  if (value === undefined) return 'Size not recorded';
  if (value < 1024) return `${value} B`;
  return `${(value / 1024).toFixed(1)} KB`;
}

function sourceLabel(source: EvidenceSource) {
  return EVIDENCE_SOURCE_LABELS[source];
}

function ItemIcon({ source }: { source: EvidenceSource }) {
  return (
    <span className="evidence-card__icon" aria-hidden>
      {source === 'screenshot' ? '▧' : '▣'}
    </span>
  );
}

function EvidenceInspector({ item }: { item: EvidenceMetadata }) {
  return (
    <aside className="evidence-inspector" aria-labelledby="evidence-inspector-title">
      <div className="evidence-inspector__heading">
        <div>
          <p className="evidence-page__eyebrow">Selected metadata</p>
          <h3 id="evidence-inspector-title">{item.fileName}</h3>
        </div>
        <span className="evidence-inspector__badge">Encrypted</span>
      </div>

      <p className="evidence-inspector__privacy">
        No plaintext preview is shown here. Plaintext stays on your device.
      </p>

      <dl className="evidence-detail-grid evidence-inspector__details">
        <div>
          <dt>Type</dt>
          <dd>{item.mime}</dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>{sourceLabel(item.source)}</dd>
        </div>
        <div>
          <dt>Size</dt>
          <dd>{formatBytes(item.sizeBytes)}</dd>
        </div>
        <div>
          <dt>Received</dt>
          <dd>{formatDate(item.receivedAt)}</dd>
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
        <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.detail(item.id)}>
          View details
        </Link>
        <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.history(item.id)}>
          Custody history
        </Link>
      </div>
    </aside>
  );
}

export function EvidenceIndexPage() {
  const [items, setItems] = useState<EvidenceMetadata[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const [filter, setFilter] = useState<EvidenceFilter>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [reloadKey, setReloadKey] = useState(0);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError(undefined);

    try {
      const nextItems = await evidenceRepository.list();
      setItems(nextItems);
      setSelectedId((current) =>
        current && nextItems.some((item) => item.id === current)
          ? current
          : nextItems[0]?.id,
      );
    } catch {
      setItems([]);
      setSelectedId(undefined);
      setError('The evidence list could not be loaded. Try again when you are ready.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems();
  }, [loadItems, reloadKey]);

  const filteredItems = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return items.filter((item) => {
      const matchesFilter = filter === 'all' || item.source === filter;
      const searchableText = `${item.fileName} ${item.mime} ${item.source}`.toLowerCase();
      return matchesFilter && (!normalizedQuery || searchableText.includes(normalizedQuery));
    });
  }, [filter, items, query]);

  const selectedItem = filteredItems.find((item) => item.id === selectedId) ?? filteredItems[0];
  const hasActiveFilters = filter !== 'all' || query.trim().length > 0;

  function clearFilters() {
    setFilter('all');
    setQuery('');
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-list-title">
      <div className="evidence-section-heading evidence-section-heading--vault">
        <div>
          <p className="evidence-page__eyebrow">Synthetic demo metadata</p>
          <h2 id="evidence-list-title">Your evidence</h2>
          <p className="evidence-section-heading__supporting">
            Choose what to preserve. Ciphertext can be uploaded; plaintext stays on your device.
          </p>
        </div>
        <div className="evidence-action-row">
          <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.add}>
            Add Evidence
          </Link>
          <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.pack}>
            Create Evidence Pack
          </Link>
        </div>
      </div>

      <div className="evidence-controls" aria-label="Evidence filters">
        <label className="evidence-search">
          <span>Search evidence metadata</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by filename or type"
          />
        </label>
        <div className="evidence-filter-list" aria-label="Filter by category">
          {FILTERS.map((option) => (
            <button
              className={`evidence-filter${filter === option.value ? ' is-active' : ''}`}
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => setFilter(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="evidence-state" role="status" aria-live="polite">
          <span className="evidence-state__mark" aria-hidden>
            …
          </span>
          <div>
            <h3>Loading encrypted metadata…</h3>
            <p>Reading the demo repository without opening plaintext.</p>
          </div>
        </div>
      ) : error ? (
        <div className="evidence-state evidence-state--error" role="alert">
          <span className="evidence-state__mark" aria-hidden>
            !
          </span>
          <div>
            <h3>Vault unavailable</h3>
            <p>{error}</p>
            <button
              className="evidence-button evidence-button--quiet"
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Try again
            </button>
          </div>
        </div>
      ) : items.length === 0 ? (
        <div className="evidence-state">
          <span className="evidence-state__mark" aria-hidden>
            +
          </span>
          <div>
            <h3>No evidence yet</h3>
            <p>Add only the items you choose. They will be encrypted before upload.</p>
            <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.add}>
              Add Evidence
            </Link>
          </div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="evidence-state">
          <span className="evidence-state__mark" aria-hidden>
            ?
          </span>
          <div>
            <h3>No matching evidence</h3>
            <p>Try another search or category. Plaintext is never used for filtering.</p>
            {hasActiveFilters && (
              <button className="evidence-button evidence-button--quiet" type="button" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="evidence-vault-layout">
          <section className="evidence-list-pane" aria-labelledby="evidence-items-title">
            <div className="evidence-list-pane__heading">
              <h3 id="evidence-items-title">Metadata list</h3>
              <span>{filteredItems.length} item(s)</span>
            </div>
            <div className="evidence-list">
              {filteredItems.map((item) => {
                const isSelected = item.id === selectedItem?.id;
                return (
                  <article className={`evidence-card${isSelected ? ' is-selected' : ''}`} key={item.id}>
                    <button
                      className="evidence-card__select"
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedId(item.id)}
                    >
                      <ItemIcon source={item.source} />
                      <span className="evidence-card__body">
                        <span className="evidence-card__title">{item.fileName}</span>
                        <span className="evidence-card__subline">
                          {item.mime} · {sourceLabel(item.source)}
                        </span>
                        <span className="evidence-meta">
                          <span>
                            <span className="evidence-meta__label">Received</span>
                            <span>{formatDate(item.receivedAt)}</span>
                          </span>
                          <span>
                            <span className="evidence-meta__label">SHA-256</span>
                            <span className="evidence-meta__hash">{item.sha256.slice(0, 16)}…</span>
                          </span>
                        </span>
                      </span>
                    </button>
                    <Link
                      className="evidence-card__link"
                      to={EvidenceRoutes.detail(item.id)}
                      aria-label={`Open details for ${item.fileName}`}
                    >
                      →
                    </Link>
                  </article>
                );
              })}
            </div>
          </section>

          {selectedItem && <EvidenceInspector item={selectedItem} />}
        </div>
      )}

      <div className="evidence-note">
        <strong>Privacy first</strong>
        <span>
          Synthetic demo metadata only. Encrypted before upload; plaintext and passphrases stay on your device.
        </span>
      </div>
    </section>
  );
}
