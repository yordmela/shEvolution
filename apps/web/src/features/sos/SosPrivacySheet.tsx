import { Link } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';
import { BellOffIcon, CloseIcon, InfoIcon, ShieldIcon } from './SosIcons';

type SosPrivacySheetProps = {
  open: boolean;
  onClose: () => void;
};

/**
 * Explains actual SOS protections AND current browser/integration limitations.
 * Deliberately does NOT promise complete privacy or duplicate Quick Exit / Settings.
 */
export function SosPrivacySheet({ open, onClose }: SosPrivacySheetProps) {
  if (!open) return null;

  return (
    <div
      className="sos-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-privacy-title"
    >
      <div className="sos-modal">
        <div className="sos-modal__header">
          <h2 id="sos-privacy-title" className="sos-modal__title">
            SOS Protections &amp; Limitations
          </h2>
          <button
            type="button"
            className="sos-icon-btn"
            onClick={onClose}
            aria-label="Close privacy and limits details"
          >
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="sos-modal__body">
          <div className="sos-modal__block">
            <div className="sos-modal__block-head">
              <ShieldIcon size={16} />
              <h3>What is protected</h3>
            </div>
            <ul className="sos-modal__list">
              <li>Nothing records or sends before you tap Sync notes, finish the 5-second countdown, and grant browser permission.</li>
              <li>Location defaults to your manually selected or typed label. Optional live GPS is off by default and only starts if you tap &ldquo;Share live location&rdquo; during an active SOS session.</li>
              <li>Optional video is disabled by default unless you turn it on.</li>
              <li>When Demo Vault Upload is enabled, your passphrase stays in memory only and segments are encrypted in the browser (AES-256-GCM + SHA-256) before sending ciphertext.</li>
            </ul>
          </div>

          <div className="sos-modal__block">
            <div className="sos-modal__block-head">
              <InfoIcon size={16} />
              <h3>Important limitations</h3>
            </div>
            <ul className="sos-modal__list">
              <li>Your browser always displays its microphone/camera indicator while recording; recording is never hidden.</li>
              <li>Browser recording stops if you switch tabs, background the browser, lock the screen, or close the tab.</li>
              <li>Current Evidence API uses a shared demo user (demo-user) and temporary in-memory storage without permanent Supabase Vault persistence or JWT enforcement. Use synthetic test audio only.</li>
              <li>Quick Exit in the top Daily Notes bar leaves immediately for /notes, but does not erase ciphertext already uploaded to the API.</li>
            </ul>
          </div>

          <div className="sos-modal__block">
            <div className="sos-modal__block-head">
              <BellOffIcon size={16} />
              <h3>Notifications &amp; Settings</h3>
            </div>
            <p className="sos-muted-copy">
              Planned SMS alerts use neutral wording only. Data deletion, real trusted contacts, and language controls live in Settings.
            </p>
          </div>

          <Link
            to={WebRoutes.settings}
            className="sos-settings-link-btn"
            onClick={onClose}
          >
            <span>Open Settings</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
