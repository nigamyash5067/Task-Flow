import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import nacl from 'tweetnacl';
import { encodeBase64, decodeBase64 } from 'tweetnacl-util';

// Use native TextEncoder/TextDecoder instead of tweetnacl-util's encodeUTF8/decodeUTF8
// (tweetnacl-util uses deprecated `unescape()` which can fail in Hermes)
const _encoder = new TextEncoder();
const _decoder = new TextDecoder();

const SECURE_KEY_PREFIX = 'enc_key_';
const ENC_PREFIX = 'enc:v1:';
const KEY_BYTES = 32;  // nacl.secretbox.keyLength
const NONCE_BYTES = 24; // nacl.secretbox.nonceLength

// ---------------------------------------------------------------------------
// Module-level singleton — set by EncryptionContext on login, cleared on logout
// ---------------------------------------------------------------------------
let _activeKey = null; // Uint8Array(32) | null

export const setActiveKey = (key) => { _activeKey = key; };
export const getActiveKey = () => _activeKey;
export const clearActiveKey = () => { _activeKey = null; };

// ---------------------------------------------------------------------------
// Key generation & SecureStore persistence
// ---------------------------------------------------------------------------

export const generateKey = async () => {
  // Wrap in new Uint8Array() to ensure nacl instanceof check passes in Hermes
  const bytes = await Crypto.getRandomBytesAsync(KEY_BYTES);
  return new Uint8Array(bytes);
};

export const saveKey = async (userId, keyBytes) => {
  const hex = uint8ArrayToHex(keyBytes);
  await SecureStore.setItemAsync(`${SECURE_KEY_PREFIX}${userId}`, hex, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
};

export const loadKey = async (userId) => {
  try {
    const hex = await SecureStore.getItemAsync(`${SECURE_KEY_PREFIX}${userId}`);
    if (!hex) return null;
    return hexToUint8Array(hex);
  } catch {
    return null;
  }
};

export const deleteKey = async (userId) => {
  try {
    await SecureStore.deleteItemAsync(`${SECURE_KEY_PREFIX}${userId}`);
  } catch {}
};

// ---------------------------------------------------------------------------
// Encoding helpers
// ---------------------------------------------------------------------------

export const uint8ArrayToHex = (bytes) =>
  Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

export const hexToUint8Array = (hex) => {
  const trimmed = hex.trim().toLowerCase();
  if (trimmed.length % 2 !== 0) throw new Error('Invalid hex string');
  const arr = new Uint8Array(trimmed.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(trimmed.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
};

// ---------------------------------------------------------------------------
// Core encrypt / decrypt (explicit key param — for migration use)
// ---------------------------------------------------------------------------

export const encryptString = (plaintext, keyBytes) => {
  // XSalsa20-Poly1305 authenticated encryption via nacl.secretbox
  // Use Crypto.getRandomBytes (expo-crypto native) instead of nacl.randomBytes to avoid PRNG issues
  const nonce = new Uint8Array(Crypto.getRandomBytes(NONCE_BYTES));
  const message = new Uint8Array(_encoder.encode(plaintext)); // TextEncoder → proper Uint8Array
  const key = new Uint8Array(keyBytes);
  const ciphertext = nacl.secretbox(message, nonce, key);
  // Pack nonce + ciphertext into one blob
  const combined = new Uint8Array(NONCE_BYTES + ciphertext.length);
  combined.set(nonce, 0);
  combined.set(ciphertext, NONCE_BYTES);
  return ENC_PREFIX + encodeBase64(combined);           // "enc:v1:<base64>"
};

export const decryptString = (cipherValue, keyBytes) => {
  // Returns plaintext; throws on bad key or corrupted data
  if (!isEncrypted(cipherValue)) return cipherValue;   // backward compat
  const combined = new Uint8Array(decodeBase64(cipherValue.slice(ENC_PREFIX.length)));
  const nonce = combined.slice(0, NONCE_BYTES);
  const ciphertext = combined.slice(NONCE_BYTES);
  const key = new Uint8Array(keyBytes);
  const plaintext = nacl.secretbox.open(ciphertext, nonce, key); // null on failure
  if (plaintext === null) throw new Error('Decryption failed — wrong key or corrupted data');
  return _decoder.decode(plaintext);
};

export const isEncrypted = (value) =>
  typeof value === 'string' && value.startsWith(ENC_PREFIX);

// ---------------------------------------------------------------------------
// Active-key convenience wrappers (used by service layer)
// Both are idempotent: already-encrypted values pass through untouched
// ---------------------------------------------------------------------------

export const encryptField = (value) => {
  if (!_activeKey) return value;         // no key yet — passthrough
  if (!value) return value;              // null / empty — passthrough
  if (isEncrypted(value)) return value;  // already encrypted — idempotent
  return encryptString(String(value), _activeKey);
};

export const decryptField = (value) => {
  if (!_activeKey) return value;         // no key — return raw
  if (!isEncrypted(value)) return value; // plaintext — backward compat
  try {
    return decryptString(value, _activeKey);
  } catch {
    return value; // wrong key / corrupt — show raw rather than crash
  }
};

// ---------------------------------------------------------------------------
// Task-level helpers: only title, description, category are encrypted
// ---------------------------------------------------------------------------

export const encryptTask = (task) => ({
  ...task,
  title: encryptField(task.title),
  description: encryptField(task.description),
  // category is NOT encrypted — it's a label, not sensitive content.
  // Encrypting it would break the picker after key rotation.
});

export const decryptTask = (task) => ({
  ...task,
  title: decryptField(task.title),
  description: decryptField(task.description),
  category: task.category ? decryptField(task.category) : null,
});

// ---------------------------------------------------------------------------
// Key fingerprint — first 8 chars of SHA-256(hex key), shown in SecurityScreen
// ---------------------------------------------------------------------------

export const getKeyFingerprint = async (keyBytes) => {
  const hex = uint8ArrayToHex(keyBytes || _activeKey);
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    hex,
    { encoding: Crypto.CryptoEncoding.HEX }
  );
  return digest.slice(0, 8).toUpperCase(); // e.g. "A3F8C901"
};

// ---------------------------------------------------------------------------
// Key export: writes a .key JSON file to cache dir and opens share sheet
// ---------------------------------------------------------------------------

export const exportKeyAsFile = async (userId) => {
  if (!_activeKey) throw new Error('No active key');
  const hex = uint8ArrayToHex(_activeKey);
  const payload = JSON.stringify(
    { version: 1, userId, key: hex, exportedAt: new Date().toISOString() },
    null,
    2
  );
  const fileUri =
    FileSystem.cacheDirectory + `taskflow-key-${userId.slice(0, 8)}.key`;
  await FileSystem.writeAsStringAsync(fileUri, payload, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/octet-stream',
    dialogTitle: 'Save your TaskFlow encryption key',
    UTI: 'public.data',
  });
};

// ---------------------------------------------------------------------------
// Key import: validates a 64-char hex string and returns Uint8Array
// ---------------------------------------------------------------------------

export const importKeyFromHex = (hex) => {
  const trimmed = hex.trim().toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(trimmed)) {
    throw new Error('Invalid key — must be exactly 64 hex characters (32 bytes)');
  }
  return hexToUint8Array(trimmed);
};
