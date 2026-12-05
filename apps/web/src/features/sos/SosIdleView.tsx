import {
  InfoIcon,
  LockIcon,
  MapPinIcon,
  MicIcon,
  PhoneIcon,
  SyncLockIcon,
  UsersIcon,
  VideoIcon,
  VideoOffIcon,
} from './SosIcons';
import type { SosTrustedContact } from './types';

type SosIdleViewProps = {
  locationLabel: string;
  selectedContacts: SosTrustedContact[];
  videoEnabled: boolean;
  onToggleVideo: () => void;
  demoUploadEnabled: boolean;
  onToggleDemoUpload: () => void;
  vaultPassphrase: string;
  onPassphraseChange: (value: string) => void;
  safeWordEnabled: boolean;
  onToggleSafeWord: () => void;
  recordingSupported: boolean;
  errorMessage: string | null;
  onDismissError: () => void;
  onStartCountdown: () => void;
  onOpenDetails: () => void;
};

export function SosIdleView({
  locationLabel,
  selectedContacts,
  videoEnabled,
  onToggleVideo,
  demoUploadEnabled,
  onToggleDemoUpload,
  vaultPassphrase,
  onPassphraseChange,
  safeWordEnabled,
  onToggleSafeWord,
  recordingSupported,
  errorMessage,
  onDismissError,
  onStartCountdown,
  onOpenDetails,
}: SosIdleViewProps) {
  const needsPassphrase = demoUploadEnabled && vaultPassphrase.trim().length === 0;

  return (
    <div className="sos-stack">
      <div className="sos-banner">
        Reach your trusted contacts quietly whenever you need support. Nothing is sent until you confirm.
      </div>

      {!recordingSupported ? (
        <div className="sos-error-card" role="alert">
          <p className="sos-error-card__text">
            Audio/video recording is not supported in this browser. You can still use Call 7711 below.
          </p>
        </div>
      ) : null}

      {errorMessage ? (
        <div className="sos-error-card" role="alert">
          <p className="sos-error-card__text">{errorMessage}</p>
          <button
            type="button"
            className="sos-text-link"
            onClick={onDismissError}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <section className="sos-card sos-card--hero" aria-label="Sync notes control">
        <div className="sos-sync-halo">
          <button
            type="button"
            className="sos-sync-btn"
            onClick={onStartCountdown}
          >
            <SyncLockIcon size={34} />
            <span className="sos-sync-btn__label">Sync notes</span>
          </button>
        </div>

        <p className="sos-hero-caption">
          Tap to start a 5-second countdown. You can cancel before anything is sent.
        </p>

        <div className="sos-consent-box">
          <ul className="sos-consent-list">
            <li>
              <MicIcon size={16} className="sos-consent-list__icon" />
              <span>Audio starts only after the countdown and browser permission.</span>
            </li>
            <li>
              {videoEnabled ? (
                <VideoIcon size={16} className="sos-consent-list__icon" />
              ) : (
                <VideoOffIcon size={16} className="sos-consent-list__icon" />
              )}
              <span>Video is optional and disabled by default.</span>
            </li>
            <li>
              <UsersIcon size={16} className="sos-consent-list__icon" />
              <span>Only your selected location label and contacts are used.</span>
            </li>
          </ul>

          <div className="sos-inline-toggle">
            <div>
              <span className="sos-inline-toggle__label">Optional video consent</span>
              <span className="sos-inline-toggle__hint">
                {videoEnabled
                  ? 'Camera permission will be requested with microphone'
                  : 'Off by default (audio only)'}
              </span>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={videoEnabled}
              aria-label="Enable optional video recording"
              className={`sos-switch ${videoEnabled ? 'is-on' : ''}`}
              onClick={onToggleVideo}
            >
              <span className="sos-switch__thumb" />
            </button>
          </div>
        </div>

        <p className="sos-disclosure">
          <InfoIcon size={16} className="sos-disclosure__icon" />
          <span>Your browser shows its mic/camera indicator; recording is never hidden.</span>
        </p>
      </section>

      <section className="sos-card" aria-label="Demo vault encryption and upload">
        <div className="sos-card__header">
          <div className="sos-card__title-group">
            <h2 className="sos-card__title">Demo Vault Upload</h2>
            <span className="sos-pill sos-pill--muted">Demo API only</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={demoUploadEnabled}
            aria-label="Enable encrypted upload to demo Evidence API"
            className={`sos-switch ${demoUploadEnabled ? 'is-on' : ''}`}
            onClick={onToggleDemoUpload}
          >
            <span className="sos-switch__thumb" />
          </button>
        </div>

        <p className="sos-muted-copy">
          Development integration only: encrypts segments in your browser and uploads to temporary in-memory demo storage (shared <code>demo-user</code>, no authentication or permanent storage). Use synthetic audio only — do not upload real recordings.
        </p>

        {demoUploadEnabled ? (
          <div className="sos-passphrase-box">
            <label htmlFor="sos-vault-passphrase" className="sos-field-label">
              <LockIcon size={13} /> Vault passphrase (kept in memory only)
            </label>
            <div className="sos-custom-loc__row">
              <input
                id="sos-vault-passphrase"
                type="password"
                autoComplete="new-password"
                className="sos-input"
                placeholder="Enter passphrase (never stored or sent)"
                value={vaultPassphrase}
                onChange={(e) => onPassphraseChange(e.target.value)}
              />
              {vaultPassphrase ? (
                <button
                  type="button"
                  className="sos-soft-btn"
                  onClick={() => onPassphraseChange('')}
                >
                  Clear
                </button>
              ) : null}
            </div>
            <p className="sos-placeholder-note">
              {needsPassphrase
                ? 'Enter a passphrase above to encrypt segments, or turn this off for local-only recording.'
                : 'Ready to encrypt segments with AES-256-GCM before demo upload. Passphrase never leaves this browser.'}
            </p>
          </div>
        ) : null}
      </section>

      <section className="sos-card sos-row-card" aria-label="Selected location preset">
        <div className="sos-row-card__left">
          <span className="sos-circle-icon">
            <MapPinIcon size={18} />
          </span>
          <div>
            <p className="sos-meta-label">Location preset · No GPS</p>
            <p className="sos-location-value">{locationLabel}</p>
          </div>
        </div>
        <button
          type="button"
          className="sos-soft-btn"
          onClick={onOpenDetails}
        >
          Change
        </button>
      </section>

      <section className="sos-card" aria-label="Trusted contacts (synthetic demo)">
        <div className="sos-card__header">
          <div className="sos-card__title-group">
            <h2 className="sos-card__title">Trusted contacts</h2>
            <span className="sos-pill sos-pill--muted">Demo data</span>
          </div>
          <button
            type="button"
            className="sos-text-link"
            onClick={onOpenDetails}
          >
            Manage &rsaquo;
          </button>
        </div>

        <p className="sos-demo-caption">
          Sample synthetic contacts shown while Settings integration is pending. Not verified contacts.
        </p>

        {selectedContacts.length === 0 ? (
          <p className="sos-empty-note">
            No demo contacts selected. Choose up to 5 in Manage.
          </p>
        ) : (
          <div className="sos-contact-list">
            {selectedContacts.map((contact) => (
              <div key={contact.id} className="sos-contact-item">
                <div className="sos-contact-item__left">
                  <span className="sos-avatar" aria-hidden="true">
                    {contact.initials}
                  </span>
                  <div>
                    <p className="sos-contact-item__name">{contact.shortName}</p>
                    <p className="sos-contact-item__meta">
                      {contact.relation} · {contact.channelLabel}
                    </p>
                  </div>
                </div>
                <span className="sos-pill sos-pill--muted">Demo</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="sos-card sos-row-card" aria-label="Safe word option">
        <div className="sos-safeword-copy">
          <div className="sos-safeword-copy__top">
            <h2 className="sos-card__title">Safe Word</h2>
            <span className={`sos-pill ${safeWordEnabled ? 'sos-pill--soft' : 'sos-pill--muted'}`}>
              {safeWordEnabled ? 'Pending' : 'Off'}
            </span>
          </div>
          <p className="sos-muted-copy">
            Optional on-device trigger while this screen stays open.
          </p>
          {safeWordEnabled ? (
            <p className="sos-placeholder-note">
              Not active yet — Porcupine Web WASM is not installed. Detection audio is never sent to the server.
            </p>
          ) : null}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={safeWordEnabled}
          aria-label="Toggle Safe Word preference"
          className={`sos-switch ${safeWordEnabled ? 'is-on' : ''}`}
          onClick={onToggleSafeWord}
        >
          <span className="sos-switch__thumb" />
        </button>
      </section>

      <div className="sos-call-row">
        <a href="tel:7711" className="sos-call-pill">
          <PhoneIcon size={15} />
          <span>Call 7711</span>
        </a>
      </div>
    </div>
  );
}
