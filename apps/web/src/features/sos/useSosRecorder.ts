import { useCallback, useEffect, useRef, useState } from 'react';
import { RECORDING_TIMESLICE_MS } from './types';
import type { CapturedSegment } from './useSosVaultUpload';

export type RecorderStatus = 'idle' | 'requesting' | 'recording' | 'stopped' | 'error';

export type StartRecordingOptions = {
  includeVideo: boolean;
};

type UseSosRecorderOptions = {
  /** Called if recording stops unexpectedly (tab hidden, track ended, or recorder error) */
  onUnexpectedStop?: (reason: string, isError?: boolean) => void;
  /** Called when MediaRecorder emits a finalized non-empty segment */
  onSegmentCaptured?: (segment: CapturedSegment) => void;
};

function checkMediaRecorderSupport(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  );
}

function pickSupportedMimeType(includeVideo: boolean): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }

  const candidates = includeVideo
    ? ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4']
    : ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

  return candidates.find((mime) => MediaRecorder.isTypeSupported(mime));
}

function stopStreamTracks(stream: MediaStream | null) {
  if (!stream) return;
  for (const track of stream.getTracks()) {
    track.onended = null;
    try {
      track.stop();
    } catch {
      /* ignore track stop errors during cleanup */
    }
  }
}

function mapMediaError(error: unknown, includeVideo: boolean): string {
  const mediaLabel = includeVideo ? 'microphone and camera' : 'microphone';

  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
      return `Browser ${mediaLabel} permission was denied. Allow access in your browser settings to record, or use Call 7711.`;
    }
    if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      return `No ${mediaLabel} was found on this device.`;
    }
    if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
      return `Your ${mediaLabel} is busy or unavailable in another app.`;
    }
    if (error.name === 'OverconstrainedError') {
      return `Requested ${mediaLabel} settings are not supported on this device.`;
    }
    if (error.name === 'SecurityError') {
      return 'Recording requires a secure HTTPS connection (or localhost).';
    }
  }

  return `Could not start ${mediaLabel} recording. Check browser permissions and try again.`;
}

/**
 * Manages browser MediaRecorder permission, periodic segment capture (~10s target,
 * browser timing varies), elapsed timer, tab-visibility/pagehide stop, and cleanup.
 * Never accumulates Blob arrays in memory; delegates finalized segments via onSegmentCaptured.
 */
