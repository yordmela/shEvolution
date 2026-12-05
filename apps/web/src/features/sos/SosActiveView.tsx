import {
  CloseIcon,
  InfoIcon,
  LockIcon,
  MapPinIcon,
  MicIcon,
  StopCircleIcon,
  VideoIcon,
  VideoOffIcon,
} from './SosIcons';
import type {
  AlertDeliveryStatus,
  AlertRequestStatus,
  EncryptionState,
  RecordingUploadStatus,
  SosTrustedContact,
} from './types';
import type { LiveLocationStatus } from './useSosLiveLocation';

type SosActiveViewProps = {
  isStopped?: boolean;
  isRequestingPermission?: boolean;
  elapsedSeconds: number;
  segmentCount: number;
  videoEnabled: boolean;
  encryptionState: EncryptionState;
  uploadStatus: RecordingUploadStatus;
  encryptedCount: number;
  encryptionFailedCount: number;
  encryptionError: string | null;
  uploadedCount: number;
  failedCount: number;
  permanentFailedCount: number;
  lastUploadedId: string | null;
  uploadError: string | null;
  isUploadProcessing: boolean;
  onRetryFailedUploads: () => void;
  alertRequestStatus: AlertRequestStatus;
  overallAlertStatus: AlertDeliveryStatus;
  locationLabel: string;
  liveLocationStatus: LiveLocationStatus;
  liveLocationUpdatedAt: string | null;
  liveLocationAccuracy: number | null;
  liveLocationError: string | null;
  liveLocationSupported: boolean;
  onStartLiveLocation: () => void;
  onStopLiveLocation: () => void;
  selectedContacts: SosTrustedContact[];
  statusNotice: string | null;
  onStop: () => void;
  onResetToIdle: () => void;
};

function formatElapsed(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatUpdateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return iso;
  }
}

function statusPillClass(status: AlertDeliveryStatus): string {
  if (status === 'sent') return 'sos-pill sos-pill--green';
  if (status === 'failed') return 'sos-pill sos-pill--danger';
  if (status === 'disabled') return 'sos-pill sos-pill--muted';
  return 'sos-pill sos-pill--soft';
}

function statusLabel(status: AlertDeliveryStatus): string {
  if (status === 'sent') return 'Sent (Confirmed)';
  if (status === 'failed') return 'Failed';
  if (status === 'disabled') return 'Not sent';
  return 'Pending';
}

function contactSubtext(status: AlertDeliveryStatus): string {
  if (status === 'sent') return 'Confirmed by SMS provider';
  if (status === 'failed') return 'Delivery failed — retry or call 7711';
  if (status === 'disabled') {
    return 'Demo contact — backend alert & SMS disabled until dependencies are ready';
  }
  return 'Awaiting provider confirmation';
}

function encryptionBadge(state: EncryptionState): { label: string; cls: string } {
  if (state === 'encrypting') return { label: 'Encrypting...', cls: 'sos-pill sos-pill--soft' };
  if (state === 'encrypted') return { label: 'Encrypted locally', cls: 'sos-pill sos-pill--green' };
  if (state === 'failed') return { label: 'Failed', cls: 'sos-pill sos-pill--danger' };
  if (state === 'idle') return { label: 'Ready', cls: 'sos-pill sos-pill--soft' };
  return { label: 'Disabled', cls: 'sos-pill sos-pill--muted' };
}

function uploadBadge(status: RecordingUploadStatus): { label: string; cls: string } {
  if (status === 'uploading') return { label: 'Uploading...', cls: 'sos-pill sos-pill--soft' };
  if (status === 'uploaded_demo') {
    return { label: 'Uploaded (demo)', cls: 'sos-pill sos-pill--soft' };
  }
  if (status === 'partial') {
    return { label: 'Partial failure', cls: 'sos-pill sos-pill--danger' };
  }
  if (status === 'failed') return { label: 'Failed', cls: 'sos-pill sos-pill--danger' };
  if (status === 'idle') return { label: 'Ready', cls: 'sos-pill sos-pill--soft' };
  return { label: 'Disabled', cls: 'sos-pill sos-pill--muted' };
}

