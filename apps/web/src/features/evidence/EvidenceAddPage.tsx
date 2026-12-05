import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EvidenceRoutes } from '@biruh-enat/shared';

export function EvidenceAddPage() {
  const [consent, setConsent] = useState(false);

  return (
    <section className="evidence-stack" aria-labelledby="evidence-add-title">
      <div className="evidence-section-heading">
        <div>
          <p className="evidence-page__eyebrow">FE-11 · choose carefully</p>
          <h2 id="evidence-add-title">Add Evidence</h2>
        </div>
        <Link className="evidence-button evidence-button--quiet" to={EvidenceRoutes.root}>
          Back to vault
        </Link>
      </div>

      <div className="evidence-panel">
        <ol className="evidence-steps">
          <li className="is-current">
            <strong>Choose</strong>
            <span>Select only the files you want to preserve.</span>
          </li>
          <li>
            <strong>Encrypt on device</strong>
            <span>Encrypted before upload. Plaintext stays on your device.</span>
          </li>
          <li>
            <strong>Review metadata</strong>
            <span>Check the hash and custody details after saving.</span>
          </li>
        </ol>

        <label className="evidence-consent">
          <input
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          <span>I choose the items for this vault action and consent to encrypt and upload them.</span>
        </label>

        <div className="evidence-dropzone" aria-live="polite">
          <span className="evidence-dropzone__icon" aria-hidden>
            ↑
          </span>
          <strong>File selection shell</strong>
          <span>
            The file picker and upload wiring will connect in the next FE-11 step. No plaintext is shown here.
          </span>
          <button className="evidence-button evidence-button--primary" type="button" disabled={!consent}>
            Continue to file selection
          </button>
        </div>
      </div>
    </section>
  );
}
