import { useCallback, useEffect, useRef, useState } from 'react';
import { uploadEvidence } from '../../lib/api';
import { encryptFile, type EncryptedFile } from '../../lib/vault-crypto';
import type { EncryptionState, RecordingUploadStatus } from './types';

export type CapturedSegment = {
  blob: Blob;
  sessionId: number;
  segmentIndex: number;
  capturedAt: string;
};

type QueuedPlainSegment = CapturedSegment & {
  segmentKey: string;
  passphrase: string;
};

type FailedEncryptedUpload = {
  segmentKey: string;
  deviceTime: string;
  encrypted: EncryptedFile;
};

const MAX_UPLOAD_BYTES = 12 * 1024 * 1024;
const PRE_ENCRYPT_MAX_BYTES = MAX_UPLOAD_BYTES - 1024;
const MAX_RETRY_CACHE = 5;

class OversizedSegmentError extends Error {
  constructor() {
    super('Recording segment exceeds the 12 MB upload limit and cannot be uploaded.');
    this.name = 'OversizedSegmentError';
  }
}

function base64ToUint8Array(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function extensionForMime(mime: string): string {
  if (mime.includes('mp4')) return 'mp4';
  if (mime.includes('ogg')) return 'ogg';
  return 'webm';
}

function buildEvidenceFormData(
  encrypted: EncryptedFile,
  deviceTime: string,
): FormData {
  const cipherBytes = base64ToUint8Array(encrypted.ciphertextB64);
  if (cipherBytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new OversizedSegmentError();
  }

  const cipherBlob = new Blob([cipherBytes], {
    type: 'application/octet-stream',
  });

  const fd = new FormData();
  fd.append('ciphertext', cipherBlob, `${encrypted.fileName}.enc`);
  fd.append('sha256', encrypted.sha256);
  fd.append('salt', encrypted.saltB64);
  fd.append('iv', encrypted.ivB64);
  fd.append('sizeBytes', String(encrypted.sizeBytes));
  fd.append('mime', encrypted.mime);
  fd.append('fileName', encrypted.fileName);
  fd.append('deviceTime', deviceTime);
  fd.append('source', 'recording');
  return fd;
}

/**
 * Encrypts finalized SOS MediaRecorder segments client-side using shared
 * vault-crypto.ts and uploads ciphertext to the demo Evidence API.
 *
 * Security notes:
 * - Passphrase is only accepted in-memory for the active call and never stored or sent.
 * - Plaintext Blob references are dropped immediately after encryptFile().
 * - Current /api/evidence backend uses demo-user & in-memory storage (synthetic data only).
 */
export function useSosVaultUpload(enabled: boolean) {
  const [encryptionState, setEncryptionState] = useState<EncryptionState>(
    enabled ? 'idle' : 'disabled',
  );
  const [uploadStatus, setUploadStatus] = useState<RecordingUploadStatus>(
    enabled ? 'idle' : 'disabled',
  );
  const [encryptedCount, setEncryptedCount] = useState(0);
  const [encryptionFailedCount, setEncryptionFailedCount] = useState(0);
  const [encryptionError, setEncryptionError] = useState<string | null>(null);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);
  const [permanentFailedCount, setPermanentFailedCount] = useState(0);
  const [lastUploadedId, setLastUploadedId] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const queueRef = useRef<QueuedPlainSegment[]>([]);
  const failedUploadsRef = useRef<FailedEncryptedUpload[]>([]);
  const seenKeysRef = useRef<Set<string>>(new Set());
  const processingRef = useRef(false);
  const generationRef = useRef(0);
  const unmountedRef = useRef(false);
  const uploadedCountRef = useRef(0);
  const permanentFailedRef = useRef(0);

  const syncUploadOutcome = useCallback(() => {
    const retryableCount = failedUploadsRef.current.length;
    const totalFailures = retryableCount + permanentFailedRef.current;
    setFailedCount(retryableCount);
    setPermanentFailedCount(permanentFailedRef.current);

    if (totalFailures > 0) {
      setUploadStatus(uploadedCountRef.current > 0 ? 'partial' : 'failed');
    } else if (uploadedCountRef.current > 0) {
      setUploadStatus('uploaded_demo');
      setLastError(null);
    } else {
      setUploadStatus('idle');
    }
  }, []);

  // Sync disabled vs idle when toggle changes while no work is active
  useEffect(() => {
    if (!enabled) {
      if (!processingRef.current && queueRef.current.length === 0) {
        setEncryptionState('disabled');
        setUploadStatus('disabled');
      }
      return;
    }
    setEncryptionState((prev) => (prev === 'disabled' ? 'idle' : prev));
    setUploadStatus((prev) => (prev === 'disabled' ? 'idle' : prev));
  }, [enabled]);

  const sendEncryptedItem = useCallback(
    async (
      item: FailedEncryptedUpload,
      generation: number,
    ): Promise<boolean> => {
      if (unmountedRef.current || generation !== generationRef.current) {
        return false;
      }
      setUploadStatus('uploading');

      try {
        const fd = buildEvidenceFormData(item.encrypted, item.deviceTime);
        const res = await uploadEvidence(fd);
        if (unmountedRef.current || generation !== generationRef.current) {
          return false;
        }
        uploadedCountRef.current += 1;
        setUploadedCount(uploadedCountRef.current);
        setLastUploadedId(res.id);
        syncUploadOutcome();
        return true;
      } catch (err) {
        if (unmountedRef.current || generation !== generationRef.current) {
          return false;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Encrypted segment upload failed.';
        setLastError(message);

        if (err instanceof OversizedSegmentError) {
          permanentFailedRef.current += 1;
        } else if (failedUploadsRef.current.length < MAX_RETRY_CACHE) {
          failedUploadsRef.current.push(item);
        } else {
          permanentFailedRef.current += 1;
        }

        syncUploadOutcome();
        return false;
      }
    },
    [syncUploadOutcome],
  );

  const processQueue = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    if (!unmountedRef.current) setIsProcessing(true);
    const generation = generationRef.current;

    try {
      while (queueRef.current.length > 0) {
        if (unmountedRef.current || generation !== generationRef.current) {
          break;
        }

        const next = queueRef.current.shift()!;

        // Pre-check segment size before spending PBKDF2 / AES-GCM CPU & memory
        if (next.blob.size > PRE_ENCRYPT_MAX_BYTES) {
          next.blob = new Blob([]);
          next.passphrase = '';
          permanentFailedRef.current += 1;
          setLastError(new OversizedSegmentError().message);
          syncUploadOutcome();
          continue;
        }

        const mime = next.blob.type || 'audio/webm';
        const ext = extensionForMime(mime);
        const fileName = `sos-seg-${String(next.segmentIndex).padStart(3, '0')}.${ext}`;
        const file = new File([next.blob], fileName, { type: mime });
        // Release plaintext Blob reference from queue item before async work
        next.blob = new Blob([]);

        setEncryptionState('encrypting');
        let encrypted: EncryptedFile;
        try {
          encrypted = await encryptFile(file, next.passphrase);
        } catch (err) {
          if (unmountedRef.current || generation !== generationRef.current) {
            break;
          }
          setEncryptionState('failed');
          setEncryptionFailedCount((c) => c + 1);
          setEncryptionError(
            err instanceof Error
              ? err.message
              : 'Client-side encryption failed.',
          );
          continue;
        } finally {
          next.passphrase = '';
        }

        if (unmountedRef.current || generation !== generationRef.current) {
          break;
        }

        setEncryptedCount((c) => c + 1);
        setEncryptionState('encrypted');

        await sendEncryptedItem(
          {
            segmentKey: next.segmentKey,
            deviceTime: next.capturedAt,
            encrypted,
          },
          generation,
        );
      }
    } finally {
      processingRef.current = false;
      if (!unmountedRef.current) setIsProcessing(false);
    }
  }, [sendEncryptedItem, syncUploadOutcome]);

  const enqueueSegment = useCallback(
    (segment: CapturedSegment, passphrase: string) => {
      if (!enabled || !passphrase) return;
      const segmentKey = `${segment.sessionId}-${segment.segmentIndex}`;
      if (seenKeysRef.current.has(segmentKey)) return;
      seenKeysRef.current.add(segmentKey);

      queueRef.current.push({
        ...segment,
        segmentKey,
        passphrase,
      });
      void processQueue();
    },
    [enabled, processQueue],
  );

  const retryFailed = useCallback(async () => {
    if (
      !enabled ||
      processingRef.current ||
      failedUploadsRef.current.length === 0
    ) {
      return;
    }

    processingRef.current = true;
    if (!unmountedRef.current) setIsProcessing(true);
    const generation = generationRef.current;

    try {
      const toRetry = failedUploadsRef.current.splice(0);
      setFailedCount(0);

      for (let i = 0; i < toRetry.length; i++) {
        if (unmountedRef.current || generation !== generationRef.current) {
          break;
        }
        await sendEncryptedItem(toRetry[i]!, generation);
      }
    } finally {
      processingRef.current = false;
      if (!unmountedRef.current) {
        setIsProcessing(false);
        if (queueRef.current.length > 0 && generation === generationRef.current) {
          void processQueue();
        }
      }
    }
  }, [enabled, processQueue, sendEncryptedItem]);

  const resetUploadState = useCallback(() => {
    generationRef.current += 1;
    for (const q of queueRef.current) {
      q.passphrase = '';
      q.blob = new Blob([]);
    }
    queueRef.current = [];
    failedUploadsRef.current = [];
    seenKeysRef.current.clear();
    uploadedCountRef.current = 0;
    permanentFailedRef.current = 0;

    if (!unmountedRef.current) {
      setEncryptedCount(0);
      setEncryptionFailedCount(0);
      setEncryptionError(null);
      setUploadedCount(0);
      setFailedCount(0);
      setPermanentFailedCount(0);
      setLastUploadedId(null);
      setLastError(null);
      setEncryptionState(enabled ? 'idle' : 'disabled');
      setUploadStatus(enabled ? 'idle' : 'disabled');
    }
  }, [enabled]);

  useEffect(() => {
    unmountedRef.current = false;
    const onPageHide = () => {
      generationRef.current += 1;
      for (const q of queueRef.current) {
        q.passphrase = '';
        q.blob = new Blob([]);
      }
      queueRef.current = [];
      failedUploadsRef.current = [];
    };
    window.addEventListener('pagehide', onPageHide);
    return () => {
      unmountedRef.current = true;
      window.removeEventListener('pagehide', onPageHide);
      onPageHide();
    };
  }, []);

  return {
    encryptionState,
    uploadStatus,
    encryptedCount,
    encryptionFailedCount,
    encryptionError,
    uploadedCount,
    failedCount,
    permanentFailedCount,
    lastUploadedId,
    lastError,
    isProcessing,
    enqueueSegment,
    retryFailed,
    resetUploadState,
  };
}
