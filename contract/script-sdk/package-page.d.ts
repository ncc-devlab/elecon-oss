/** SDK 1. Include this declaration for signed Android/iOS package HTML pages. */
import type { PageAction, ScheduleWeek, ScriptImage } from "./types.js";

export type PageRecordValue =
  | null | boolean | number | string
  | PageRecordValue[]
  | { [name: string]: PageRecordValue };

/** Read-only host visual/locale environment injected into `template: "package"` pages (ADR-147). */
export interface PackagePageEnvironment {
  readonly brightness: "light" | "dark";
  readonly highContrast: boolean;
  readonly reducedMotion: boolean;
  readonly locale: string;
  readonly rtl: boolean;
  readonly colors: {
    readonly surface: string;
    readonly card: string;
    readonly onSurface: string;
    readonly onSurfaceVariant: string;
    readonly primary: string;
    readonly onPrimary: string;
    readonly border: string;
  };
}

/** @experimental ADR-147: response shape for `window.eleconPage.hostRead("schedule.week", { week? })`. */
export interface HostScheduleWeekReadResult {
  readonly schoolSelected: boolean;
  readonly schedule: ScheduleWeek | null;
  readonly currentWeek: number | null;
  readonly availableWeeks: readonly number[];
  readonly emptyReason?: "no_school" | "no_cache";
}

export interface PackagePage {
  /** Frozen JSON arguments passed when opened via `ctx.browser.interact({ asset, args })` (empty array for static pages). */
  readonly args: readonly PageRecordValue[];
  /** Frozen host visual and locale environment tokens (ADR-147). */
  readonly environment: PackagePageEnvironment;
  storage: {
    entry(dataset: string, key: string): Promise<{ value: PageRecordValue; revision: string }>;
    write(dataset: string, key: string, revision: string, value: PageRecordValue): Promise<null>;
    remove(dataset: string, key: string, revision: string): Promise<null>;
  };
  /** Invokes a declared same-package shareable read (including `page.query`), without interactive input. */
  query(capability: string, params?: Record<string, PageRecordValue>): Promise<unknown>;
  /** @experimental ADR-147: reads a declared standardized host-cached domain for the active school (strictly offline packages only). */
  hostRead(domain: "schedule.week", params?: { week?: number }): Promise<HostScheduleWeekReadResult>;
  /** Runs this package's `page.action` in the foreground. Call synchronously from a
   * user gesture; each call admits one operation and is never retried by the host. */
  invoke(action: string, input?: string): Promise<PageAction>;
  /** Completes a transient `ctx.browser.interact({ asset })` session and returns `value` to the calling script. */
  complete?(value?: PageRecordValue): Promise<null>;
  scanQRCode(): Promise<{ text: string; format: "qrCode" } | null>;
  capturePhoto(): Promise<ScriptImage | null>;
}

declare global {
  interface Window { readonly eleconPage: PackagePage; }
}
