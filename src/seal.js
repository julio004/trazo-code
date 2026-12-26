// Password-protected symbols: PBKDF2-HMAC-SHA-256 + AES-256-GCM, with the platform's own cryptography.
// Message: 1000, salt (64 bits), ciphertext (as many whole bytes as fit), tag (64 bits), zeros (0 to 7).
import { CRC_BITS, bitsToText, encodeBits, infoBits, isSealed, pickSize, textToBits } from './codec.js';

const SALT = 8, TAG = 8, HEAD = 4;
export const ITERATIONS = 600000;
const FIXED = HEAD + 8 * (SALT + TAG);

const toBytes = (bits) => Uint8Array.from({ length: bits.length >> 3 }, (_, i) => bits.slice(8 * i, 8 * i + 8).reduce((v, b) => v * 2 + b, 0));
const toBits = (bytes) => [...bytes].flatMap((b) => [7, 6, 5, 4, 3, 2, 1, 0].map((k) => (b >> k) & 1));
const dataBytes = (bodyLength) => (bodyLength - FIXED) >> 3;

// The key depends on a random salt that is never reused, so each key encrypts one message and the nonce can be constant.
const gcm = { name: 'AES-GCM', iv: new Uint8Array(12), tagLength: 8 * TAG };
async function deriveKey(password, salt, use) {
  const { subtle } = globalThis.crypto;
  const base = await subtle.importKey('raw', new TextEncoder().encode(password.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  return subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, base, { name: 'AES-GCM', length: 256 }, false, [use]);
}

/**
 * Like encode(), but only someone with the password can read the result. Every call gives a different symbol.
 * `salt` exists for test vectors only: reusing one with the same password breaks the encryption.
 */
export async function seal(text, password, options = {}, salt = globalThis.crypto.getRandomValues(new Uint8Array(SALT))) {
  if (!password) throw new TypeError('empty password');
  const plain = textToBits(text);
  const { W, H, level } = pickSize(FIXED + 8 * Math.ceil(plain.length / 8), options);
  // Zeros up to the last whole byte: the symbol size reveals only a range of lengths, and no length field is needed.
  const room = 8 * dataBytes(infoBits(W * H, level) - CRC_BITS);
  while (plain.length < room) plain.push(0);
  const sealed = new Uint8Array(await globalThis.crypto.subtle.encrypt(gcm, await deriveKey(password, salt, 'encrypt'), toBytes(plain)));
  const body = [1, 0, 0, 0, ...toBits(salt), ...toBits(sealed)];
  return { ...encodeBits(body, W, H, level), sealed: body.join('') };
}

/** Open the `sealed` string of a read symbol. Returns the text, or null if the password is wrong. */
export async function unseal(sealed, password) {
  const bits = Array.from(sealed, Number);
  if (!isSealed(bits)) throw new TypeError('not a password-protected message');
  const body = toBytes(bits.slice(HEAD, FIXED + 8 * dataBytes(bits.length)));
  const key = await deriveKey(password, body.subarray(0, SALT), 'decrypt');
  try {
    return bitsToText(toBits(new Uint8Array(await globalThis.crypto.subtle.decrypt(gcm, key, body.subarray(SALT)))));
  } catch (e) {
    if (e?.name === 'OperationError') return null; // the tag does not match
    throw e;
  }
}
