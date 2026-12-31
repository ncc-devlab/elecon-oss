/*! Copyright 2026 elecon contributors. SPDX-License-Identifier: MPL-2.0
 * Built-in virtual module `elecon:net` for QuickJS script sandbox.
 * RFC 6265 cookie jar (with Android WebView unknown-scope handling),
 * safe manual-redirect HTTP client, URL validation, and form encoding.
 */

export interface ParsedUrl {
  scheme: "http" | "https";
  host: string;
  origin: string;
  path: string;
  query: string;
  hash: string;
}

export interface Cookie {
  name: string;
  value: string;
  domain: string;
  hostOnly: boolean;
  path: string;
  isSecure: boolean;
  isHttpOnly: boolean;
  expiresDate?: number;
  sameSite?: "Lax" | "Strict" | "None";
  pathKnown?: boolean;
  capturedUrl?: string;
}

export interface BrowserCookieInput {
  name?: unknown;
  value?: unknown;
  domain?: string;
  path?: string;
  isSecure?: boolean;
  isHttpOnly?: boolean;
  expiresDate?: number;
  sameSite?: string;
}

export interface BrowserCookieRecord {
  name: string;
  value: string;
  path: string;
  isSecure: boolean;
  isHttpOnly: boolean;
  domain?: string;
  expiresDate?: number;
  sameSite?: "Lax" | "Strict" | "None";
}

export interface CookieScopeOptions {
  allowedSites?: readonly string[];
}

export interface FetchHeadersLike {
  get(name: string): string | null;
  getSetCookie?: () => string[];
}

export interface FetchResponseLike {
  status: number;
  ok: boolean;
  url: string;
  headers: FetchHeadersLike;
  text(): Promise<string> | string;
  json(): Promise<unknown> | unknown;
  bytes?(): Promise<Uint8Array> | Uint8Array;
}

export interface FetchContextLike {
  fetch(
    url: string,
    init?: {
      method?: string;
      headers?: Record<string, string>;
      body?: string | Uint8Array | URLSearchParams;
      redirect?: "follow" | "manual" | "error";
      tunnel?: "default" | "direct" | "tunnel";
      timeoutMs?: number;
      signal?: AbortSignal | null;
    },
  ): Promise<FetchResponseLike>;
  now?: () => number;
  log?: (level: "debug" | "info" | "warn" | "error", message: string) => void;
}

export interface HttpRequestOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Uint8Array | URLSearchParams;
  redirect?: "follow" | "manual" | "error";
  followBodyRedirects?: boolean;
  maxRedirects?: number;
  tunnel?: "default" | "direct" | "tunnel";
  timeoutMs?: number;
  signal?: AbortSignal | null;
}

export interface HttpClientOptions extends CookieScopeOptions {
  jar?: CookieJar;
  allowedOrigins?: readonly string[] | ReadonlySet<string>;
  maxRedirects?: number;
  userAgent?: string;
  tunnel?: "default" | "direct" | "tunnel";
  timeoutMs?: number;
  defaultHeaders?: Record<string, string>;
  getCookies?: (url: string, target: ParsedUrl) => readonly Cookie[];
  onCookies?: (received: readonly Cookie[], url: string, target: ParsedUrl) => Promise<void> | void;
  onOriginDenied?: (target: ParsedUrl) => never;
  rewriteUrl?: (url: string, hop: number, target: ParsedUrl) => string;
  rewriteRedirect?: (resolvedUrl: string, hop: number) => string;
}

export interface HttpClient {
  readonly jar: CookieJar;
  request(url: string, init?: HttpRequestOptions): Promise<FetchResponseLike>;
  getText(url: string, init?: HttpRequestOptions): Promise<string>;
  getJSON<T = unknown>(url: string, init?: HttpRequestOptions): Promise<T>;
  postForm(
    url: string,
    fields?: Record<string, unknown>,
    init?: HttpRequestOptions,
  ): Promise<FetchResponseLike>;
  postJSON(url: string, value: unknown, init?: HttpRequestOptions): Promise<FetchResponseLike>;
}

