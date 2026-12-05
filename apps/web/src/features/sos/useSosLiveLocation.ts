import { useCallback, useEffect, useRef, useState } from 'react';

export type LiveLocationStatus =
  | 'disabled'
  | 'requesting_permission'
  | 'sharing'
  | 'denied'
  | 'unavailable'
  | 'error'
  | 'stopped';

export type LiveLocationCoordinates = {
  lat: number;
  lng: number;
  accuracyMeters: number | null;
  updatedAt: string;
};

const GEOLOCATION_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 15_000,
  maximumAge: 0,
};

function isGeolocationSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'geolocation' in navigator &&
    typeof navigator.geolocation.watchPosition === 'function' &&
    typeof navigator.geolocation.clearWatch === 'function'
  );
}

function mapGeolocationError(error: GeolocationPositionError): {
  status: Extract<LiveLocationStatus, 'denied' | 'unavailable' | 'error'>;
  message: string;
} {
  if (error.code === error.PERMISSION_DENIED) {
    return {
      status: 'denied',
      message:
        'Location permission was denied. Your manual location preset remains active as fallback.',
    };
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return {
      status: 'unavailable',
      message:
        'Live location is currently unavailable on this device. Your manual location preset remains active.',
    };
  }
  if (error.code === error.TIMEOUT) {
    return {
      status: 'error',
      message:
        'Live location request timed out. You can try again or rely on your manual location preset.',
    };
  }
  return {
    status: 'error',
    message:
      'Could not read live location. Your manual location preset remains active.',
  };
}

/**
 * Optional, explicit live GPS hook for active SOS sessions only.
 *
 * Privacy guarantees:
 * - Off by default; never runs on page load or in the background.
 * - Starts only when the user explicitly triggers startSharing().
 * - Keeps latest coordinates strictly in a ref (never persisted, never logged,
 *   never sent to a nonexistent endpoint).
 * - Always clears watchPosition on stop, tab-hidden, pagehide, and unmount.
 */
export function useSosLiveLocation() {
  const isSupported = isGeolocationSupported();

  const [status, setStatus] = useState<LiveLocationStatus>('disabled');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const watchIdRef = useRef<number | null>(null);
  const sessionIdRef = useRef(0);
  const unmountedRef = useRef(false);
  const statusRef = useRef<LiveLocationStatus>(status);
  statusRef.current = status;
  // Kept in memory only; cleared on stop/reset/pagehide/unmount
  const latestCoordsRef = useRef<LiveLocationCoordinates | null>(null);

  const clearActiveWatch = useCallback(() => {
    sessionIdRef.current += 1;
    const watchId = watchIdRef.current;
    watchIdRef.current = null;
    if (watchId !== null && isGeolocationSupported()) {
      try {
        navigator.geolocation.clearWatch(watchId);
      } catch {
        /* ignore clearWatch errors during cleanup */
      }
    }
    latestCoordsRef.current = null;
  }, []);

  const startSharing = useCallback(() => {
    if (!isGeolocationSupported()) {
      clearActiveWatch();
      if (!unmountedRef.current) {
        setStatus('unavailable');
        setLastUpdatedAt(null);
        setAccuracyMeters(null);
        setErrorMessage(
          'Live location is not supported in this browser. Your manual location preset remains active.',
        );
      }
      return;
    }

    clearActiveWatch();
    const sessionId = ++sessionIdRef.current;

    if (!unmountedRef.current) {
      setErrorMessage(null);
      setLastUpdatedAt(null);
      setAccuracyMeters(null);
      setStatus('requesting_permission');
    }

    try {
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          if (unmountedRef.current || sessionId !== sessionIdRef.current) {
            return;
          }
          const updatedAt = new Date().toISOString();
          const accuracy =
            typeof position.coords.accuracy === 'number' &&
            Number.isFinite(position.coords.accuracy)
              ? Math.round(position.coords.accuracy)
              : null;

          latestCoordsRef.current = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracyMeters: accuracy,
            updatedAt,
          };

          setStatus('sharing');
          setLastUpdatedAt(updatedAt);
          setAccuracyMeters(accuracy);
          setErrorMessage(null);
        },
        (geoError) => {
          if (unmountedRef.current || sessionId !== sessionIdRef.current) {
            return;
          }
          clearActiveWatch();
          const mapped = mapGeolocationError(geoError);
          setStatus(mapped.status);
          setLastUpdatedAt(null);
          setAccuracyMeters(null);
          setErrorMessage(mapped.message);
        },
        GEOLOCATION_OPTIONS,
      );

      // If cleaned up synchronously during watchPosition setup, clear immediately
      if (unmountedRef.current || sessionId !== sessionIdRef.current) {
        try {
          navigator.geolocation.clearWatch(watchId);
        } catch {
          /* ignore */
        }
        return;
      }

      watchIdRef.current = watchId;
    } catch {
      clearActiveWatch();
      if (!unmountedRef.current) {
        setStatus('error');
        setErrorMessage(
          'Could not start live location sharing. Your manual location preset remains active.',
        );
      }
    }
  }, [clearActiveWatch]);

  const stopSharing = useCallback(
    (reason?: string) => {
      const currentStatus = statusRef.current;
      const hadWatchOrActive =
        watchIdRef.current !== null ||
        currentStatus === 'sharing' ||
        currentStatus === 'requesting_permission';

      clearActiveWatch();
      if (!unmountedRef.current && hadWatchOrActive) {
        setStatus('stopped');
        setLastUpdatedAt(null);
        setAccuracyMeters(null);
        setErrorMessage(reason ?? null);
      }
    },
    [clearActiveWatch],
  );

  const resetLocation = useCallback(() => {
    clearActiveWatch();
    if (!unmountedRef.current) {
      setStatus('disabled');
      setLastUpdatedAt(null);
      setAccuracyMeters(null);
      setErrorMessage(null);
    }
  }, [clearActiveWatch]);

  // Never track in background: stop immediately if tab is switched or hidden
  useEffect(() => {
    if (status !== 'sharing' && status !== 'requesting_permission') return;

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        clearActiveWatch();
        if (!unmountedRef.current) {
          setStatus('stopped');
          setLastUpdatedAt(null);
          setAccuracyMeters(null);
          setErrorMessage(
            'Live location sharing stopped because the tab was hidden (no background tracking).',
          );
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [status, clearActiveWatch]);

  // Cleanup on pagehide (including Quick Exit) and component unmount
  useEffect(() => {
    unmountedRef.current = false;
    const onPageHide = () => {
      clearActiveWatch();
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      unmountedRef.current = true;
      window.removeEventListener('pagehide', onPageHide);
      clearActiveWatch();
    };
  }, [clearActiveWatch]);

  return {
    isSupported,
    status,
    lastUpdatedAt,
    accuracyMeters,
    errorMessage,
    startSharing,
    stopSharing,
    resetLocation,
  };
}
