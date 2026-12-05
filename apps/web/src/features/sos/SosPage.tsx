import { useCallback, useEffect, useRef, useState } from 'react';
import { SosActiveView } from './SosActiveView';
import { SosCountdownView } from './SosCountdownView';
import { SosDetailsView } from './SosDetailsView';
import { SosHeader } from './SosHeader';
import { SosIdleView } from './SosIdleView';
import { SosPrivacySheet } from './SosPrivacySheet';
import {
  COUNTDOWN_SECONDS,
  DEMO_TRUSTED_CONTACTS,
  MAX_TRUSTED_CONTACTS,
  type LocationPresetKey,
  type SosFlowState,
  type SosSubView,
  type SosTrustedContact,
} from './types';
import { useSosLiveLocation } from './useSosLiveLocation';
import { useSosRecorder } from './useSosRecorder';
import { useSosVaultUpload, type CapturedSegment } from './useSosVaultUpload';
import './sos.css';

type DevPreviewOverride = null | 'idle' | 'countdown' | 'recording' | 'stopped' | 'details';

/**
 * Owner: Hiwot — FE-14 / FE-15 / FE-16 · see docs/features/F4-sos.md
 * Stage 2: Connects finalized MediaRecorder segments to shared vault-crypto.ts
 * and demo POST /api/evidence (synthetic data only until backend auth & Supabase vault land).
 */
