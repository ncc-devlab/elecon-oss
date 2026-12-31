import type { EleconContext, EleconFetchInit, Response } from "./globals.js";
import type { DefinedAdapter, DefinedCredentialRef } from "./runtime.js";
import type { CapabilityId, CapabilityOutput, CapabilityParams } from "./types.js";

export interface MockResponseSpec {
  status?: number;
  statusText?: string;
  url?: string;
  headers?: Record<string, string | string[]>;
  body?: string;
  json?: unknown;
  bytes?: Uint8Array;
}

export interface MockLogEntry {
  level: string;
  message: string;
  at: number;
}

export interface MockFetchCall {
  url: string;
  init: EleconFetchInit;
}

export interface MockContextOptions {
  locale?: string;
  now?: number | (() => number);
  credentials?: Record<string, unknown>;
  /** Optional credential allowlist mimicking capability `credentials` / `session` scoping (`credential_scope_mismatch`). */
  allowedCredentials?: Array<string | DefinedCredentialRef>;
  /** Optional origin allowlist mimicking `manifest.network.origins` (`network_denied`). */
  allowedOrigins?: readonly string[];
  /** Optional hook invoked when `ctx.credentials.flush()` is called. */
  onCredentialsFlush?: () => Promise<void> | void;
  storage?: Record<string, Record<string, unknown>>;
  cache?: Record<string, Record<string, unknown>>;
  assets?: Record<string, string | Uint8Array>;
  fetch?: (url: string, init?: EleconFetchInit) => Promise<MockResponseSpec | Response> | MockResponseSpec | Response;
  routes?: Record<
    string,
    MockResponseSpec | ((url: string, init?: EleconFetchInit) => Promise<MockResponseSpec> | MockResponseSpec)
  >;
  browser?: Record<string, unknown>;
  tlsNotary?: Record<string, unknown>;
  ui?: Record<string, unknown>;
  files?: Record<string, unknown>;
  accounts?: Record<string, unknown>;
}

export interface MockEleconContext extends EleconContext {
  readonly storage: NonNullable<EleconContext["storage"]>;
  readonly cache: NonNullable<EleconContext["cache"]>;
  readonly logs: MockLogEntry[];
  readonly fetchCalls: MockFetchCall[];
  readonly accountReports: Array<Record<string, unknown>>;
  readonly storageRecords: Map<string, unknown>;
  readonly cacheRecords: Map<string, unknown>;
  setNow(nextMs: number): void;
  advanceNow(deltaMs: number): number;
}

export interface SchemaValidateFn {
  (value: unknown): boolean;
  errors?: Array<{ instancePath?: string; keyword?: string; message?: string }> | null;
}

export interface AdapterHarnessOptions {
  /** Optional schema lookup (e.g. `validatorFor` exported by `@elecon/cli`) to validate outputs & params against v1.0 schemas. */
  validatorFor?: (schemaName: string) => SchemaValidateFn | undefined;
  /** Enforce `adapter.origins` allowlist on every `fetch` call (default: true). */
  enforceOrigins?: boolean;
  /** Default mock context options merged into each invocation. */
  defaults?: MockContextOptions;
}

export interface AdapterInvokeResult<T> {
  result: T;
  ctx: MockEleconContext;
}

export interface AdapterHarness {
  readonly adapter: DefinedAdapter;
  invoke<K extends CapabilityId>(
    capability: K,
    params?: CapabilityParams<K>,
    options?: MockContextOptions,
  ): Promise<AdapterInvokeResult<CapabilityOutput<K>>>;
  invoke(
    capability: string,
    params?: Record<string, unknown>,
    options?: MockContextOptions,
  ): Promise<AdapterInvokeResult<unknown>>;
}

export declare function assertSerializableOutput<T>(value: T, code?: string): T;
export declare function matchesOriginRules(origins: readonly string[], targetUrl: string): boolean;
export declare function createMockResponse(spec?: MockResponseSpec, fallbackUrl?: string): Response;
export declare function createMockContext(options?: MockContextOptions): MockEleconContext;
export declare function createAdapterHarness(adapter: DefinedAdapter, options?: AdapterHarnessOptions): AdapterHarness;
export declare function withMockElecon<T>(ctx: MockEleconContext, fn: (ctx: MockEleconContext) => Promise<T> | T): Promise<T>;
