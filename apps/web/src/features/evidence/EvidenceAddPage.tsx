import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EvidenceRoutes } from '@biruh-enat/shared';

export function EvidenceAddPage() {
  const [consent, setConsent] = useState(false);

  return (
    <section className="evidence-stack" aria-labelledby="evidence-add-title">
      <div className="evidence-section-heading">
        <div>
          <p className="evidence-page__eyebrow">FE-11 foundation</p>
          <h2 id="evidence-add-title">Add a selected item</h2>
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
            <span>Your passphrase will remain in this browser.</span>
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
          <span>I choose the items for this vault action.</span>
        </label>

        <div className="evidence-dropzone" aria-live="polite">
          <span className="evidence-dropzone__icon" aria-hidden>
            ↑
          </span>
          <strong>File selection shell</strong>
          <span>
            Encryption and upload wiring will be connected in the next FE-11 step.
          </span>
          <button className="evidence-button evidence-button--primary" type="button" disabled={!consent}>
            Continue to file selection
          </button>
        </div>
      </div>
    </section>
  );
}