export function SosPage() {
  const [flowState, setFlowState] = useState<SosFlowState>('idle');
  const [subView, setSubView] = useState<SosSubView>('main');
  const [countdownSeconds, setCountdownSeconds] = useState(COUNTDOWN_SECONDS);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const [locationPreset, setLocationPreset] = useState<LocationPresetKey>('Home');
  const [locationLabel, setLocationLabel] = useState<string>('Home');
  const [contacts, setContacts] = useState<SosTrustedContact[]>(DEMO_TRUSTED_CONTACTS);

  const [videoEnabled, setVideoEnabled] = useState(false);
  const [demoUploadEnabled, setDemoUploadEnabled] = useState(false);
  // In-memory only: never persisted to localStorage, sessionStorage, cookies, or server
  const [vaultPassphrase, setVaultPassphrase] = useState('');
  const [safeWordEnabled, setSafeWordEnabled] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [devPreview, setDevPreview] = useState<DevPreviewOverride>(null);
  const countdownTimerRef = useRef<number | null>(null);

  const passphraseRef = useRef(vaultPassphrase);
  passphraseRef.current = vaultPassphrase;
  const demoUploadEnabledRef = useRef(demoUploadEnabled);
  demoUploadEnabledRef.current = demoUploadEnabled;

  const vaultUpload = useSosVaultUpload(demoUploadEnabled);
  const liveLocation = useSosLiveLocation();

  const handleSegmentCaptured = useCallback(
    (segment: CapturedSegment) => {
      if (!demoUploadEnabledRef.current) return;
      const passphrase = passphraseRef.current.trim();
      if (!passphrase) return;
      vaultUpload.enqueueSegment(segment, passphrase);
    },
    [vaultUpload.enqueueSegment],
  );

  const recorder = useSosRecorder({
    onUnexpectedStop: (reason, isError) => {
      setStatusNotice(reason);
      setFlowState(isError ? 'idle' : 'stopped');
    },
    onSegmentCaptured: handleSegmentCaptured,
  });

  const clearCountdownTimer = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
  }, []);

  const selectedContacts = contacts.filter((c) => c.selected);

  // Clear in-memory passphrase on pagehide / unmount (including Quick Exit)
  useEffect(() => {
    const clearSecret = () => setVaultPassphrase('');
    window.addEventListener('pagehide', clearSecret);
    return () => {
      window.removeEventListener('pagehide', clearSecret);
      setVaultPassphrase('');
    };
  }, []);

  // Safety guard: never leave UI stuck in 'recording' if recorder errored or stopped
  useEffect(() => {
    if (flowState === 'recording' && recorder.status !== 'recording') {
      liveLocation.stopSharing();
      if (recorder.status === 'error') {
        setFlowState('idle');
      } else if (recorder.status === 'stopped') {
        setFlowState('stopped');
      }
    } else if (flowState !== 'recording') {
      liveLocation.stopSharing();
    }
  }, [flowState, recorder.status, liveLocation.stopSharing]);

  // Run 5-second countdown and request media permissions only when it finishes
  useEffect(() => {
    if (flowState !== 'countdown') {
      clearCountdownTimer();
      return;
    }

    let cancelled = false;
    let transitionedToRecording = false;
    setCountdownSeconds(COUNTDOWN_SECONDS);
    let remaining = COUNTDOWN_SECONDS;

    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setCountdownSeconds(remaining);
        return;
      }

      clearCountdownTimer();
      setCountdownSeconds(0);

      void (async () => {
        const started = await recorder.startRecording({ includeVideo: videoEnabled });
        if (cancelled) {
          if (started) {
            recorder.resetRecorder();
          }
          return;
        }
        if (started) {
          transitionedToRecording = true;
          setStatusNotice(null);
          setFlowState('recording');
        } else {
          setFlowState('idle');
        }
      })();
    }, 1000);

    return () => {
      cancelled = true;
      clearCountdownTimer();
      if (!transitionedToRecording) {
        recorder.cancelPending();
      }
    };
  }, [
    flowState,
    videoEnabled,
    clearCountdownTimer,
    recorder.startRecording,
    recorder.cancelPending,
    recorder.resetRecorder,
  ]);

  const handleSelectPreset = (preset: Exclude<LocationPresetKey, 'Custom'>) => {
    setLocationPreset(preset);
    setLocationLabel(preset);
  };

  const handleApplyCustomLocation = (customLabel: string) => {
    setLocationPreset('Custom');
    setLocationLabel(customLabel);
  };

  const handleToggleContact = (contactId: string) => {
    setContacts((prev) => {
      const target = prev.find((c) => c.id === contactId);
      if (!target) return prev;
      const currentlySelected = prev.filter((c) => c.selected).length;
      if (!target.selected && currentlySelected >= MAX_TRUSTED_CONTACTS) {
        return prev;
      }
      return prev.map((c) =>
        c.id === contactId ? { ...c, selected: !c.selected } : c,
      );
    });
  };

  const handleToggleDemoUpload = () => {
    setValidationError(null);
    setDemoUploadEnabled((prev) => {
      const next = !prev;
      if (!next) {
        setVaultPassphrase('');
        vaultUpload.resetUploadState();
      }
      return next;
    });
  };

  const handleStartCountdown = () => {
    setDevPreview(null);
    setStatusNotice(null);
    setValidationError(null);
    recorder.clearError();

    if (demoUploadEnabled && vaultPassphrase.trim().length === 0) {
      setValidationError(
        'Enter a vault passphrase or turn off Demo Vault Upload before starting.',
      );
      return;
    }

    vaultUpload.resetUploadState();
    liveLocation.resetLocation();
    setSubView('main');
    setFlowState('countdown');
  };

  const handleCancelCountdown = () => {
    clearCountdownTimer();
    recorder.cancelPending();
    liveLocation.resetLocation();
    setCountdownSeconds(COUNTDOWN_SECONDS);
    setFlowState('idle');
  };

  const handleStopRecording = () => {
    recorder.stopRecording();
    liveLocation.stopSharing();
    setFlowState('stopped');
  };

  const handleResetToIdle = () => {
    recorder.resetRecorder();
    vaultUpload.resetUploadState();
    liveLocation.resetLocation();
    setVaultPassphrase('');
    setStatusNotice(null);
    setFlowState('idle');
  };

  const handleDevPreviewSelect = (mode: DevPreviewOverride) => {
    if (mode === null) {
      setDevPreview(null);
      return;
    }
    clearCountdownTimer();
    if (recorder.status === 'recording') {
      recorder.stopRecording();
    }
    setDevPreview(mode);
  };

  const effectiveSubView: SosSubView =
    import.meta.env.DEV && devPreview === 'details'
      ? 'details'
      : import.meta.env.DEV && devPreview !== null
        ? 'main'
        : subView;

  const effectiveFlowState: SosFlowState =
    import.meta.env.DEV && devPreview !== null && devPreview !== 'details'
      ? devPreview
      : flowState;

  const isPreviewMode = import.meta.env.DEV && devPreview !== null;

  const headerTitle =
    effectiveSubView === 'details' ? 'SOS assistance details' : 'Need help now?';

  const isWaitingForMicPermission =
    !isPreviewMode &&
    effectiveFlowState === 'countdown' &&
    recorder.status === 'requesting';

  const showBackButton =
    effectiveSubView === 'details' || effectiveFlowState === 'countdown';

  const handleHeaderBack = () => {
    if (isPreviewMode) {
      setDevPreview(null);
      return;
    }
    if (subView === 'details') {
      setSubView('main');
      return;
    }
    if (flowState === 'countdown') {
      handleCancelCountdown();
    }
  };

  const combinedIdleError = validationError || recorder.errorMessage;

  return (
    <section className="sos-page" aria-label="Sync notes">
      <SosHeader
        title={headerTitle}
        showBack={showBackButton}
        onBack={handleHeaderBack}
        backLabel={
          effectiveSubView === 'details'
            ? 'Back to Sync notes'
            : 'Cancel countdown'
        }
        onOpenPrivacy={() => setPrivacyOpen(true)}
      />

      {effectiveSubView === 'details' ? (
        <SosDetailsView
          locationPreset={locationPreset}
          locationLabel={locationLabel}
          onSelectPreset={handleSelectPreset}
          onApplyCustomLocation={handleApplyCustomLocation}
          contacts={contacts}
          onToggleContact={handleToggleContact}
        />
      ) : effectiveFlowState === 'idle' ? (
        <SosIdleView
          locationLabel={locationLabel}
          selectedContacts={selectedContacts}
          videoEnabled={videoEnabled}
          onToggleVideo={() => setVideoEnabled((v) => !v)}
          demoUploadEnabled={demoUploadEnabled}
          onToggleDemoUpload={handleToggleDemoUpload}
          vaultPassphrase={vaultPassphrase}
          onPassphraseChange={(val) => {
            setValidationError(null);
            setVaultPassphrase(val);
          }}
          safeWordEnabled={safeWordEnabled}
          onToggleSafeWord={() => setSafeWordEnabled((v) => !v)}
          recordingSupported={recorder.isSupported}
          errorMessage={combinedIdleError}
          onDismissError={() => {
            setValidationError(null);
            recorder.clearError();
          }}
          onStartCountdown={handleStartCountdown}
          onOpenDetails={() => {
            setDevPreview(null);
            setSubView('details');
          }}
        />
      ) : effectiveFlowState === 'countdown' && !isWaitingForMicPermission ? (
        <SosCountdownView
          secondsLeft={isPreviewMode ? COUNTDOWN_SECONDS : countdownSeconds}
          totalSeconds={COUNTDOWN_SECONDS}
          locationLabel={locationLabel}
          onCancel={isPreviewMode ? () => setDevPreview(null) : handleCancelCountdown}
        />
      ) : (
        <SosActiveView
          isStopped={!isWaitingForMicPermission && effectiveFlowState === 'stopped'}
          isRequestingPermission={isWaitingForMicPermission}
          elapsedSeconds={isPreviewMode ? 0 : recorder.elapsedSeconds}
          segmentCount={isPreviewMode ? 0 : recorder.segmentCount}
          videoEnabled={isPreviewMode ? videoEnabled : isWaitingForMicPermission ? videoEnabled : recorder.activeVideo}
          encryptionState={isPreviewMode ? 'disabled' : vaultUpload.encryptionState}
          uploadStatus={isPreviewMode ? 'disabled' : vaultUpload.uploadStatus}
          encryptedCount={isPreviewMode ? 0 : vaultUpload.encryptedCount}
          encryptionFailedCount={isPreviewMode ? 0 : vaultUpload.encryptionFailedCount}
          encryptionError={isPreviewMode ? null : vaultUpload.encryptionError}
          uploadedCount={isPreviewMode ? 0 : vaultUpload.uploadedCount}
          failedCount={isPreviewMode ? 0 : vaultUpload.failedCount}
          permanentFailedCount={isPreviewMode ? 0 : vaultUpload.permanentFailedCount}
          lastUploadedId={isPreviewMode ? null : vaultUpload.lastUploadedId}
          uploadError={isPreviewMode ? null : vaultUpload.lastError}
          isUploadProcessing={isPreviewMode ? false : vaultUpload.isProcessing}
          onRetryFailedUploads={() => {
            if (!isPreviewMode) void vaultUpload.retryFailed();
          }}
          alertRequestStatus="disabled"
          overallAlertStatus="disabled"
          locationLabel={locationLabel}
          liveLocationStatus={isPreviewMode ? 'disabled' : liveLocation.status}
          liveLocationUpdatedAt={isPreviewMode ? null : liveLocation.lastUpdatedAt}
          liveLocationAccuracy={isPreviewMode ? null : liveLocation.accuracyMeters}
          liveLocationError={isPreviewMode ? null : liveLocation.errorMessage}
          liveLocationSupported={liveLocation.isSupported}
          onStartLiveLocation={() => {
            if (!isPreviewMode && effectiveFlowState === 'recording') {
              liveLocation.startSharing();
            }
          }}
          onStopLiveLocation={() => {
            if (!isPreviewMode) liveLocation.stopSharing();
          }}
          selectedContacts={selectedContacts}
          statusNotice={isPreviewMode ? 'UI preview only — MediaRecorder is inactive.' : statusNotice}
          onStop={
            isPreviewMode
              ? () => setDevPreview('stopped')
              : isWaitingForMicPermission
                ? handleCancelCountdown
                : handleStopRecording
          }
          onResetToIdle={isPreviewMode ? () => setDevPreview(null) : handleResetToIdle}
        />
      )}

      {import.meta.env.DEV ? (
        <aside className="sos-preview-bar" aria-label="Development UI state preview">
          <p className="sos-preview-bar__label">
            Dev-only UI preview (excluded from production builds; never starts recording or sends alerts)
          </p>
          <div className="sos-preview-bar__buttons">
            <button
              type="button"
              className={`sos-preview-chip ${devPreview === null ? 'is-active' : ''}`}
              onClick={() => handleDevPreviewSelect(null)}
            >
              Live
            </button>
            <button
              type="button"
              className={`sos-preview-chip ${devPreview === 'idle' ? 'is-active' : ''}`}
              onClick={() => handleDevPreviewSelect('idle')}
            >
              Idle
            </button>
            <button
              type="button"
              className={`sos-preview-chip ${devPreview === 'countdown' ? 'is-active' : ''}`}
              onClick={() => handleDevPreviewSelect('countdown')}
            >
              Countdown
            </button>
            <button
              type="button"
              className={`sos-preview-chip ${devPreview === 'recording' ? 'is-active' : ''}`}
              onClick={() => handleDevPreviewSelect('recording')}
            >
              Recording
            </button>
            <button
              type="button"
              className={`sos-preview-chip ${devPreview === 'stopped' ? 'is-active' : ''}`}
              onClick={() => handleDevPreviewSelect('stopped')}
            >
              Stopped
            </button>
            <button
              type="button"
              className={`sos-preview-chip ${devPreview === 'details' ? 'is-active' : ''}`}
              onClick={() => handleDevPreviewSelect('details')}
            >
              Location &amp; Contacts
            </button>
          </div>
        </aside>
      ) : null}

      <SosPrivacySheet
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
      />
    </section>
  );
}