const MULTI_LABEL_PUBLIC_SUFFIXES = new Set([
  "edu.cn",
  "ac.cn",
  "gov.cn",
  "com.cn",
  "org.cn",
  "net.cn",
  "mil.cn",
  "co.uk",
  "ac.uk",
  "gov.uk",
  "org.uk",
  "edu.au",
  "com.au",
  "gov.au",
  "org.au",
  "co.jp",
  "ac.jp",
  "go.jp",
  "or.jp",
  "ne.jp",
  "edu.tw",
  "com.tw",
  "gov.tw",
  "org.tw",
  "edu.hk",
  "com.hk",
  "gov.hk",
  "org.hk",
  "edu.sg",
  "com.sg",
  "gov.sg",
  "ac.kr",
  "co.kr",
  "go.kr",
  "or.kr",
  "com.br",
  "edu.br",
  "gov.br",
  "co.in",
  "ac.in",
  "edu.in",
  "gov.in",
]);

function isPublicSuffix(domain: string): boolean {
  const normalized = domain.toLowerCase().replace(/^\./, "");
  if (!normalized.includes(".")) return true;
  return MULTI_LABEL_PUBLIC_SUFFIXES.has(normalized);
}

export function parseUrl(value: string): ParsedUrl {
  if (typeof value !== "string" || /[\s\\]/.test(value)) {
    throw new Error("invalid_url");
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("invalid_url");
  }
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    !/^[a-z0-9.-]+$/.test(url.hostname) ||
    url.port === "0"
  ) {
    throw new Error("invalid_url");
  }
  return {
    scheme: url.protocol === "https:" ? "https" : "http",
    host: url.hostname,
    origin: url.origin,
    path: url.pathname,
    query: url.search,
    hash: url.hash,
  };
}

export function resolveUrl(value: string, base: string): string {
  if (typeof value !== "string" || !value || /[\s\\]/.test(value)) {
    throw new Error("invalid_redirect");
  }
  parseUrl(base);
  let resolved: string;
  try {
    resolved = new URL(value, base).href;
  } catch {
    throw new Error("invalid_redirect");
  }
  parseUrl(resolved);
  return resolved;
}

export function encodeForm(fields: Record<string, unknown> = {}): string {
  return Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");
}

export function domainMatches(host: string, domain: string, options?: CookieScopeOptions): boolean {
  const normHost = host.toLowerCase();
  const normDomain = domain.toLowerCase().replace(/^\./, "");
  if (!normHost || !normDomain) return false;
  if (normHost !== normDomain && !normHost.endsWith(`.${normDomain}`)) return false;
  if (options?.allowedSites?.length) {
    const site = options.allowedSites.find((root) => normHost === root || normHost.endsWith(`.${root}`));
    return site ? normDomain === site || normDomain.endsWith(`.${site}`) : normHost === normDomain;
  }
  if (normHost === normDomain) return true;
  return !isPublicSuffix(normDomain);
}

function pathMatches(path: string, prefix: string): boolean {
  return (
    path === prefix || (path.startsWith(prefix) && (prefix.endsWith("/") || path[prefix.length] === "/"))
  );
}