export function useSosRecorder({
  onUnexpectedStop,
  onSegmentCaptured,
}: UseSosRecorderOptions = {}) {
  const isSupported = checkMediaRecorderSupport();

  const [status, setStatus] = useState<RecorderStatus>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [segmentCount, setSegmentCount] = useState(0);
  const [activeVideo, setActiveVideo] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<number | null>(null);
  const sessionIdRef = useRef(0);
  const abortIdRef = useRef(0);
  const segmentIndexRef = useRef(0);
  const isRequestingRef = useRef(false);
  const unmountedRef = useRef(false);
  const onUnexpectedStopRef = useRef(onUnexpectedStop);
  onUnexpectedStopRef.current = onUnexpectedStop;
  const onSegmentCapturedRef = useRef(onSegmentCaptured);
  onSegmentCapturedRef.current = onSegmentCaptured;

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseMediaResources = useCallback(
    (options: { flushFinalSegment?: boolean } = {}) => {
      const flushFinal = options.flushFinalSegment === true;
      isRequestingRef.current = false;
      sessionIdRef.current += 1;
      if (!flushFinal) {
        abortIdRef.current += 1;
      }
      stopTimer();

      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (recorder) {
        if (!flushFinal) {
          recorder.ondataavailable = null;
          recorder.onerror = null;
          recorder.onstop = null;
        } else {
          recorder.onerror = null;
          recorder.onstop = () => {
            recorder.ondataavailable = null;
            recorder.onstop = null;
          };
        }

        if (recorder.state !== 'inactive') {
          try {
            recorder.stop();
          } catch {
            /* ignore stop errors during cleanup */
          }
        } else if (flushFinal) {
          recorder.ondataavailable = null;
          recorder.onstop = null;
        }
      }

      const stream = streamRef.current;
      streamRef.current = null;
      stopStreamTracks(stream);
    },
    [stopTimer],
  );

  const cancelPending = useCallback(() => {
    // Guard: never invalidate an already-active recording session
    if (!isRequestingRef.current) {
      return;
    }
    isRequestingRef.current = false;
    sessionIdRef.current += 1;
    abortIdRef.current += 1;
    stopTimer();
    if (!unmountedRef.current) {
      setStatus((prev) => (prev === 'requesting' ? 'idle' : prev));
    }
  }, [stopTimer]);

  const startRecording = useCallback(
    async ({ includeVideo }: StartRecordingOptions): Promise<boolean> => {
      if (!checkMediaRecorderSupport()) {
        if (!unmountedRef.current) {
          setStatus('error');
          setErrorMessage(
            'This browser does not support audio/video recording. You can still use Call 7711.',
          );
        }
        return false;
      }

      releaseMediaResources({ flushFinalSegment: false });
      isRequestingRef.current = true;
      const sessionId = ++sessionIdRef.current;
      const abortId = abortIdRef.current;
      segmentIndexRef.current = 0;

      if (!unmountedRef.current) {
        setErrorMessage(null);
        setElapsedSeconds(0);
        setSegmentCount(0);
        setActiveVideo(false);
        setStatus('requesting');
      }

      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: includeVideo ? { facingMode: 'environment' } : false,
        });
      } catch (err) {
        isRequestingRef.current = false;
        if (unmountedRef.current || sessionId !== sessionIdRef.current) {
          return false;
        }
        setStatus('error');
        setErrorMessage(mapMediaError(err, includeVideo));
        return false;
      }

      if (unmountedRef.current || sessionId !== sessionIdRef.current) {
        isRequestingRef.current = false;
        stopStreamTracks(stream);
        return false;
      }

      const mimeType = pickSupportedMimeType(includeVideo);
      let recorder: MediaRecorder;
      try {
        recorder = mimeType
          ? new MediaRecorder(stream, { mimeType })
          : new MediaRecorder(stream);
      } catch (err) {
        isRequestingRef.current = false;
        stopStreamTracks(stream);
        if (!unmountedRef.current && sessionId === sessionIdRef.current) {
          setStatus('error');
          setErrorMessage(mapMediaError(err, includeVideo));
        }
        return false;
      }

      streamRef.current = stream;
      recorderRef.current = recorder;
      setActiveVideo(includeVideo && stream.getVideoTracks().length > 0);

      for (const track of stream.getTracks()) {
        track.onended = () => {
          if (unmountedRef.current || sessionId !== sessionIdRef.current) {
            return;
          }
          releaseMediaResources({ flushFinalSegment: true });
          setStatus('stopped');
          const reason =
            'Recording stopped because microphone/camera access ended.';
          setErrorMessage(reason);
          onUnexpectedStopRef.current?.(reason, false);
        };
      }

      recorder.ondataavailable = (event: BlobEvent) => {
        if (unmountedRef.current || abortId !== abortIdRef.current) {
          return;
        }
        if (event.data && event.data.size > 0) {
          segmentIndexRef.current += 1;
          const segmentIndex = segmentIndexRef.current;
          setSegmentCount((count) => count + 1);
          onSegmentCapturedRef.current?.({
            blob: event.data,
            sessionId,
            segmentIndex,
            capturedAt: new Date().toISOString(),
          });
        }
      };

      recorder.onerror = () => {
        if (unmountedRef.current || sessionId !== sessionIdRef.current) {
          return;
        }
        releaseMediaResources({ flushFinalSegment: false });
        setStatus('error');
        const reason = 'Browser recording encountered an error and stopped.';
        setErrorMessage(reason);
        onUnexpectedStopRef.current?.(reason, true);
      };

      recorder.onstop = () => {
        if (unmountedRef.current || sessionId !== sessionIdRef.current) {
          return;
        }
        releaseMediaResources({ flushFinalSegment: false });
        setStatus('stopped');
        const reason = 'Recording stopped by the browser.';
        setErrorMessage(reason);
        onUnexpectedStopRef.current?.(reason, false);
      };

      try {
        recorder.start(RECORDING_TIMESLICE_MS);
      } catch (err) {
        releaseMediaResources({ flushFinalSegment: false });
        if (!unmountedRef.current) {
          setStatus('error');
          setErrorMessage(mapMediaError(err, includeVideo));
        }
        return false;
      }

      if (unmountedRef.current || sessionId !== sessionIdRef.current) {
        releaseMediaResources({ flushFinalSegment: false });
        return false;
      }

      isRequestingRef.current = false;
      setStatus('recording');
      timerRef.current = window.setInterval(() => {
        if (unmountedRef.current || sessionId !== sessionIdRef.current) {
          stopTimer();
          return;
        }
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);

      return true;
    },
    [releaseMediaResources, stopTimer],
  );

  const stopRecording = useCallback(() => {
    releaseMediaResources({ flushFinalSegment: true });
    if (!unmountedRef.current) {
      setStatus('stopped');
    }
  }, [releaseMediaResources]);

  const clearError = useCallback(() => {
    setErrorMessage(null);
    setStatus((prev) => (prev === 'error' ? 'idle' : prev));
  }, []);

  const resetRecorder = useCallback(() => {
    releaseMediaResources({ flushFinalSegment: false });
    if (!unmountedRef.current) {
      setElapsedSeconds(0);
      setSegmentCount(0);
      setActiveVideo(false);
      setErrorMessage(null);
      setStatus('idle');
    }
  }, [releaseMediaResources]);

  useEffect(() => {
    if (status !== 'recording') return;

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        releaseMediaResources({ flushFinalSegment: true });
        if (!unmountedRef.current) {
          setStatus('stopped');
          const reason =
            'Recording stopped because you switched tabs or hid the browser.';
          setErrorMessage(reason);
          onUnexpectedStopRef.current?.(reason, false);
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [status, releaseMediaResources]);

  useEffect(() => {
    unmountedRef.current = false;
    const onPageHide = () => {
      releaseMediaResources({ flushFinalSegment: false });
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      unmountedRef.current = true;
      window.removeEventListener('pagehide', onPageHide);
      releaseMediaResources({ flushFinalSegment: false });
    };
  }, [releaseMediaResources]);

  return {
    isSupported,
    status,
    elapsedSeconds,
    segmentCount,
    activeVideo,
    errorMessage,
    startRecording,
    stopRecording,
    cancelPending,
    clearError,
    resetRecorder,
  };
}
