import assert from "node:assert/strict";
import nodeCrypto from "node:crypto";
import test from "node:test";
import {
  aesCbcDecrypt,
  aesCbcEncrypt,
  aesCfbDecrypt,
  aesCfbEncrypt,
  aesCtrDecrypt,
  aesCtrEncrypt,
  aesEcbDecrypt,
  aesEcbEncrypt,
  aesGcmDecrypt,
  aesGcmEncrypt,
  base64Decode,
  base64Encode,
  base64UrlDecode,
  base64UrlEncode,
  bytesToHex,
  bytesToUtf8,
  concatBytes,
  equalBytes,
  hexToBytes,
  hkdf,
  hmac,
  hmacSha1Hex,
  hmacSha256Hex,
  hmacSha512Hex,
  md5,
  md5Hex,
  pbkdf2,
  randomBytes,
  sha1,
  sha1Hex,
  sha256,
  sha256Hex,
  sha384Hex,
  sha512,
  sha512Hex,
  utf8ToBytes,
} from "../../../client/assets/stdlib/crypto.bundle.js";

test("hashes match Node/OpenSSL across UTF-8 strings, byte arrays, and streaming .create()", () => {
  const input = "Elecon 西电 2026 🚀";
  assert.equal(md5Hex(input), nodeCrypto.createHash("md5").update(input, "utf8").digest("hex"));
  assert.equal(sha1Hex(input), nodeCrypto.createHash("sha1").update(input, "utf8").digest("hex"));
  assert.equal(sha256Hex(input), nodeCrypto.createHash("sha256").update(input, "utf8").digest("hex"));
  assert.equal(sha384Hex(input), nodeCrypto.createHash("sha384").update(input, "utf8").digest("hex"));
  assert.equal(sha512Hex(input), nodeCrypto.createHash("sha512").update(input, "utf8").digest("hex"));

  // Byte array & streaming .create() equivalence
  assert.equal(bytesToHex(md5(utf8ToBytes(input))), md5Hex(input));
  const streamed = sha256.create().update(utf8ToBytes("Elecon ")).update(utf8ToBytes("西电 2026 🚀")).digest();
  assert.equal(bytesToHex(streamed), sha256Hex(input));
  assert.equal(bytesToHex(sha1(Array.from(utf8ToBytes("abc")))), sha1Hex("abc"));
  assert.equal(bytesToHex(sha512("abc")), sha512Hex("abc"));
});

test("HMAC, PBKDF2, and HKDF match Node/OpenSSL", () => {
  const key = "secret-hmac-key";
  const msg = "payload-message-123";
  assert.equal(hmacSha1Hex(key, msg), nodeCrypto.createHmac("sha1", key).update(msg).digest("hex"));
  assert.equal(hmacSha256Hex(key, msg), nodeCrypto.createHmac("sha256", key).update(msg).digest("hex"));
  assert.equal(hmacSha512Hex(key, msg), nodeCrypto.createHmac("sha512", key).update(msg).digest("hex"));
  assert.equal(bytesToHex(hmac(sha256, key, msg)), hmacSha256Hex(key, msg));

  const derivedPbkdf2 = pbkdf2(sha256, "pass", "salt-value", { c: 100, dkLen: 32 });
  const expectedPbkdf2 = nodeCrypto.pbkdf2Sync("pass", "salt-value", 100, 32, "sha256");
  assert.equal(bytesToHex(derivedPbkdf2), expectedPbkdf2.toString("hex"));

  const derivedHkdf = hkdf(sha256, "ikm-material", "salt", "context-info", 32);
  const expectedHkdf = Buffer.from(
    nodeCrypto.hkdfSync("sha256", "ikm-material", "salt", "context-info", 32),
  );
  assert.equal(bytesToHex(derivedHkdf), expectedHkdf.toString("hex"));
});

