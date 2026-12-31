/*! Copyright 2026 elecon contributors. SPDX-License-Identifier: MPL-2.0
 * Built-in `elecon:crypto` virtual module backed by audited @noble/hashes & @noble/ciphers (MIT).
 * Provides deterministic, zero-dependency, QuickJS-safe cryptographic & encoding primitives
 * for school wire protocols. Never replaces host credential storage or `elecon.signing`.
 */
import { cbc, cfb, ctr, ecb, gcm } from "@noble/ciphers/aes.js";
import { bytesToUtf8, equalBytes } from "@noble/ciphers/utils.js";
import { hkdf as nobleHkdf } from "@noble/hashes/hkdf.js";
import { hmac as nobleHmac } from "@noble/hashes/hmac.js";
import { md5 as nobleMd5, sha1 as nobleSha1 } from "@noble/hashes/legacy.js";
import { pbkdf2 as noblePbkdf2, type Pbkdf2Opt } from "@noble/hashes/pbkdf2.js";
import { sha256 as nobleSha256, sha384 as nobleSha384, sha512 as nobleSha512 } from "@noble/hashes/sha2.js";
import { bytesToHex, type CHash, concatBytes, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";

export type BytesInput = string | Uint8Array | ArrayBuffer | ArrayBufferView | ArrayLike<number>;

export interface AesPaddingOptions {
  /** Disable PKCS#7 padding (caller must supply block-aligned 16-byte multiples). */
  disablePadding?: boolean;
}

export interface EleconHash {
  (data: BytesInput): Uint8Array;
  readonly blockLen: number;
  readonly outputLen: number;
  create(): ReturnType<CHash["create"]>;
}

/** Normalize string (UTF-8), Uint8Array, ArrayBuffer/View, or byte array into Uint8Array. */
export function toBytes(input: BytesInput): Uint8Array {
  if (input instanceof Uint8Array) return input;
  if (typeof input === "string") return utf8ToBytes(input);
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  if (input && typeof input === "object" && typeof input.length === "number") {
    const out = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const v = input[i];
      if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v > 255) {
        throw new TypeError("Expected byte values in 0..255");
      }
      out[i] = v;
    }
    return out;
  }
  throw new TypeError("Expected string, Uint8Array, ArrayBuffer, or byte array");
}

function wrapHash<H extends CHash>(nobleHash: H): EleconHash {
  const fn = ((data: BytesInput): Uint8Array => nobleHash(toBytes(data))) as EleconHash;
  Object.defineProperties(fn, {
    blockLen: { value: nobleHash.blockLen, enumerable: true },
    outputLen: { value: nobleHash.outputLen, enumerable: true },
    create: { value: () => nobleHash.create(), enumerable: true },
  });
  return fn;
}

// ---- Hashes (@noble/hashes) ----

export const md5: EleconHash = wrapHash(nobleMd5);
export const sha1: EleconHash = wrapHash(nobleSha1);
export const sha256: EleconHash = wrapHash(nobleSha256);
export const sha384: EleconHash = wrapHash(nobleSha384);
export const sha512: EleconHash = wrapHash(nobleSha512);

export function md5Hex(data: BytesInput): string {
  return bytesToHex(nobleMd5(toBytes(data)));
}

export function sha1Hex(data: BytesInput): string {
  return bytesToHex(nobleSha1(toBytes(data)));
}

export function sha256Hex(data: BytesInput): string {
  return bytesToHex(nobleSha256(toBytes(data)));
}

export function sha384Hex(data: BytesInput): string {
  return bytesToHex(nobleSha384(toBytes(data)));
}

export function sha512Hex(data: BytesInput): string {
  return bytesToHex(nobleSha512(toBytes(data)));
}

// ---- MAC & KDF (@noble/hashes) ----

export function hmac(hash: CHash | EleconHash, key: BytesInput, data: BytesInput): Uint8Array {
  return nobleHmac(hash as CHash, toBytes(key), toBytes(data));
}

export function hmacSha1(key: BytesInput, data: BytesInput): Uint8Array {
  return nobleHmac(nobleSha1, toBytes(key), toBytes(data));
}

export function hmacSha1Hex(key: BytesInput, data: BytesInput): string {
  return bytesToHex(hmacSha1(key, data));
}

export function hmacSha256(key: BytesInput, data: BytesInput): Uint8Array {
  return nobleHmac(nobleSha256, toBytes(key), toBytes(data));
}

export function hmacSha256Hex(key: BytesInput, data: BytesInput): string {
  return bytesToHex(hmacSha256(key, data));
}

export function hmacSha512(key: BytesInput, data: BytesInput): Uint8Array {
  return nobleHmac(nobleSha512, toBytes(key), toBytes(data));
}

export function hmacSha512Hex(key: BytesInput, data: BytesInput): string {
  return bytesToHex(hmacSha512(key, data));
}

