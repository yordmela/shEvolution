/** Browser vault crypto — SRS FE-11. Passphrase never leaves the device. */

const PBKDF2_ITERATIONS = 600_000;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const MAX_AUDIO_VIDEO_BYTES = 100 * 1024 * 1024;

function bufToB64(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
  let s = '';
  bytes.forEach((b) => {
    s += String.fromCharCode(b);
  });
  return btoa(s);
}

function b64ToBuf(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(data: ArrayBuffer | Blob): Promise<string> {
  const buf =
    data instanceof Blob ? await data.arrayBuffer() : data;
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Best-effort clearing for sensitive byte buffers after the caller is done. */
export function clearBytes(bytes: ArrayBuffer | Uint8Array) {
  if (bytes instanceof ArrayBuffer) {
    new Uint8Array(bytes).fill(0);
    return;
  }
  bytes.fill(0);
}

async function deriveKey(passphrase: string, salt: BufferSource) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export type EncryptedFile = {
  sha256: string;
  saltB64: string;
  ivB64: string;
  /** Multipart-friendly ciphertext. Prefer this over ciphertextB64 for uploads. */
  ciphertextBlob: Blob;
  /** Compatibility field for existing feature callers; uploads use ciphertextBlob. */
  ciphertextB64: string;
  sizeBytes: number;
  mime: string;
  fileName: string;
};

export async function encryptFile(
  file: File,
  passphrase: string,
): Promise<EncryptedFile> {
  const plain = await file.arrayBuffer();
  try {
    const sha256 = await sha256Hex(plain);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(passphrase, salt as BufferSource);
    const cipherBuf = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      plain,
    );
    return {
      sha256,
      saltB64: bufToB64(salt),
      ivB64: bufToB64(iv),
      ciphertextBlob: new Blob([cipherBuf], {
        type: 'application/octet-stream',
      }),
      ciphertextB64: bufToB64(cipherBuf),
      sizeBytes: plain.byteLength,
      mime: file.type || 'application/octet-stream',
      fileName: file.name || 'evidence.bin',
    };
  } finally {
    clearBytes(plain);
  }
}

export async function decryptToBytes(
  blob: {
    salt: string;
    iv: string;
    ciphertextBlob: Blob;
    sha256: string;
    mime: string;
    fileName: string;
  },
  passphrase: string,
) {
  const salt = b64ToBuf(blob.salt);
  const iv = b64ToBuf(blob.iv);
  const cipher = new Uint8Array(await blob.ciphertextBlob.arrayBuffer());
  const key = await deriveKey(passphrase, salt);
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    cipher as BufferSource,
  );
  const hex = await sha256Hex(plain);
  if (hex !== blob.sha256.toLowerCase()) {
    throw new Error('Hash mismatch after decrypt — file may be corrupt');
  }
  return {
    bytes: new Uint8Array(plain),
    mime: blob.mime,
    fileName: blob.fileName,
  };
}
