import {
  aesCbcDecrypt,
  aesCbcEncrypt,
  base64Decode,
  base64Encode,
  bytesToUtf8,
  hmacSha256Hex,
  md5Hex,
  randomBytes,
  sha256Hex,
} from "elecon:crypto";
import { htmlToText, loadHtml, parseDocument, selectAll } from "elecon:html";
import { createCookieJar, createHttpClient, encodeForm } from "elecon:net";
import { defineAdapter } from "../index.js";

const PORTAL_ORIGIN = "https://portal.example.edu.cn";

export default defineAdapter({
  id: "school-stdlib-example",
  version: "1.0.0",
  schoolId: "stdlib_example",
  name: "Stdlib Example",
  origins: [PORTAL_ORIGIN],
  capabilities: {
    "notice.list": async () => {
      const encoded = new TextEncoder().encode("你好 Elecon");
      const decoded = new TextDecoder("utf-8", { fatal: true }).decode(encoded);
      const b64 = btoa("hello");
      const roundTrip = atob(b64);
      const key = "1234567812345678";
      const nonce = randomBytes(16);
      const cipherB64 = base64Encode(aesCbcEncrypt(decoded, key, nonce));
      const plain = bytesToUtf8(aesCbcDecrypt(base64Decode(cipherB64), key, nonce));
      const sig = `${md5Hex(plain)}:${sha256Hex(plain)}:${hmacSha256Hex(key, plain)}`;
      const jar = createCookieJar();
      const client = createHttpClient({ jar, allowedOrigins: [PORTAL_ORIGIN] });
      const html = await client.getText(
        `${PORTAL_ORIGIN}/notices?${encodeForm({ q: decoded + roundTrip, sig })}`,
      );
      const doc = loadHtml(html, { baseUrl: PORTAL_ORIGIN });
      const form = doc.form("form#search");
      const tableRows = doc.table()?.records().length ?? 0;
      const links = doc.all("a[href]").map((a) => a.href());
      const firstNotice = doc.find({ tag: "a", text: /通知/ })?.text() ?? htmlToText(html, { maxLength: 64 });
      const legacyLinks = selectAll("a", parseDocument(html));
      return {
        items: [],
        sourceSystem: `links:${links.length}/${legacyLinks.length}:${form?.method ?? "none"}:${tableRows}:${firstNotice.length}`,
      };
    },
  },
});