export function pbkdf2(
  hash: CHash | EleconHash,
  password: BytesInput,
  salt: BytesInput,
  opts: Pbkdf2Opt,
): Uint8Array {
  return noblePbkdf2(hash as CHash, toBytes(password), toBytes(salt), opts);
}

export function hkdf(
  hash: CHash | EleconHash,
  ikm: BytesInput,
  salt: BytesInput | undefined,
  info: BytesInput | undefined,
  length: number,
): Uint8Array {
  return nobleHkdf(
    hash as CHash,
    toBytes(ikm),
    salt === undefined ? undefined : toBytes(salt),
    info === undefined ? undefined : toBytes(info),
    length,
  );
}

// ---- Symmetric AES Ciphers (@noble/ciphers) ----

export function aesCbcEncrypt(
  plaintext: BytesInput,
  key: BytesInput,
  iv: BytesInput,
  options?: AesPaddingOptions,
): Uint8Array {
  return cbc(toBytes(key), toBytes(iv), options).encrypt(toBytes(plaintext));
}

export function aesCbcDecrypt(
  ciphertext: BytesInput,
  key: BytesInput,
  iv: BytesInput,
  options?: AesPaddingOptions,
): Uint8Array {
  return cbc(toBytes(key), toBytes(iv), options).decrypt(toBytes(ciphertext));
}

export function aesEcbEncrypt(
  plaintext: BytesInput,
  key: BytesInput,
  options?: AesPaddingOptions,
): Uint8Array {
  return ecb(toBytes(key), options).encrypt(toBytes(plaintext));
}

export function aesEcbDecrypt(
  ciphertext: BytesInput,
  key: BytesInput,
  options?: AesPaddingOptions,
): Uint8Array {
  return ecb(toBytes(key), options).decrypt(toBytes(ciphertext));
}

export function aesCtrEncrypt(plaintext: BytesInput, key: BytesInput, iv: BytesInput): Uint8Array {
  return ctr(toBytes(key), toBytes(iv)).encrypt(toBytes(plaintext));
}

export function aesCtrDecrypt(ciphertext: BytesInput, key: BytesInput, iv: BytesInput): Uint8Array {
  return ctr(toBytes(key), toBytes(iv)).decrypt(toBytes(ciphertext));
}

export function aesCfbEncrypt(plaintext: BytesInput, key: BytesInput, iv: BytesInput): Uint8Array {
  return cfb(toBytes(key), toBytes(iv)).encrypt(toBytes(plaintext));
}

export function aesCfbDecrypt(ciphertext: BytesInput, key: BytesInput, iv: BytesInput): Uint8Array {
  return cfb(toBytes(key), toBytes(iv)).decrypt(toBytes(ciphertext));
}

export function aesGcmEncrypt(
  plaintext: BytesInput,
  key: BytesInput,
  nonce: BytesInput,
  aad?: BytesInput,
): Uint8Array {
  return gcm(toBytes(key), toBytes(nonce), aad === undefined ? undefined : toBytes(aad)).encrypt(
    toBytes(plaintext),
  );
}

export function aesGcmDecrypt(
  ciphertext: BytesInput,
  key: BytesInput,
  nonce: BytesInput,
  aad?: BytesInput,
): Uint8Array {
  return gcm(toBytes(key), toBytes(nonce), aad === undefined ? undefined : toBytes(aad)).decrypt(
    toBytes(ciphertext),
  );
}

// Low-level @noble/ciphers AES constructors for advanced protocol adapters.
export { cbc, cfb, ctr, ecb, gcm };

// ---- Base64 / Base64URL / Hex / UTF-8 / Byte Utilities ----

const B64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_URL_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const B64_LOOKUP = new Int16Array(128).fill(-1);
const B64_URL_LOOKUP = new Int16Array(128).fill(-1);
for (let i = 0; i < 64; i++) {
  B64_LOOKUP[B64_ALPHABET.charCodeAt(i)] = i;
  B64_URL_LOOKUP[B64_URL_ALPHABET.charCodeAt(i)] = i;
}

function encodeBase64WithAlphabet(bytes: Uint8Array, alphabet: string, pad: boolean): string {
  if (bytes.length === 0) return "";
  const chunks: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const hasB = i + 1 < bytes.length;
    const hasC = i + 2 < bytes.length;
    const b = hasB ? bytes[i + 1]! : 0;
    const c = hasC ? bytes[i + 2]! : 0;
    const triple = (a << 16) | (b << 8) | c;
    chunks.push(
      alphabet[(triple >>> 18) & 63]! +
        alphabet[(triple >>> 12) & 63]! +
        (hasB ? alphabet[(triple >>> 6) & 63]! : pad ? "=" : "") +
        (hasC ? alphabet[triple & 63]! : pad ? "=" : ""),
    );
  }
  return chunks.join("");
}

/** Standard RFC 4648 Base64 encoding (with `=` padding). */
export function base64Encode(input: BytesInput): string {
  return encodeBase64WithAlphabet(toBytes(input), B64_ALPHABET, true);
}