test("AES-128/256 CBC, ECB, CTR, CFB, and GCM match Node/OpenSSL byte-for-byte", () => {
  const key16 = utf8ToBytes("1234567812345678");
  const key32 = utf8ToBytes("0123456789abcdef0123456789abcdef");
  const iv16 = utf8ToBytes("abcdef0123456789");
  const nonce12 = utf8ToBytes("123456789012");
  const plaintext = '{"meter":"A-101","note":"电费查询"}';

  // AES-128-CBC (PKCS7)
  const cbcEnc = aesCbcEncrypt(plaintext, key16, iv16);
  const nodeCbc = nodeCrypto.createCipheriv("aes-128-cbc", key16, iv16);
  const expectedCbc = Buffer.concat([nodeCbc.update(plaintext, "utf8"), nodeCbc.final()]);
  assert.equal(bytesToHex(cbcEnc), expectedCbc.toString("hex"));
  assert.equal(bytesToUtf8(aesCbcDecrypt(cbcEnc, key16, iv16)), plaintext);

  // AES-128-ECB (PKCS7, matching Chaoxing clientIdentity wire format)
  const ecbInput = md5Hex("123456");
  const ecbKey = "QrCbNY@MuK1X8HGw";
  const ecbEnc = aesEcbEncrypt(ecbInput, ecbKey);
  const nodeEcb = nodeCrypto.createCipheriv("aes-128-ecb", utf8ToBytes(ecbKey), null);
  const expectedEcb = Buffer.concat([nodeEcb.update(ecbInput, "utf8"), nodeEcb.final()]);
  assert.equal(base64Encode(ecbEnc), expectedEcb.toString("base64"));
  assert.equal(bytesToUtf8(aesEcbDecrypt(ecbEnc, ecbKey)), ecbInput);

  // AES-256-CTR
  const ctrEnc = aesCtrEncrypt(plaintext, key32, iv16);
  const nodeCtr = nodeCrypto.createCipheriv("aes-256-ctr", key32, iv16);
  const expectedCtr = Buffer.concat([nodeCtr.update(plaintext, "utf8"), nodeCtr.final()]);
  assert.equal(bytesToHex(ctrEnc), expectedCtr.toString("hex"));
  assert.equal(bytesToUtf8(aesCtrDecrypt(ctrEnc, key32, iv16)), plaintext);

  // AES-128-CFB
  const cfbEnc = aesCfbEncrypt(plaintext, key16, iv16);
  const nodeCfb = nodeCrypto.createCipheriv("aes-128-cfb", key16, iv16);
  const expectedCfb = Buffer.concat([nodeCfb.update(plaintext, "utf8"), nodeCfb.final()]);
  assert.equal(bytesToHex(cfbEnc), expectedCfb.toString("hex"));
  assert.equal(bytesToUtf8(aesCfbDecrypt(cfbEnc, key16, iv16)), plaintext);

  // AES-256-GCM with AAD + tamper rejection
  const aad = "elecon-aad";
  const gcmEnc = aesGcmEncrypt(plaintext, key32, nonce12, aad);
  assert.equal(bytesToUtf8(aesGcmDecrypt(gcmEnc, key32, nonce12, aad)), plaintext);
  const tampered = new Uint8Array(gcmEnc);
  tampered[0] ^= 0xff;
  assert.throws(() => aesGcmDecrypt(tampered, key32, nonce12, aad));
});

test("base64, base64url, hex, concatBytes, and equalBytes behave strictly", () => {
  const sample = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255]);
  const b64 = base64Encode(sample);
  assert.equal(b64, "AAEC+vv8/f7/");
  assert.deepEqual([...base64Decode(b64)], [...sample]);
  assert.equal(base64Encode(""), "");
  assert.deepEqual([...base64Decode("")], []);
  assert.throws(() => base64Decode("not base64!"), /invalid_base64/);
  assert.throws(() => base64Decode("abc"), /invalid_base64/);
  assert.throws(() => base64Decode("AA=A"), /invalid_base64/);

  const b64u = base64UrlEncode(sample);
  assert.equal(b64u, "AAEC-vv8_f7_");
  assert.deepEqual([...base64UrlDecode(b64u)], [...sample]);
  assert.deepEqual([...base64UrlDecode("Zm8=")], [102, 111]);
  assert.deepEqual([...base64UrlDecode("Zm8")], [102, 111]);
  assert.throws(() => base64UrlDecode("a"), /invalid_base64url/);
  assert.throws(() => base64UrlDecode("AA+A"), /invalid_base64url/);

  const joined = concatBytes(hexToBytes("0102"), hexToBytes("0304"));
  assert.equal(bytesToHex(joined), "01020304");
  assert.equal(equalBytes(joined, new Uint8Array([1, 2, 3, 4])), true);
  assert.equal(equalBytes(joined, new Uint8Array([1, 2, 3, 5])), false);

  const rnd = randomBytes(32);
  assert.ok(rnd instanceof Uint8Array);
  assert.equal(rnd.length, 32);
  assert.equal(randomBytes(0).length, 0);
  assert.throws(() => randomBytes(-1), RangeError);
  assert.throws(() => randomBytes(65537), RangeError);
});