function validPair(cookie: { name?: unknown; value?: unknown } | null | undefined): cookie is {
  name: string;
  value: string;
} {
  return Boolean(
    cookie &&
      typeof cookie.name === "string" &&
      /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(cookie.name) &&
      typeof cookie.value === "string" &&
      !Array.from(cookie.value).some(
        (char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127 || char === ";" || char === ",",
      ),
  );
}

function cookieId(cookie: Cookie): string {
  return `${cookie.domain}\n${cookie.path}\n${cookie.name}`;
}

export function normalizeBrowserCookies(
  url: string,
  records: readonly BrowserCookieInput[],
  options?: CookieScopeOptions,
): Cookie[] {
  const target = parseUrl(url);
  if (!Array.isArray(records)) throw new Error("invalid_cookies");
  return records.filter(validPair).map((raw) => {
    const domain = (raw.domain || target.host).toLowerCase().replace(/^\./, "");
    if (!domainMatches(target.host, domain, options)) {
      throw new Error("cookie_domain_mismatch");
    }
    const pathKnown = typeof raw.path === "string" && raw.path.startsWith("/");
    const cookie: Cookie = {
      name: raw.name,
      value: raw.value,
      domain,
      hostOnly: !raw.domain,
      path: pathKnown ? raw.path! : target.path,
      isSecure: raw.isSecure ?? target.scheme === "https",
      isHttpOnly: raw.isHttpOnly ?? false,
      ...(pathKnown ? {} : { pathKnown: false, capturedUrl: `${target.origin}${target.path}` }),
    };
    if (typeof raw.expiresDate === "number" && Number.isFinite(raw.expiresDate) && raw.expiresDate >= 0) {
      cookie.expiresDate = raw.expiresDate;
    }
    if (raw.sameSite === "Lax" || raw.sameSite === "Strict" || raw.sameSite === "None") {
      cookie.sameSite = raw.sameSite;
    }
    return cookie;
  });
}

export function mergeCookies(
  existing: readonly Cookie[],
  incoming: readonly Cookie[],
  options?: CookieScopeOptions,
): Cookie[] {
  const seen = new Set<string>();
  const dedupedIncoming = incoming
    .slice()
    .reverse()
    .filter((cookie) => {
      if (cookie.pathKnown === false) return true;
      const key = cookieId(cookie);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .reverse();

  const unknownGroups = new Set(
    dedupedIncoming.filter((c) => c.pathKnown === false).map((c) => `${cookieId(c)}\n${c.capturedUrl ?? ""}`),
  );
  const known = new Set(dedupedIncoming.filter((c) => c.pathKnown !== false).map(cookieId));
  const kept = existing.filter((c) => {
    if (c.pathKnown !== false) return !known.has(cookieId(c));
    if (unknownGroups.has(`${cookieId(c)}\n${c.capturedUrl ?? ""}`)) return false;
    const capturedHost = c.capturedUrl ? parseUrl(c.capturedUrl).host : c.domain;
    return !dedupedIncoming.some(
      (next) =>
        next.pathKnown !== false &&
        next.name === c.name &&
        (next.hostOnly ? capturedHost === next.domain : domainMatches(capturedHost, next.domain, options)) &&
        pathMatches(c.path, next.path),
    );
  });
  return [...kept, ...dedupedIncoming];
}

function cookieMatches(
  cookie: Cookie,
  target: ParsedUrl,
  now: number,
  options?: CookieScopeOptions,
): boolean {
  return (
    validPair(cookie) &&
    typeof cookie.domain === "string" &&
    typeof cookie.path === "string" &&
    (cookie.hostOnly ? target.host === cookie.domain : domainMatches(target.host, cookie.domain, options)) &&
    pathMatches(target.path, cookie.path) &&
    (!cookie.isSecure || target.scheme === "https") &&
    (cookie.expiresDate == null || cookie.expiresDate > now) &&
    (cookie.pathKnown !== false || cookie.capturedUrl === `${target.origin}${target.path}`)
  );
}

export function replaceBrowserCookiesForUrl(
  existing: readonly Cookie[],
  url: string,
  records: readonly BrowserCookieInput[],
  options?: CookieScopeOptions,
): Cookie[] {
  const target = parseUrl(url);
  const remaining = existing.filter(
    (cookie) => !cookieMatches(cookie, target, Number.NEGATIVE_INFINITY, options),
  );
  return mergeCookies(remaining, normalizeBrowserCookies(url, records, options), options);
}

function unpackCookies(
  source: readonly Cookie[] | { cookies?: readonly Cookie[] } | null | undefined,
): readonly Cookie[] {
  if (!source) return [];
  if (Array.isArray(source)) return source;
  return Array.isArray((source as { cookies?: readonly Cookie[] }).cookies)
    ? (source as { cookies: readonly Cookie[] }).cookies
    : [];
}

export function cookieHeader(
  source: readonly Cookie[] | { cookies?: readonly Cookie[] } | null | undefined,
  url: string,
  now = Date.now(),
  options?: CookieScopeOptions,
): string {
  const target = parseUrl(url);
  return unpackCookies(source)
    .filter((cookie) => cookieMatches(cookie, target, now, options))
    .map((cookie, index) => ({ cookie, index }))
    .sort((a, b) => b.cookie.path.length - a.cookie.path.length || a.index - b.index)
    .map(({ cookie }) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

export function browserCookiesForUrl(
  source: readonly Cookie[] | { cookies?: readonly Cookie[] } | null | undefined,
  url: string,
  now = Date.now(),
  options?: CookieScopeOptions,
): BrowserCookieRecord[] {
  const target = parseUrl(url);
  return unpackCookies(source)
    .filter((cookie) => cookieMatches(cookie, target, now, options))
    .map((cookie) => ({
      name: cookie.name,
      value: cookie.value,
      path: cookie.path,
      isSecure: cookie.isSecure,
      isHttpOnly: cookie.isHttpOnly,
      ...(cookie.hostOnly ? {} : { domain: cookie.domain }),
      ...(cookie.expiresDate == null ? {} : { expiresDate: cookie.expiresDate }),
      ...(cookie.sameSite == null ? {} : { sameSite: cookie.sameSite }),
    }));
}

export function parseSetCookie(
  line: string,
  url: string,
  now = Date.now(),
  options?: CookieScopeOptions,
): Cookie | null {
  const target = parseUrl(url);
  const fields = line.split(";");
  const equal = fields[0]!.indexOf("=");
  if (equal <= 0) return null;
  const cookie: Cookie = {
    name: fields[0]!.slice(0, equal).trim(),
    value: fields[0]!.slice(equal + 1).trim(),
    domain: target.host,
    hostOnly: true,
    path: target.path.slice(0, target.path.lastIndexOf("/")) || "/",
    isSecure: false,
    isHttpOnly: false,
  };
  let maxAge: number | undefined;
  for (const field of fields.slice(1)) {
    const [rawName, ...rest] = field.trim().split("=");
    const name = rawName!.toLowerCase();
    const value = rest.join("=").trim();
    if (name === "domain") {
      const domain = value.toLowerCase().replace(/^\./, "");
      if (!domain || !domainMatches(target.host, domain, options)) return null;
      cookie.domain = domain;
      cookie.hostOnly = false;
    } else if (name === "path" && value.startsWith("/")) {
      cookie.path = value;
    } else if (name === "secure") {
      cookie.isSecure = true;
    } else if (name === "httponly") {
      cookie.isHttpOnly = true;
    } else if (name === "max-age" && /^-?\d+$/.test(value)) {
      maxAge = Number(value);
    } else if (name === "expires" && Number.isFinite(Date.parse(value))) {
      cookie.expiresDate = Date.parse(value);
    } else if (name === "samesite") {
      const normalized = value.slice(0, 1).toUpperCase() + value.slice(1).toLowerCase();
      if (normalized === "Lax" || normalized === "Strict" || normalized === "None") {
        cookie.sameSite = normalized;
      }
    }
  }
  if (maxAge !== undefined && Number.isFinite(maxAge)) {
    cookie.expiresDate = maxAge <= 0 ? 0 : now + maxAge * 1000;
  }
  return validPair(cookie) ? cookie : null;
}

export class CookieJar {
  #cookies: Cookie[];
  readonly #options?: CookieScopeOptions;

  constructor(initial: readonly Cookie[] = [], options?: CookieScopeOptions) {
    this.#cookies = initial.map((c) => ({ ...c }));
    this.#options = options;
  }

  get cookies(): Cookie[] {
    return this.#cookies;
  }

  set cookies(next: Cookie[]) {
    this.#cookies = Array.isArray(next) ? next.map((c) => ({ ...c })) : [];
  }

  headerFor(url: string, now = Date.now()): string {
    return cookieHeader(this.#cookies, url, now, this.#options);
  }

  browserCookiesFor(url: string, now = Date.now()): BrowserCookieRecord[] {
    return browserCookiesForUrl(this.#cookies, url, now, this.#options);
  }

  ingestSetCookies(setCookieLines: readonly string[], url: string, now = Date.now()): Cookie[] {
    const received = setCookieLines
      .map((line) => parseSetCookie(line, url, now, this.#options))
      .filter((c): c is Cookie => c !== null);
    if (received.length) {
      this.#cookies = mergeCookies(this.#cookies, received, this.#options).filter(
        (c) => c.expiresDate == null || c.expiresDate > now,
      );
    }
    return received;
  }

  ingestBrowserCookies(url: string, records: readonly BrowserCookieInput[], now = Date.now()): Cookie[] {
    const normalized = normalizeBrowserCookies(url, records, this.#options);
    this.#cookies = mergeCookies(this.#cookies, normalized, this.#options).filter(
      (c) => c.expiresDate == null || c.expiresDate > now,
    );
    return normalized;
  }

  replaceBrowserCookies(url: string, records: readonly BrowserCookieInput[], now = Date.now()): void {
    this.#cookies = replaceBrowserCookiesForUrl(this.#cookies, url, records, this.#options).filter(
      (c) => c.expiresDate == null || c.expiresDate > now,
    );
  }

  prune(now = Date.now()): void {
    this.#cookies = this.#cookies.filter((c) => c.expiresDate == null || c.expiresDate > now);
  }

  toJSON(): Cookie[] {
    return this.#cookies.map((c) => ({ ...c }));
  }
}

export function createCookieJar(initial: readonly Cookie[] = [], options?: CookieScopeOptions): CookieJar {
  return new CookieJar(initial, options);
}

function createNetError(message: string, code: string, extra?: Record<string, unknown>): Error {
  const err = new Error(message) as Error & Record<string, unknown>;
  err.code = code;
  if (extra) Object.assign(err, extra);
  return err;
}

function isFetchContext(value: unknown): value is FetchContextLike {
  return (
    typeof value === "object" && value !== null && typeof (value as FetchContextLike).fetch === "function"
  );
}

export function createHttpClient(options?: HttpClientOptions): HttpClient;
export function createHttpClient(ctx: FetchContextLike, options?: HttpClientOptions): HttpClient;
export function createHttpClient(
  ctxOrOptions?: FetchContextLike | HttpClientOptions,
  maybeOptions: HttpClientOptions = {},
): HttpClient {
  const hasCtx = isFetchContext(ctxOrOptions);
  const options: HttpClientOptions = hasCtx
    ? maybeOptions
    : ((ctxOrOptions as HttpClientOptions | undefined) ?? {});
  const fetchFn: FetchContextLike["fetch"] = hasCtx
    ? ctxOrOptions.fetch.bind(ctxOrOptions)
    : ((globalThis as unknown as { fetch?: FetchContextLike["fetch"] }).fetch ??
      (() => {
        throw new TypeError("Missing fetch implementation");
      }));
  const nowFn: () => number =
    hasCtx && typeof ctxOrOptions.now === "function"
      ? () => ctxOrOptions.now!()
      : () => {
          const eleconNow = (globalThis as unknown as { elecon?: { now?: () => number } }).elecon?.now;
          return typeof eleconNow === "function" ? eleconNow() : Date.now();
        };

  const defaultMaxRedirects = options.maxRedirects ?? 8;
  if (!Number.isInteger(defaultMaxRedirects) || defaultMaxRedirects < 0 || defaultMaxRedirects > 30) {
    throw createNetError("redirect_limit_invalid", "input_invalid_request");
  }
  const scopeOptions: CookieScopeOptions | undefined = options.allowedSites
    ? { allowedSites: options.allowedSites }
    : undefined;
  const jar = options.jar ?? new CookieJar([], scopeOptions);
  const allowedOriginSet = options.allowedOrigins
    ? options.allowedOrigins instanceof Set
      ? options.allowedOrigins
      : new Set(options.allowedOrigins)
    : null;
  const now = nowFn;
  const baseHeaders: Record<string, string> = {
    ...(options.userAgent ? { "User-Agent": options.userAgent } : {}),
    ...(options.defaultHeaders || {}),
  };

  async function request(initialUrl: string, init: HttpRequestOptions = {}): Promise<FetchResponseLike> {
    const maxRedirects = init.maxRedirects ?? defaultMaxRedirects;
    if (!Number.isInteger(maxRedirects) || maxRedirects < 0 || maxRedirects > 30) {
      throw createNetError("redirect_limit_invalid", "input_invalid_request");
    }
    let url = initialUrl;
    let method = (init.method || "GET").toUpperCase();
    let body = init.body;
    let headers: Record<string, string> = { ...(init.headers || {}) };
    const redirectMode = init.redirect ?? "follow";
    const tunnel = init.tunnel ?? options.tunnel;
    const timeoutMs = init.timeoutMs ?? options.timeoutMs;
    const signal = init.signal;

    for (let hop = 0; hop <= maxRedirects; hop++) {
      let target = parseUrl(url);
      if (options.rewriteUrl) {
        url = options.rewriteUrl(url, hop, target);
        target = parseUrl(url);
      }
      if (allowedOriginSet && !allowedOriginSet.has(target.origin)) {
        if (options.onOriginDenied) options.onOriginDenied(target);
        throw createNetError("redirect_origin_denied", "network_denied");
      }
      const currentNow = now();
      const activeCookies = options.getCookies ? options.getCookies(url, target) : jar.cookies;
      const cookie = cookieHeader(activeCookies, url, currentNow, scopeOptions);
      const requestHeaders: Record<string, string> = {
        ...baseHeaders,
        ...headers,
      };
      for (const key of Object.keys(requestHeaders)) {
        if (key.toLowerCase() === "cookie") delete requestHeaders[key];
      }
      if (cookie) requestHeaders.Cookie = cookie;

      const response = await fetchFn(url, {
        method,
        headers: requestHeaders,
        ...(body === undefined ? {} : { body }),
        redirect: "manual",
        ...(tunnel !== undefined ? { tunnel } : {}),
        ...(timeoutMs !== undefined ? { timeoutMs } : {}),
        ...(signal !== undefined ? { signal } : {}),
      });

      const setCookieLines = response.headers.getSetCookie ? response.headers.getSetCookie() : [];
      const received = setCookieLines
        .map((line) => parseSetCookie(line, url, now(), scopeOptions))
        .filter((c): c is Cookie => c !== null);
      if (received.length) {
        if (options.onCookies) {
          await options.onCookies(received, url, target);
        } else {
          jar.cookies = mergeCookies(jar.cookies, received, scopeOptions).filter(
            (c) => c.expiresDate == null || c.expiresDate > now(),
          );
        }
      }

      const isRedirectStatus =
        response.status === 301 ||
        response.status === 302 ||
        response.status === 303 ||
        response.status === 307 ||
        response.status === 308;
      const location = isRedirectStatus ? (response.headers.get?.("location") ?? null) : null;
      if (!isRedirectStatus || !location) return response;

      if (redirectMode === "manual") return response;
      if (redirectMode === "error") throw createNetError("redirect_disallowed", "network_denied");
      if (
        init.followBodyRedirects === false &&
        body !== undefined &&
        (response.status === 307 || response.status === 308)
      ) {
        return response;
      }
      if (hop === maxRedirects) throw createNetError("redirect_limit", "redirect_limit");

      const resolved = resolveUrl(location!, url);
      const next = options.rewriteRedirect ? options.rewriteRedirect(resolved, hop) : resolved;
      if (
        response.status === 303 ||
        ((response.status === 301 || response.status === 302) && method === "POST")
      ) {
        if (method !== "HEAD") method = "GET";
        body = undefined;
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase().startsWith("content-")) delete headers[key];
        }
      }
      const cross = parseUrl(next).origin !== target.origin;
      if (cross) {
        if (body !== undefined && method !== "GET" && method !== "HEAD") {
          throw createNetError("cross_origin_replay_denied", "network_denied");
        }
        headers = {};
      }
      url = next;
    }
    throw createNetError("redirect_limit", "redirect_limit");
  }

  return {
    jar,
    request,
    async getText(url: string, init?: HttpRequestOptions): Promise<string> {
      const response = await request(url, init);
      if (!response.ok) {
        const code =
          response.status >= 500 || response.status === 429
            ? "source_unavailable"
            : "source_response_invalid";
        throw createNetError(`http_${response.status}`, code, { status: response.status });
      }
      return await response.text();
    },
    async getJSON<T = unknown>(url: string, init?: HttpRequestOptions): Promise<T> {
      const text = await this.getText(url, init);
      return JSON.parse(text) as T;
    },
    async postForm(
      url: string,
      fields: Record<string, unknown> = {},
      init: HttpRequestOptions = {},
    ): Promise<FetchResponseLike> {
      return request(url, {
        ...init,
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          ...(init.headers || {}),
        },
        body: encodeForm(fields),
      });
    },
    async postJSON(url: string, value: unknown, init: HttpRequestOptions = {}): Promise<FetchResponseLike> {
      return request(url, {
        ...init,
        method: "POST",
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          ...(init.headers || {}),
        },
        body: JSON.stringify(value),
      });
    },
  };
}