/** Strict RFC 4648 standard Base64 decoding (rejects whitespace, URL alphabet, or bad padding). */
export function base64Decode(text: string): Uint8Array {
  if (typeof text !== "string" || text.length % 4 !== 0) {
    throw new Error("invalid_base64");
  }
  if (text.length === 0) return new Uint8Array(0);
  const pad = text.endsWith("==") ? 2 : text.endsWith("=") ? 1 : 0;
  const bodyLen = text.length - pad;
  const out = new Uint8Array((text.length / 4) * 3 - pad);
  let outPos = 0;
  for (let i = 0; i < text.length; i += 4) {
    const c0 = text.charCodeAt(i);
    const c1 = text.charCodeAt(i + 1);
    const v0 = c0 < 128 ? B64_LOOKUP[c0]! : -1;
    const v1 = c1 < 128 ? B64_LOOKUP[c1]! : -1;
    if (v0 < 0 || v1 < 0) throw new Error("invalid_base64");

    const isLast = i + 4 === text.length;
    let v2 = 0;
    let v3 = 0;
    if (!isLast || pad < 2) {
      const c2 = text.charCodeAt(i + 2);
      v2 = c2 < 128 ? B64_LOOKUP[c2]! : -1;
      if (v2 < 0) throw new Error("invalid_base64");
    } else if (i + 2 !== bodyLen) {
      throw new Error("invalid_base64");
    }
    if (!isLast || pad === 0) {
      const c3 = text.charCodeAt(i + 3);
      v3 = c3 < 128 ? B64_LOOKUP[c3]! : -1;
      if (v3 < 0) throw new Error("invalid_base64");
    }
    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[outPos++] = (triple >>> 16) & 0xff;
    if (outPos < out.length) out[outPos++] = (triple >>> 8) & 0xff;
    if (outPos < out.length) out[outPos++] = triple & 0xff;
  }
  return out;
}

/** RFC 4648 §5 Base64URL encoding without `=` padding. */
export function base64UrlEncode(input: BytesInput): string {
  return encodeBase64WithAlphabet(toBytes(input), B64_URL_ALPHABET, false);
}

/** Strict RFC 4648 §5 Base64URL decoding (accepts unpadded or properly padded input). */
export function base64UrlDecode(text: string): Uint8Array {
  if (typeof text !== "string") throw new Error("invalid_base64url");
  if (text.length === 0) return new Uint8Array(0);
  const stripped = text.endsWith("==") ? text.slice(0, -2) : text.endsWith("=") ? text.slice(0, -1) : text;
  if (stripped.includes("=") || stripped.length % 4 === 1) {
    throw new Error("invalid_base64url");
  }
  if (text.length !== stripped.length && text.length % 4 !== 0) {
    throw new Error("invalid_base64url");
  }
  const rem = stripped.length % 4;
  const fullGroups = (stripped.length - rem) / 4;
  const outLen = fullGroups * 3 + (rem === 2 ? 1 : rem === 3 ? 2 : 0);
  const out = new Uint8Array(outLen);
  let outPos = 0;
  for (let i = 0; i < stripped.length; i += 4) {
    const c0 = stripped.charCodeAt(i);
    const c1 = stripped.charCodeAt(i + 1);
    const v0 = c0 < 128 ? B64_URL_LOOKUP[c0]! : -1;
    const v1 = c1 < 128 ? B64_URL_LOOKUP[c1]! : -1;
    if (v0 < 0 || v1 < 0) throw new Error("invalid_base64url");
    const has2 = i + 2 < stripped.length;
    const has3 = i + 3 < stripped.length;
    const c2 = has2 ? stripped.charCodeAt(i + 2) : -1;
    const c3 = has3 ? stripped.charCodeAt(i + 3) : -1;
    const v2 = has2 ? (c2 < 128 ? B64_URL_LOOKUP[c2]! : -1) : 0;
    const v3 = has3 ? (c3 < 128 ? B64_URL_LOOKUP[c3]! : -1) : 0;
    if (v2 < 0 || v3 < 0) throw new Error("invalid_base64url");
    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    out[outPos++] = (triple >>> 16) & 0xff;
    if (has2) out[outPos++] = (triple >>> 8) & 0xff;
    if (has3) out[outPos++] = triple & 0xff;
  }
  return out;
}

/** Cryptographically secure random bytes backed by `globalThis.crypto.getRandomValues` (`0..65536`). */
export function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length < 0 || length > 65536) {
    throw new RangeError("randomBytes length must be an integer in 0..65536");
  }
  const out = new Uint8Array(length);
  if (length === 0) return out;
  const webCrypto = (globalThis as { crypto?: { getRandomValues?: (arr: Uint8Array) => Uint8Array } }).crypto;
  if (!webCrypto || typeof webCrypto.getRandomValues !== "function") {
    throw new Error("crypto.getRandomValues is unavailable");
  }
  webCrypto.getRandomValues(out);
  return out;
}

export { bytesToHex, bytesToUtf8, concatBytes, equalBytes, hexToBytes, utf8ToBytes };
