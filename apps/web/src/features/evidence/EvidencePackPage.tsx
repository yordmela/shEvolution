import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  EvidenceRoutes,
  type CustodyEntry,
  type EvidenceMetadata,
} from '@biruh-enat/shared';
import {
  getEvidenceBlob,
  listCustody,
  postEvidenceSummary,
} from '../../lib/api';
import {
  clearBytes,
  decryptToBytes,
} from '../../lib/vault-crypto';
import {
  buildEvidencePdf,
  loadLocalEthiopicFont,
  type PdfItem,
  type PdfSummary,
  type PdfTimelineEntry,
} from '../../lib/vault-pdf';
import { EvidencePdfViewer } from './EvidencePdfViewer';
import {
  EVIDENCE_SOURCE_LABELS,
  evidenceRepository,
  MOCK_CUSTODY,
} from './evidenceRepository';

type PackStep = 'select' | 'summary' | 'generating' | 'ready' | 'error';

type DecryptedPackItem = PdfItem & {
  id: string;
  bytes: Uint8Array;
};

function formatError(error: unknown) {
  return error instanceof Error ? error.message : 'Evidence pack preparation failed.';
}

function formatDate(value?: string) {
  if (!value) return 'Not recorded';
  return new Date(value).toLocaleString();
}

function timelineFor(items: EvidenceMetadata[], custody: CustodyEntry[]): PdfTimelineEntry[] {
  const entries: PdfTimelineEntry[] = [];

  for (const item of items) {
    if (item.deviceTime) {
      entries.push({
        timestamp: item.deviceTime,
        label: 'Captured on device',
        detail: `${item.fileName} · ${item.id}`,
        evidenceId: item.id,
      });
    }
    entries.push({
      timestamp: item.receivedAt,
      label: 'Encrypted item received by vault',
      detail: `${item.fileName} · ciphertext only`,
      evidenceId: item.id,
    });
  }

  for (const entry of custody) {
    entries.push({
      timestamp: entry.ts,
      label: `Custody action: ${entry.action}`,
      detail: `${entry.actor} · ${entry.evidenceId}`,
      evidenceId: entry.evidenceId,
    });
  }

  return entries.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

export function EvidencePackPage() {
  const [items, setItems] = useState<EvidenceMetadata[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [custody, setCustody] = useState<CustodyEntry[]>([]);
  const [notes, setNotes] = useState('');
  const [passphrase, setPassphrase] = useState('');
  const [summary, setSummary] = useState<PdfSummary>();
  const [approved, setApproved] = useState(false);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [step, setStep] = useState<PackStep>('select');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const decryptedRef = useRef<DecryptedPackItem[]>([]);
  const pdfBytesRef = useRef<Uint8Array | null>(null);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const custodyPromise = listCustody().catch(() => ({ entries: MOCK_CUSTODY }));

    void Promise.all([evidenceRepository.list(), custodyPromise])
      .then(([nextItems, custodyResponse]) => {
        if (!active) return;
        setItems(nextItems);
        setSelectedIds(nextItems.map((item) => item.id));
        setCustody(custodyResponse.entries);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setError(formatError(loadError));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      clearDecryptedRef();
      clearPdfRef();
    };
  }, []);

  function clearDecryptedRef() {
    for (const item of decryptedRef.current) clearBytes(item.bytes);
    decryptedRef.current = [];
  }

  function clearPdfRef() {
    if (pdfBytesRef.current) clearBytes(pdfBytesRef.current);
    pdfBytesRef.current = null;
  }

  function resetPack() {
    clearDecryptedRef();
    clearPdfRef();
    setPassphrase('');
    setPdfBytes(null);
    setSummary(undefined);
    setApproved(false);
    setError('');
    setStatusMessage('');
    setStep('select');
  }

  function toggleItem(id: string) {
    setSelectedIds((current) =>
      current.includes(id)
        ? current.filter((itemId) => itemId !== id)
        : [...current, id],
    );
    setSummary(undefined);
    setApproved(false);
    setError('');
  }

  async function prepareSummary() {
    if (!selectedItems.length) {
      setError('Select at least one evidence item.');
      setStep('error');
      return;
    }
    if (passphrase.trim().length < 6) {
      setError('Enter your vault passphrase. It is used only in this browser.');
      setStep('error');
      return;
    }

    const memoryOnlyPassphrase = passphrase;
    clearDecryptedRef();
    setError('');
    setStatusMessage('Fetching encrypted blobs…');

    try {
      const decrypted: DecryptedPackItem[] = [];
      decryptedRef.current = decrypted;
      for (let index = 0; index < selectedItems.length; index += 1) {
        const item = selectedItems[index]!;
        setStatusMessage(`Decrypting item ${index + 1} of ${selectedItems.length} locally…`);
        const blob = await getEvidenceBlob(item.id);
        const plain = await decryptToBytes(blob, memoryOnlyPassphrase);
        decrypted.push({
          id: item.id,
          fileName: item.fileName,
          mime: item.mime,
          sizeBytes: item.sizeBytes,
          sha256: item.sha256,
          chainHash: item.chainHash,
          deviceTime: item.deviceTime,
          receivedAt: item.receivedAt,
          bytes: plain.bytes,
        });
      }

      setStatusMessage('Requesting an AI summary from metadata only…');
      const response = await postEvidenceSummary({
        itemIds: selectedItems.map((item) => item.id),
        userNotes: notes.trim(),
        metadata: selectedItems.map((item) => ({
          id: item.id,
          fileName: item.fileName,
          mime: item.mime,
          sizeBytes: item.sizeBytes,
          sha256: item.sha256,
          chainHash: item.chainHash,
          deviceTime: item.deviceTime,
          receivedAt: item.receivedAt,
          source: EVIDENCE_SOURCE_LABELS[item.source],
        })),
      });

      if (response.error) throw new Error(response.error);
      setSummary({
        incident_summary: response.incident_summary || '(no summary returned)',
        applicable_provisions: response.applicable_provisions || [],
        approvedNotes: notes.trim(),
      });
      setPassphrase('');
      setStatusMessage('Review the metadata-only summary before generating the PDF.');
      setStep('summary');
    } catch (prepareError) {
      clearDecryptedRef();
      setStep('error');
      setError(formatError(prepareError));
      setStatusMessage('');
    } finally {
      // Decryption does not need the passphrase after the summary request completes.
      setPassphrase('');
    }
  }

  async function generatePdf() {
    if (!summary || !approved || !decryptedRef.current.length) {
      setError('Approve the summary before generating the evidence pack.');
      setStep('error');
      return;
    }

    setStep('generating');
    setError('');
    setStatusMessage('Loading the local Noto Sans Ethiopic font…');

    try {
      const fontBytes = await loadLocalEthiopicFont();
      setStatusMessage('Generating the PDF locally…');
      const generated = await buildEvidencePdf({
        summary,
        items: decryptedRef.current,
        custody: custody.filter((entry) => selectedIds.includes(entry.evidenceId)),
        timeline: timelineFor(selectedItems, custody),
        fontBytes,
      });
      clearPdfRef();
      pdfBytesRef.current = generated;
      setPdfBytes(generated);
      setStatusMessage('PDF ready. Preview and download stay in this browser.');
      setStep('ready');
    } catch (generateError) {
      setStep('error');
      setError(formatError(generateError));
      setStatusMessage('');
    } finally {
      clearDecryptedRef();
      setPassphrase('');
    }
  }

  function downloadPdf() {
    if (!pdfBytes) return;
    const pdfCopy = new Uint8Array(pdfBytes.byteLength);
    pdfCopy.set(pdfBytes);
    const url = URL.createObjectURL(new Blob([pdfCopy.buffer], { type: 'application/pdf' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `daily-notes-evidence-pack-${Date.now()}.pdf`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <section className="evidence-stack" aria-labelledby="evidence-pack-title">
      <div className="evidence-section-heading">
        <div>
            <p className="evidence-page__eyebrow">FE-12 · synthetic demo metadata</p>
          <h2 id="evidence-pack-title">Create Evidence Pack</h2>
        </div>
        <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.root}>
          Back to vault
        </Link>
      </div>

      <div className="evidence-panel">
        <div className="evidence-detail-privacy">
          <strong>Plaintext stays on your device.</strong>
          <span>Encrypted blobs are decrypted only in this browser. The AI request receives metadata and notes, never evidence bytes.</span>
        </div>

        {loading ? (
          <div className="evidence-state" role="status" aria-live="polite">
            <span className="evidence-state__mark" aria-hidden>…</span>
            <div>
              <h3>Loading evidence metadata…</h3>
              <p>Reading selectable items and custody metadata.</p>
            </div>
          </div>
        ) : error && step !== 'error' ? (
          <div className="evidence-state evidence-state--error" role="alert">
            <span className="evidence-state__mark" aria-hidden>!</span>
            <div>
              <h3>Evidence pack unavailable</h3>
              <p>{error}</p>
              <button className="evidence-button evidence-button--quiet" type="button" onClick={resetPack}>
                Start again
              </button>
            </div>
          </div>
        ) : (
          <>
            <ol className="evidence-steps" aria-label="Evidence pack steps">
              <li className={step === 'select' ? 'is-current' : ''}>
                <strong>1. Select items</strong>
                <span>Choose each encrypted item to include.</span>
              </li>
              <li className={step === 'summary' ? 'is-current' : ''}>
                <strong>2. Approve summary</strong>
                <span>AI sees metadata and your approved notes only.</span>
              </li>
              <li className={step === 'generating' || step === 'ready' ? 'is-current' : ''}>
                <strong>3. Generate locally</strong>
                <span>Build, preview, and download the PDF in this browser.</span>
              </li>
            </ol>

            {step === 'select' && (
              <>
                <section aria-labelledby="pack-items-title">
                  <div className="evidence-subsection-heading">
                    <h3 id="pack-items-title">Select specific evidence</h3>
                    <span>{selectedItems.length} of {items.length} selected</span>
                  </div>
                  {items.length === 0 ? (
                    <div className="evidence-state">
                      <span className="evidence-state__mark" aria-hidden>—</span>
                      <div>
                        <h3>No evidence items available</h3>
                        <p>Add an encrypted item before creating a pack.</p>
                        <Link className="evidence-button evidence-button--primary" to={EvidenceRoutes.add}>
                          Add Evidence
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="evidence-select-list">
                      {items.map((item) => (
                        <label className="evidence-select-row" key={item.id}>
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(item.id)}
                            onChange={() => toggleItem(item.id)}
                          />
                          <span>
                            <strong>{item.fileName}</strong>
                            <small>
                              {item.mime} · {EVIDENCE_SOURCE_LABELS[item.source]} · Received {formatDate(item.receivedAt)} · SHA-256 {item.sha256.slice(0, 16)}…
                            </small>
                          </span>
                        </label>
                      ))}
                    </div>
                  )}
                </section>

                {items.length > 0 && (
                  <>
                    <label className="evidence-pack-notes">
                      <span>User-approved notes for the summary</span>
                      <textarea
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder="Optional context for the AI summary. Do not include anything you do not approve."
                        rows={4}
                      />
                      <small>Only these notes and selected metadata are sent for the summary request. Evidence bytes are not.</small>
                    </label>

                    <label className="evidence-passphrase">
                      <span>Vault passphrase</span>
                      <input
                        type="password"
                        value={passphrase}
                        minLength={6}
                        autoComplete="new-password"
                        onChange={(event) => setPassphrase(event.target.value)}
                        placeholder="At least 6 characters"
                      />
                      <small>Used only to decrypt selected blobs in memory. Never sent to the API or browser storage.</small>
                    </label>

                    <label className="evidence-consent">
                      <input
                        type="checkbox"
                        checked={approved}
                        onChange={(event) => setApproved(event.target.checked)}
                      />
                      <span>I approve decrypting these selected items in this browser to prepare the pack.</span>
                    </label>

                    <div className="evidence-upload-actions">
                      <button
                        className="evidence-button evidence-button--primary"
                        type="button"
                        onClick={() => void prepareSummary()}
                        disabled={!selectedItems.length || passphrase.trim().length < 6 || !approved}
                      >
                        Fetch, decrypt &amp; prepare summary
                      </button>
                      <span className="evidence-upload-hint">Nothing is sent until the summary request, and that request contains metadata only.</span>
                    </div>
                  </>
                )}
              </>
            )}

            {step === 'summary' && summary && (
              <section className="evidence-summary-review" aria-labelledby="summary-review-title">
                <div className="evidence-subsection-heading">
                  <h3 id="summary-review-title">Review AI summary</h3>
                  <span>{selectedItems.length} selected item(s)</span>
                </div>
                <div className="evidence-summary-review__body">
                  <strong>{summary.incident_summary}</strong>
                  {summary.applicable_provisions && summary.applicable_provisions.length > 0 && (
                    <ul>
                      {summary.applicable_provisions.map((provision, index) => (
                        <li key={`${provision.instrument}-${provision.article}-${index}`}>
                          {provision.instrument} · Article {provision.article}
                        </li>
                      ))}
                    </ul>
                  )}
                  {summary.approvedNotes && (
                    <p><strong>Your approved notes:</strong> {summary.approvedNotes}</p>
                  )}
                </div>
                <label className="evidence-consent">
                  <input
                    type="checkbox"
                    checked={approved}
                    onChange={(event) => setApproved(event.target.checked)}
                  />
                  <span>I approve this summary and the selected metadata for inclusion in the PDF.</span>
                </label>
                <div className="evidence-button-row">
                  <button className="evidence-button evidence-button--primary" type="button" onClick={() => void generatePdf()} disabled={!approved}>
                    Approve &amp; generate PDF
                  </button>
                  <button className="evidence-button evidence-button--quiet" type="button" onClick={resetPack}>
                    Start over
                  </button>
                </div>
              </section>
            )}

            {step === 'generating' && (
              <div className="evidence-state" role="status" aria-live="polite">
                <span className="evidence-state__mark" aria-hidden>…</span>
                <div>
                  <h3>Generating PDF locally…</h3>
                  <p>{statusMessage}</p>
                </div>
              </div>
            )}

            {step === 'ready' && pdfBytes && (
              <>
                <p className="evidence-upload-status evidence-upload-status--success" role="status">
                  {statusMessage}
                </p>
                <div className="evidence-button-row">
                  <button className="evidence-button evidence-button--primary" type="button" onClick={downloadPdf}>
                    Download PDF
                  </button>
                  <button className="evidence-button evidence-button--quiet" type="button" onClick={resetPack}>
                    Create another pack
                  </button>
                </div>
                <EvidencePdfViewer data={pdfBytes} />
              </>
            )}

            {step === 'error' && (
              <div className="evidence-state evidence-state--error" role="alert">
                <span className="evidence-state__mark" aria-hidden>!</span>
                <div>
                  <h3>Pack could not be completed</h3>
                  <p>{error}</p>
                  <button className="evidence-button evidence-button--quiet" type="button" onClick={resetPack}>
                    Start again
                  </button>
                </div>
              </div>
            )}

            {statusMessage && step !== 'ready' && step !== 'generating' && step !== 'error' && (
              <p className="evidence-upload-status evidence-upload-status--progress" role="status" aria-live="polite">
                {statusMessage}
              </p>
            )}
          </>
        )}
      </div>

      <div className="evidence-note">
        <strong>Privacy and legal caveat</strong>
        <span>
          Consent first. She chooses every item. Ciphertext in the vault. Decryption and PDF generation happen locally. Court admissibility is not guaranteed; this is legal information, not legal advice.
        </span>
      </div>
    </section>
  );
}