function liveLocationBadge(status: LiveLocationStatus): { label: string; cls: string } {
  if (status === 'sharing') return { label: 'Live location sharing', cls: 'sos-pill sos-pill--green' };
  if (status === 'requesting_permission') {
    return { label: 'Requesting permission...', cls: 'sos-pill sos-pill--soft' };
  }
  if (status === 'denied') return { label: 'Permission denied', cls: 'sos-pill sos-pill--danger' };
  if (status === 'unavailable') return { label: 'Unavailable', cls: 'sos-pill sos-pill--danger' };
  if (status === 'error') return { label: 'Location error', cls: 'sos-pill sos-pill--danger' };
  if (status === 'stopped') return { label: 'Stopped', cls: 'sos-pill sos-pill--muted' };
  return { label: 'Off by default', cls: 'sos-pill sos-pill--muted' };
}

function alertRequestText(status: AlertRequestStatus): { badge: string; detail: string; cls: string } {
  if (status === 'accepted') {
    return {
      badge: 'Accepted',
      detail: 'API request accepted; awaiting SMS provider delivery.',
      cls: 'sos-pill sos-pill--soft',
    };
  }
  if (status === 'failed') {
    return {
      badge: 'Failed',
      detail: 'Alert request failed. Use Call 7711 if you need immediate help.',
      cls: 'sos-pill sos-pill--danger',
    };
  }
  if (status === 'sending') {
    return {
      badge: 'Sending',
      detail: 'Sending request to alert backend...',
      cls: 'sos-pill sos-pill--soft',
    };
  }
  return {
    badge: 'Disabled',
    detail: 'Not sent — backend alert route, real auth, and DB migrations are pending.',
    cls: 'sos-pill sos-pill--muted',
  };
}

