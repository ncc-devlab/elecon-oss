import assert from "node:assert/strict";
import test from "node:test";
import {
  browserCookiesForUrl,
  createCookieJar,
  createHttpClient,
  encodeForm,
  parseSetCookie,
  parseUrl,
  resolveUrl,
} from "../../../client/assets/stdlib/net.bundle.js";

test("parseUrl and resolveUrl validate schemes, reject userinfo/whitespace, and resolve relative paths", () => {
  const parsed = parseUrl("https://portal.demo.edu.cn/app/index?a=1#top");
  assert.deepEqual(parsed, {
    scheme: "https",
    host: "portal.demo.edu.cn",
    origin: "https://portal.demo.edu.cn",
    path: "/app/index",
    query: "?a=1",
    hash: "#top",
  });
  assert.equal(resolveUrl("../login?ok=1", "https://portal.demo.edu.cn/app/index"), "https://portal.demo.edu.cn/login?ok=1");
  assert.throws(() => parseUrl("javascript:alert(1)"));
  assert.throws(() => parseUrl("https://user:pass@portal.demo.edu.cn/"));
  assert.throws(() => resolveUrl("https://evil.example/a b", "https://portal.demo.edu.cn/"));
  assert.equal(encodeForm({ a: "1 2", b: null, c: undefined, d: "中" }), "a=1%202&d=%E4%B8%AD");
});

test("CookieJar enforces public-suffix bans, path ordering, and Android unknown-scope superseding", () => {
  const now = 1_700_000_000_000;
  // Public suffix Domain=edu.cn must be rejected
  assert.equal(parseSetCookie("sid=bad; Domain=edu.cn; Path=/", "https://portal.demo.edu.cn/app", now), null);
  assert.equal(parseSetCookie("sid=bad; Domain=cn; Path=/", "https://portal.demo.edu.cn/app", now), null);

  const jar = createCookieJar();
  // Android WebView export without path/domain
  jar.ingestBrowserCookies("https://portal.demo.edu.cn/app/home", [{ name: "JSESSIONID", value: "old-native" }], now);
  assert.equal(jar.headerFor("https://portal.demo.edu.cn/app/home", now), "JSESSIONID=old-native");
  // Unknown path scope only replays on exact captured URL
  assert.equal(jar.headerFor("https://portal.demo.edu.cn/app/other", now), "");

  // Explicit server Set-Cookie supersedes the stale unknown-scope native sample
  jar.ingestSetCookies(
    [
      "JSESSIONID=rotated; Path=/app; Secure; HttpOnly",
      "theme=dark; Path=/; SameSite=Lax",
    ],
    "https://portal.demo.edu.cn/app/home",
    now,
  );
  // Longest path first (/app before /)
  assert.equal(jar.headerFor("https://portal.demo.edu.cn/app/other", now), "JSESSIONID=rotated; theme=dark");
  // Secure cookie must not be sent over plain HTTP
  assert.equal(jar.headerFor("http://portal.demo.edu.cn/app/other", now), "theme=dark");

  const browser = browserCookiesForUrl(jar, "https://portal.demo.edu.cn/app/other", now);
  assert.equal(browser.length, 2);
  assert.equal(browser[0].name, "JSESSIONID");
});

test("createHttpClient strips cross-origin headers, downgrades POST on 302, and refuses cross-origin 307 replay", async () => {
  const calls = [];
  const ctx = {
    now: () => 1_700_000_000_000,
    async fetch(url, init) {
      calls.push({ url, init });
      if (url === "https://sso.demo.edu.cn/login") {
        return {
          status: 302,
          ok: false,
          url,
          headers: {
            get: (k) => (k.toLowerCase() === "location" ? "https://app.demo.edu.cn/callback" : null),
            getSetCookie: () => ["CASTGC=tgc-1; Domain=demo.edu.cn; Path=/; Secure"],
          },
          async text() {
            return "";
          },
          async json() {
            return {};
          },
        };
      }
      if (url === "https://app.demo.edu.cn/callback") {
        return {
          status: 200,
          ok: true,
          url,
          headers: {
            get: () => null,
            getSetCookie: () => ["APP_SID=sid-2; Path=/"],
          },
          async text() {
            return JSON.stringify({ ok: true });
          },
          async json() {
            return { ok: true };
          },
        };
      }
      if (url === "https://app.demo.edu.cn/submit") {
        return {
          status: 307,
          ok: false,
          url,
          headers: {
            get: (k) => (k.toLowerCase() === "location" ? "https://sso.demo.edu.cn/other" : null),
            getSetCookie: () => [],
          },
          async text() {
            return "";
          },
          async json() {
            return {};
          },
        };
      }
      throw new Error(`unexpected url: ${url}`);
    },
  };

  const client = createHttpClient(ctx, {
    allowedOrigins: ["https://sso.demo.edu.cn", "https://app.demo.edu.cn"],
  });
  const res = await client.postForm(
    "https://sso.demo.edu.cn/login",
    { user: "alice" },
    { headers: { Authorization: "Bearer secret" } },
  );
  assert.equal(res.status, 200);
  assert.equal(calls.length, 2);
  // Cross-origin 302 stripped Authorization header and downgraded POST to GET with domain cookie
  assert.equal(calls[1].init.method, "GET");
  assert.equal(calls[1].init.body, undefined);
  assert.equal(calls[1].init.headers.Authorization, undefined);
  assert.equal(calls[1].init.headers.Cookie, "CASTGC=tgc-1");

  // Cross-origin 307 with POST body must be refused
  await assert.rejects(
    client.postForm("https://app.demo.edu.cn/submit", { x: 1 }),
    (err) => err.message === "cross_origin_replay_denied" && err.code === "network_denied",
  );
});

test("createHttpClient defaults to global fetch, sets userAgent, forwards tunnel/timeoutMs/signal, and tags HTTP error codes", async () => {
  const seen = [];
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    seen.push({ url, init });
    if (url.endsWith("/503")) {
      return {
        status: 503,
        ok: false,
        url,
        headers: { get: () => null, getSetCookie: () => [] },
        async text() {
          return "down";
        },
        async json() {
          return {};
        },
      };
    }
    return {
      status: 200,
      ok: true,
      url,
      headers: { get: () => null, getSetCookie: () => [] },
      async text() {
        return JSON.stringify({ ok: true });
      },
      async json() {
        return { ok: true };
      },
    };
  };
  try {
    const client = createHttpClient({
      userAgent: "EleconTest/1.0",
      tunnel: "direct",
      timeoutMs: 1200,
    });
    const ac = new AbortController();
    const data = await client.getJSON("https://portal.demo.edu.cn/api", {
      tunnel: "tunnel",
      timeoutMs: 2500,
      signal: ac.signal,
    });
    assert.deepEqual(data, { ok: true });
    assert.equal(seen[0].init.headers["User-Agent"], "EleconTest/1.0");
    assert.equal(seen[0].init.tunnel, "tunnel");
    assert.equal(seen[0].init.timeoutMs, 2500);
    assert.equal(seen[0].init.signal, ac.signal);

    await assert.rejects(
      client.getText("https://portal.demo.edu.cn/503"),
      (err) => err.message === "http_503" && err.code === "source_unavailable" && err.status === 503,
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});
