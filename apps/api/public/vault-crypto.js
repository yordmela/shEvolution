/** Browser vault crypto — SRS FE-11 (WebCrypto). Passphrase never leaves the device. */

const PBKDF2_ITERATIONS = 600_000;

export function bufToB64(buf) {
  const bytes = buf instanceof ArrayBuffer ? new Uint8Array(buf) : buf;
  let s = "";
  bytes.forEach((b) => {
    s += String.fromCharCode(b);
  });
  return btoa(s);
}

export function b64ToBuf(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function sha256Hex(data) {
  let buf = data;
  if (data && typeof data.arrayBuffer === "function") {
    buf = await data.arrayBuffer();
  }
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function deriveKey(passphrase, salt) {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/**
 * Encrypt file bytes with vault passphrase.
 * @returns {{ sha256, saltB64, ivB64, ciphertextB64, sizeBytes, mime, fileName }}
 */
export async function encryptFile(file, passphrase) {
  const plain = await file.arrayBuffer();
  const sha256 = await sha256Hex(plain);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    plain,
  );
  return {
    sha256,
    saltB64: bufToB64(salt),
    ivB64: bufToB64(iv),
    ciphertextB64: bufToB64(cipherBuf),
    sizeBytes: plain.byteLength,
    mime: file.type || "application/octet-stream",
    fileName: file.name || "evidence.bin",
  };
}

export async function decryptToBytes(blob, passphrase) {
  const salt = b64ToBuf(blob.salt);
  const iv = b64ToBuf(blob.iv);
  const cipher = b64ToBuf(blob.ciphertextB64);
  const key = await deriveKey(passphrase, salt);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    key,
    cipher,
  );
  const hex = await sha256Hex(plain);
  if (hex !== blob.sha256.toLowerCase()) {
    throw new Error("Hash mismatch after decrypt — file may be corrupt");
  }
  return { bytes: new Uint8Array(plain), mime: blob.mime, fileName: blob.fileName };
}