export function SosActiveView({
  isStopped = false,
  isRequestingPermission = false,
  elapsedSeconds,
  segmentCount,
  videoEnabled,
  encryptionState,
  uploadStatus,
  encryptedCount,
  encryptionFailedCount,
  encryptionError,
  uploadedCount,
  failedCount,
  permanentFailedCount,
  lastUploadedId,
  uploadError,
  isUploadProcessing,
  onRetryFailedUploads,
  alertRequestStatus,
  overallAlertStatus,
  locationLabel,
  liveLocationStatus,
  liveLocationUpdatedAt,
  liveLocationAccuracy,
  liveLocationError,
  liveLocationSupported,
  onStartLiveLocation,
  onStopLiveLocation,
  selectedContacts,
  statusNotice,
  onStop,
  onResetToIdle,
}: SosActiveViewProps) {
  const isActivelyRecording = !isRequestingPermission && !isStopped;

  const bannerLabel = isRequestingPermission
    ? 'Waiting for microphone permission...'
    : isStopped
      ? 'Recording stopped'
      : 'Recording';

  const bannerClass = isRequestingPermission
    ? 'sos-status-banner is-requesting'
    : isStopped
      ? 'sos-status-banner is-stopped'
      : 'sos-status-banner is-recording';

  const encBadge = encryptionBadge(encryptionState);
  const upBadge = uploadBadge(uploadStatus);
  const gpsBadge = liveLocationBadge(liveLocationStatus);
  const requestInfo = alertRequestText(alertRequestStatus);

  const isLiveSharingActive =
    liveLocationStatus === 'sharing' ||
    liveLocationStatus === 'requesting_permission';

  return (
    <div className="sos-stack">
      {statusNotice ? (
        <div className="sos-error-card" role="status">
          <p className="sos-error-card__text">{statusNotice}</p>
        </div>
      ) : null}

      <section
        className={`sos-card sos-card--active ${isActivelyRecording ? 'is-recording' : ''}`}
        aria-live="polite"
      >
        <span className={bannerClass}>
          <span
            className={`sos-status-dot ${isActivelyRecording ? 'is-pulsing' : ''}`}
            aria-hidden="true"
          />
          <span>{bannerLabel}</span>
        </span>

        <p className="sos-timer-display">{formatElapsed(elapsedSeconds)}</p>

        <p className="sos-active-copy">
          {isRequestingPermission
            ? 'Approve the browser microphone prompt to begin recording. Nothing is recorded until you grant permission.'
            : isStopped
              ? 'Recording stopped immediately. Media tracks and timer are cleared.'
              : 'Microphone is recording in periodic browser segments (~10s target) while this screen stays open.'}
        </p>

        <div className="sos-media-pills">
          <span
            className={`sos-pill ${
              isRequestingPermission
                ? 'sos-pill--soft'
                : isStopped
                  ? 'sos-pill--muted'
                  : 'sos-pill--green'
            }`}
          >
            <MicIcon size={13} />
            <span>
              {isRequestingPermission
                ? 'Audio: Waiting permission'
                : isStopped
                  ? 'Audio: Stopped'
                  : 'Audio: Recording'}
            </span>
          </span>
          <span className="sos-pill sos-pill--soft">
            {videoEnabled ? <VideoIcon size={13} /> : <VideoOffIcon size={13} />}
            <span>Optional video: {videoEnabled ? 'Enabled' : 'Off'}</span>
          </span>
          <span className={encBadge.cls}>
            <LockIcon size={13} />
            <span>Encryption: {encBadge.label}</span>
          </span>
        </div>

        <p className="sos-meta-label">
          Locally recorded segments: {segmentCount} · Encrypted: {encryptedCount} · Demo uploaded: {uploadedCount}
        </p>

        <div className="sos-hero-actions">
          {isRequestingPermission ? (
            <button
              type="button"
              className="sos-primary-pill"
              onClick={onStop}
            >
              <CloseIcon size={18} />
              <span>Cancel</span>
            </button>
          ) : isStopped ? (
            <button
              type="button"
              className="sos-primary-pill"
              onClick={onResetToIdle}
            >
              <span>Return to Sync notes</span>
            </button>
          ) : (
            <button
              type="button"
              className="sos-primary-pill sos-primary-pill--stop"
              onClick={onStop}
            >
              <StopCircleIcon size={18} />
              <span>Stop recording</span>
            </button>
          )}
        </div>
      </section>

      {!isRequestingPermission ? (
        <section className="sos-card" aria-label="Optional live GPS location sharing" aria-live="polite">
          <div className="sos-card__header">
            <div className="sos-card__title-group">
              <h2 className="sos-card__title">Live location (Optional)</h2>
            </div>
            <span className={gpsBadge.cls}>
              {liveLocationStatus === 'sharing' ? (
                <span className="sos-live-dot" aria-hidden="true" />
              ) : null}
              <span>{gpsBadge.label}</span>
            </span>
          </div>

          {liveLocationStatus === 'sharing' ? (
            <div className="sos-gps-status">
              <p className="sos-muted-copy">
                Live browser location updates are held in memory only for this active SOS session (delivery to trusted contacts awaits backend integration).
              </p>
              <p className="sos-placeholder-note">
                Latest update: {liveLocationUpdatedAt ? formatUpdateTime(liveLocationUpdatedAt) : 'Updating...'}
                {liveLocationAccuracy !== null ? ` · Accuracy ~${liveLocationAccuracy} m` : ''}
              </p>
            </div>
          ) : liveLocationStatus === 'requesting_permission' ? (
            <p className="sos-muted-copy">
              Waiting for your browser location permission. Your manual location preset ({locationLabel}) remains active as fallback.
            </p>
          ) : (
            <p className="sos-muted-copy">
              {liveLocationError ??
                'GPS is off by default. Turn on only if you want to share your live location with trusted contacts during this emergency. Manual location fallback remains active.'}
            </p>
          )}

          {!isStopped ? (
            <div className="sos-gps-actions">
              {isLiveSharingActive ? (
                <button
                  type="button"
                  className="sos-soft-btn sos-soft-btn--danger"
                  onClick={onStopLiveLocation}
                >
                  Stop sharing
                </button>
              ) : (
                <button
                  type="button"
                  className="sos-soft-btn"
                  onClick={onStartLiveLocation}
                  disabled={!liveLocationSupported}
                >
                  Share live location
                </button>
              )}
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="sos-card sos-row-card" aria-label="Manual location fallback">
        <div className="sos-row-card__left">
          <span className="sos-circle-icon">
            <MapPinIcon size={18} />
          </span>
          <div>
            <p className="sos-meta-label">Manual location fallback · No GPS</p>
            <p className="sos-location-value">{locationLabel}</p>
          </div>
        </div>
        <span className="sos-pill sos-pill--soft">Fallback active</span>
      </section>

      <section className="sos-card" aria-label="Evidence and alert pipeline status">
        <div className="sos-card__header">
          <h2 className="sos-card__title">Pipeline status</h2>
          <span className="sos-pill sos-pill--muted">
            {uploadStatus === 'disabled' ? 'Local only' : 'Demo API only'}
          </span>
        </div>

        <div className="sos-delivery-list">
          <div className="sos-delivery-row">
            <div>
              <p className="sos-contact-item__name">1. Locally recorded</p>
              <p className="sos-contact-item__meta">
                {segmentCount === 0
                  ? 'Waiting for first finalized browser segment.'
                  : `${segmentCount} segment(s) emitted by MediaRecorder.`}
              </p>
            </div>
            <span className="sos-pill sos-pill--soft">{segmentCount}</span>
          </div>

          <div className="sos-delivery-row">
            <div>
              <p className="sos-contact-item__name">2. Client-side encrypted</p>
              <p className="sos-contact-item__meta">
                {encryptionState === 'disabled'
                  ? 'Disabled — enable Demo Vault Upload with a passphrase in Idle to encrypt.'
                  : encryptionFailedCount > 0
                    ? `${encryptedCount} encrypted, ${encryptionFailedCount} failed: ${encryptionError ?? 'Client-side encryption failed.'}`
                    : `${encryptedCount} segment(s) hashed (SHA-256) & encrypted (AES-256-GCM) in browser.`}
              </p>
            </div>
            <span className={encBadge.cls}>{encBadge.label}</span>
          </div>

          <div className="sos-delivery-row">
            <div>
              <p className="sos-contact-item__name">3. Uploaded (demo Evidence API)</p>
              <p className="sos-contact-item__meta">
                {uploadStatus === 'disabled'
                  ? 'Disabled — no ciphertext uploaded.'
                  : uploadError
                    ? `${uploadError}${uploadedCount > 0 ? ` (${uploadedCount} uploaded)` : ''}`
                    : lastUploadedId
                      ? `Demo ciphertext sent (${uploadedCount} ok, latest ${lastUploadedId}).`
                      : 'Sends ciphertext only via POST /api/evidence (source=recording).'}
              </p>
            </div>
            <span className={upBadge.cls}>{upBadge.label}</span>
          </div>

          <div className="sos-delivery-row">
            <div>
              <p className="sos-contact-item__name">4. Permanent Vault storage</p>
              <p className="sos-contact-item__meta">
                Not permanently stored — current backend holds items in temporary memory for demo-user only.
              </p>
            </div>
            <span className="sos-pill sos-pill--muted">Demo memory</span>
          </div>

          <div className="sos-delivery-row">
            <div>
              <p className="sos-contact-item__name">5. Alert request &amp; SMS</p>
              <p className="sos-contact-item__meta">{requestInfo.detail}</p>
            </div>
            <span className={requestInfo.cls}>{requestInfo.badge}</span>
          </div>
        </div>

        {failedCount > 0 ? (
          <div className="sos-retry-row">
            <span className="sos-error-card__text">
              {failedCount} encrypted segment upload(s) failed.
            </span>
            <button
              type="button"
              className="sos-soft-btn"
              onClick={onRetryFailedUploads}
              disabled={isUploadProcessing}
            >
              {isUploadProcessing ? 'Retrying...' : 'Retry failed'}
            </button>
          </div>
        ) : permanentFailedCount > 0 ? (
          <div className="sos-retry-row">
            <span className="sos-error-card__text">
              {permanentFailedCount} segment(s) could not be uploaded (non-retryable).
            </span>
          </div>
        ) : null}
      </section>

      <section className="sos-card" aria-label="Trusted contacts delivery status">
        <div className="sos-card__header">
          <div className="sos-card__title-group">
            <h2 className="sos-card__title">Trusted contacts</h2>
            <span className="sos-pill sos-pill--muted">Demo</span>
          </div>
          <span className={statusPillClass(overallAlertStatus)}>
            {statusLabel(overallAlertStatus)}
          </span>
        </div>

        {selectedContacts.length === 0 ? (
          <p className="sos-empty-note">
            No contacts selected. Alerts are disabled in this stage.
          </p>
        ) : (
          <div className="sos-delivery-list">
            {selectedContacts.map((contact) => (
              <div key={contact.id} className="sos-delivery-row">
                <div>
                  <p className="sos-contact-item__name">{contact.shortName}</p>
                  <p className="sos-contact-item__meta">
                    {contactSubtext(contact.deliveryStatus)}
                  </p>
                </div>
                <span className={statusPillClass(contact.deliveryStatus)}>
                  {statusLabel(contact.deliveryStatus)}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="sos-legend-row" aria-label="Delivery state legend">
          <span className="sos-legend-row__label">States:</span>
          <span className="sos-pill sos-pill--muted">Not sent</span>
          <span className="sos-pill sos-pill--soft">Pending</span>
          <span className="sos-pill sos-pill--green">Sent (Confirmed)</span>
          <span className="sos-pill sos-pill--danger">Failed</span>
        </div>
      </section>

      <div className="sos-notice-card">
        <InfoIcon size={16} className="sos-disclosure__icon" />
        <p>
          Your browser displays its microphone or camera indicator while recording.
          Recording is never hidden and stops if you switch tabs, background the app,
          lock your screen, or close the tab.
        </p>
      </div>
    </div>
  );
}
