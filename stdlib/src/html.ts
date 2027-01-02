import { is as cssIs, selectAll, selectOne } from "css-select";
import { type AnyNode, type ChildNode, type Document, type Element, isTag } from "domhandler";
import {
  getAttributeValue,
  getChildren,
  getParent,
  getText,
  hasAttrib,
  nextElementSibling,
  prevElementSibling,
} from "domutils";
import { parseDocument } from "htmlparser2";

export { selectAll, selectOne } from "css-select";
export { Comment, Document, Element, hasChildren, isCDATA, isTag, isText, Text } from "domhandler";
export {
  existsOne,
  filter,
  find,
  findAll,
  findOne,
  getAttributeValue,
  getChildren,
  getName,
  getParent,
  getSiblings,
  getText,
  hasAttrib,
  innerText,
  nextElementSibling,
  prevElementSibling,
  removeElement,
  replaceElement,
  textContent,
} from "domutils";
export { Parser, parseDocument } from "htmlparser2";

/** Backward-compatible `findOneChild` helper (removed in `domutils` 4.x). */
export function findOneChild<T extends AnyNode>(test: (elem: T) => boolean, nodes: T[]): T | undefined {
  return nodes.find(test);
}

// ---- 高层只读 HTML 查询与提取（loadHtml / HtmlNode / htmlToText） ----

export interface LoadHtmlOptions {
  /** Base URL used by `href()`, `src()`, and `form().action` for relative URL resolution. */
  baseUrl?: string;
  /** Optional input character cap before parsing (truncates oversized HTML defensively). */
  maxLength?: number;
}

export type HtmlAttrMatcher = string | RegExp | boolean | ((value: string | undefined) => boolean);

export type HtmlTextMatcher = string | RegExp | ((text: string) => boolean);

export interface HtmlFilter {
  /** Tag name or list of tag names (case-insensitive), e.g. `"input"` or `["td", "th"]`. */
  tag?: string | readonly string[];
  /** Additional CSS selector the element must match. */
  selector?: string;
  /** Exact `id` attribute match. */
  id?: string;
  /** Required class name or list of class names (all must be present). */
  className?: string | readonly string[];
  /** Attribute matchers keyed by lowercased attribute name. */
  attrs?: Record<string, HtmlAttrMatcher>;
  /** Matcher tested against the element's collapsed `text()`. */
  text?: HtmlTextMatcher;
  /** When true, only inspect direct child elements instead of all descendants. */
  direct?: boolean;
  /** Arbitrary predicate on the candidate `HtmlNode`. */
  where?: (node: HtmlNode) => boolean;
}

export interface HtmlTextOptions {
  /** CSS selector(s) for subtrees to omit from extracted text (e.g. `".time"`). */
  skip?: string | readonly string[];
  /** Optional output character limit. */
  maxLength?: number;
}

export interface HtmlToTextOptions extends HtmlTextOptions {
  /** Preserve paragraph/block/line breaks (same as `readableText()`). Default `false`. */
  readable?: boolean;
  /** Optional input character cap before parsing. */
  maxInputLength?: number;
}

export interface HtmlFormInput {
  tag: "input" | "select" | "textarea" | "button";
  type: string;
  id: string;
  name: string;
  value: string;
  disabled: boolean;
  checked: boolean;
  node: HtmlNode;
}

export interface HtmlForm {
  node: HtmlNode;
  id: string;
  action: string;
  method: string;
  inputs: HtmlFormInput[];
  /** Submittable non-disabled form fields keyed by `name`. */
  fields: Record<string, string>;
  /** Hidden `<input type="hidden">` values keyed by `name` (or `id` when `name` is absent). */
  hidden: Record<string, string>;
  /** Look up a control value by exact `name` or `id`. */
  field(nameOrId: string): string | undefined;
}

export interface HtmlTableOptions {
  maxRows?: number;
  maxCols?: number;
  maxCellChars?: number;
  minRows?: number;
  minCols?: number;
  allowNested?: boolean;
}

export interface HtmlTable {
  caption?: string;
  headerRowCount: number;
  headers: string[];
  rows: string[][];
  /** Map data rows (excluding header rows) to objects keyed by `headers`. */
  records(): Record<string, string>[];
}

const SKIPPED_TEXT_TAGS = new Set(["script", "style", "noscript", "template", "iframe"]);
const BLOCK_TEXT_TAGS = new Set([
  "p",
  "div",
  "section",
  "article",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "tr",
  "table",
  "blockquote",
  "pre",
  "header",
  "footer",
  "main",
  "aside",
  "nav",
  "dt",
  "dd",
]);
const NON_SUBMITTED_INPUT_TYPES = new Set(["submit", "button", "reset", "image", "file"]);

function normalizeSkipSelectors(skip?: string | readonly string[]): string[] {
  if (!skip) return [];
  return typeof skip === "string" ? [skip] : [...skip].filter((s) => typeof s === "string" && s.length > 0);
}

function shouldSkipElement(node: Element, skipSelectors: readonly string[]): boolean {
  const tag = node.name.toLowerCase();
  if (SKIPPED_TEXT_TAGS.has(tag)) return true;
  for (const selector of skipSelectors) {
    if (cssIs(node, selector)) return true;
  }
  return false;
}

function walkPlainText(node: AnyNode, skipSelectors: readonly string[]): string {
  if (node.type === "text") return node.data;
  if (node.type === "root") {
    return (node as Document).children.map((child) => walkPlainText(child, skipSelectors)).join("");
  }
  if (!isTag(node)) return "";
  if (shouldSkipElement(node, skipSelectors)) return "";
  const tag = node.name.toLowerCase();
  if (tag === "br") return "\n";
  const inner = node.children.map((child) => walkPlainText(child, skipSelectors)).join("");
  if (tag === "td" || tag === "th") return `${inner}\t`;
  return BLOCK_TEXT_TAGS.has(tag) ? `\n${inner}\n` : inner;
}

function formatReadableText(raw: string, maxLength?: number): string {
  const result = raw
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return maxLength !== undefined ? result.slice(0, maxLength) : result;
}

function formatCollapsedText(raw: string, maxLength?: number): string {
  const result = raw.replace(/\s+/g, " ").trim();
  return maxLength !== undefined ? result.slice(0, maxLength) : result;
}

function resolveMaybeUrl(raw: string | undefined, baseUrl?: string): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!baseUrl) return trimmed;
  try {
    return new URL(trimmed, baseUrl).href;
  } catch {
    return null;
  }
}

function matchesAttr(actual: string | undefined, matcher: HtmlAttrMatcher): boolean {
  if (typeof matcher === "boolean") return matcher ? actual !== undefined : actual === undefined;
  if (typeof matcher === "string") return actual === matcher;
  if (matcher instanceof RegExp) return actual !== undefined && matcher.test(actual);
  if (typeof matcher === "function") return Boolean(matcher(actual));
  return false;
}

function matchesText(actual: string, matcher: HtmlTextMatcher): boolean {
  if (typeof matcher === "string") return actual.includes(matcher);
  if (matcher instanceof RegExp) return matcher.test(actual);
  if (typeof matcher === "function") return Boolean(matcher(actual));
  return false;
}

function matchesFilter(node: HtmlNode, spec: string | HtmlFilter): boolean {
  if (!isTag(node.raw)) return false;
  if (typeof spec === "string") return cssIs(node.raw, spec);
  if (spec.tag !== undefined) {
    const allowed = typeof spec.tag === "string" ? [spec.tag] : spec.tag;
    if (!allowed.some((name) => name.toLowerCase() === node.tag)) return false;
  }
  if (spec.id !== undefined && node.id !== spec.id) return false;
  if (spec.className !== undefined) {
    const required = typeof spec.className === "string" ? [spec.className] : spec.className;
    for (const cls of required) {
      if (!node.hasClass(cls)) return false;
    }
  }
  if (spec.attrs !== undefined) {
    for (const [name, matcher] of Object.entries(spec.attrs)) {
      if (!matchesAttr(node.attr(name), matcher)) return false;
    }
  }
  if (spec.selector !== undefined && !cssIs(node.raw, spec.selector)) return false;
  if (spec.text !== undefined && !matchesText(node.text(), spec.text)) return false;
  if (spec.where !== undefined && !spec.where(node)) return false;
  return true;
}

function collectDescendants(root: AnyNode, direct: boolean): Element[] {
  const out: Element[] = [];
  const visit = (children: readonly ChildNode[]) => {
    for (const child of children) {
      if (!isTag(child)) continue;
      out.push(child);
      if (!direct && child.children.length > 0) visit(child.children);
    }
  };
  visit(getChildren(root));
  return out;
}

function boundedSpan(node: Element, attr: string, max: number): number {
  const raw = Number.parseInt(getAttributeValue(node, attr) || "1", 10);
  if (!Number.isFinite(raw) || raw < 1) return 1;
  return Math.min(raw, max);
}

function extractFormInput(el: HtmlNode): HtmlFormInput | null {
  const tag = el.tag;
  if (tag !== "input" && tag !== "select" && tag !== "textarea" && tag !== "button") return null;
  const id = el.id;
  const name = el.attr("name") ?? "";
  const disabled = el.hasAttr("disabled");
  if (tag === "input") {
    const type = (el.attr("type") || "text").trim().toLowerCase() || "text";
    return {
      tag,
      type,
      id,
      name,
      value: el.attr("value") ?? "",
      disabled,
      checked: el.hasAttr("checked"),
      node: el,
    };
  }
  if (tag === "textarea") {
    return {
      tag,
      type: "textarea",
      id,
      name,
      value: getText(el.raw),
      disabled,
      checked: false,
      node: el,
    };
  }
  if (tag === "select") {
    const options = el.all("option");
    const chosen = options.find((opt) => opt.hasAttr("selected")) ?? options[0];
    const value = chosen ? (chosen.attr("value") ?? chosen.text()) : "";
    return {
      tag,
      type: "select",
      id,
      name,
      value,
      disabled,
      checked: false,
      node: el,
    };
  }
  const type = (el.attr("type") || "submit").trim().toLowerCase() || "submit";
  return {
    tag: "button",
    type,
    id,
    name,
    value: el.attr("value") ?? "",
    disabled,
    checked: false,
    node: el,
  };
}

function buildHtmlForm(formNode: HtmlNode, baseUrl?: string): HtmlForm {
  const inputs: HtmlFormInput[] = [];
  for (const el of formNode.all("input, select, textarea, button")) {
    const parsed = extractFormInput(el);
    if (parsed) inputs.push(parsed);
  }
  const fields: Record<string, string> = {};
  const hidden: Record<string, string> = {};
  for (const input of inputs) {
    if (input.tag === "input" && input.type === "hidden") {
      const key = input.name || input.id;
      if (key && !Object.hasOwn(hidden, key)) hidden[key] = input.value;
    }
    if (input.disabled || !input.name) continue;
    if (input.tag === "button") continue;
    if (input.tag === "input") {
      if (NON_SUBMITTED_INPUT_TYPES.has(input.type)) continue;
      if (input.type === "checkbox" || input.type === "radio") {
        if (!input.checked) continue;
        fields[input.name] = input.node.hasAttr("value") ? input.value : "on";
        continue;
      }
    }
    fields[input.name] = input.value;
  }
  const rawAction = (formNode.attr("action") ?? "").trim();
  const action = rawAction ? (resolveMaybeUrl(rawAction, baseUrl) ?? rawAction) : "";
  const method = (formNode.attr("method") || "get").trim().toLowerCase() || "get";
  return {
    node: formNode,
    id: formNode.id,
    action,
    method,
    inputs,
    fields,
    hidden,
    field(nameOrId: string): string | undefined {
      const found = inputs.find((input) => input.name === nameOrId || input.id === nameOrId);
      return found?.value;
    },
  };
}

function buildHtmlTable(tableEl: Element, options: HtmlTableOptions = {}): HtmlTable | null {
  const maxRows = options.maxRows ?? 200;
  const maxCols = options.maxCols ?? 16;
  const maxCellChars = options.maxCellChars ?? 240;
  const minRows = options.minRows ?? 2;
  const minCols = options.minCols ?? 2;
  const allowNested = options.allowNested ?? false;

  if (!allowNested && selectOne("table", tableEl) !== null) return null;

  const cellText = (node: Element): string =>
    formatReadableText(walkPlainText(node, [])).replace(/\n+/g, " / ").trim();

  const captionNode = getChildren(tableEl).find(
    (c): c is Element => isTag(c) && c.name.toLowerCase() === "caption",
  );
  const caption = captionNode ? cellText(captionNode) : "";

  const rawRows: Array<{ cells: Element[]; inThead: boolean }> = [];
  const collectRows = (parent: Element, inThead = false) => {
    for (const child of getChildren(parent)) {
      if (!isTag(child)) continue;
      const tag = child.name.toLowerCase();
      if (tag === "tr") {
        const cells = getChildren(child).filter(
          (c): c is Element => isTag(c) && (c.name.toLowerCase() === "td" || c.name.toLowerCase() === "th"),
        );
        if (cells.length > 0) rawRows.push({ cells, inThead });
      } else if (tag === "thead" || tag === "tbody" || tag === "tfoot") {
        collectRows(child, inThead || tag === "thead");
      }
    }
  };
  collectRows(tableEl);
  if (rawRows.length < minRows || rawRows.length > maxRows) return null;

  const grid: Array<Array<string | undefined>> = [];
  const headerFlags: boolean[] = [];
  let maxObservedCols = 0;
  let nonEmptyCells = 0;

  for (let r = 0; r < rawRows.length; r++) {
    if (!grid[r]) grid[r] = [];
    const { cells, inThead } = rawRows[r];
    let col = 0;
    let nonEmptyInRow = 0;
    let thInRow = 0;

    for (const cell of cells) {
      while (grid[r][col] !== undefined) col++;
      if (col >= maxCols) return null;
      const value = cellText(cell);
      if (maxCellChars > 0 && Number.isFinite(maxCellChars) && value.length > maxCellChars) return null;
      if (value) {
        nonEmptyCells++;
        nonEmptyInRow++;
        if (cell.name.toLowerCase() === "th") thInRow++;
      }
      const colSpan = Math.min(boundedSpan(cell, "colspan", maxCols), maxCols - col);
      const rowSpan = Math.min(boundedSpan(cell, "rowspan", maxRows), maxRows - r);
      for (let dr = 0; dr < rowSpan; dr++) {
        const targetRow = r + dr;
        if (!grid[targetRow]) grid[targetRow] = [];
        for (let dc = 0; dc < colSpan; dc++) {
          if (grid[targetRow][col + dc] === undefined) {
            grid[targetRow][col + dc] = dr === 0 && dc === 0 ? value : dr > 0 && dc === 0 ? value : "";
          }
        }
      }
      col += colSpan;
      if (col > maxObservedCols) maxObservedCols = col;
    }
    headerFlags[r] = inThead || (nonEmptyInRow > 0 && thInRow === nonEmptyInRow);
  }

  if (
    maxObservedCols < minCols ||
    maxObservedCols > maxCols ||
    nonEmptyCells < minCols ||
    grid.length > maxRows
  ) {
    return null;
  }

  const normalized: string[][] = [];
  const normalizedHeaderFlags: boolean[] = [];
  for (let r = 0; r < grid.length; r++) {
    const padded = Array.from({ length: maxObservedCols }, (_, i) => (grid[r]?.[i] ?? "").trim());
    if (padded.some((v) => v.length > 0)) {
      normalized.push(padded);
      normalizedHeaderFlags.push(Boolean(headerFlags[r]));
    }
  }
  if (normalized.length < minRows) return null;

  const keepCols: number[] = [];
  for (let c = 0; c < maxObservedCols; c++) {
    if (normalized.some((row) => row[c].length > 0)) keepCols.push(c);
  }
  if (keepCols.length < minCols) return null;

  const rows = normalized.map((row) => keepCols.map((c) => row[c]));
  let headerRowCount = 0;
  while (headerRowCount < Math.min(4, rows.length - 1) && normalizedHeaderFlags[headerRowCount]) {
    headerRowCount++;
  }
  const headers = headerRowCount > 0 ? [...rows[0]] : [];

  return {
    ...(caption ? { caption } : {}),
    headerRowCount,
    headers,
    rows,
    records(): Record<string, string>[] {
      if (headerRowCount === 0) return [];
      const out: Record<string, string>[] = [];
      for (let r = headerRowCount; r < rows.length; r++) {
        const record: Record<string, string> = {};
        for (let c = 0; c < headers.length; c++) {
          const key = headers[c];
          if (key) record[key] = rows[r][c] ?? "";
        }
        out.push(record);
      }
      return out;
    },
  };
}

export class HtmlNode {
  readonly raw: AnyNode;
  private readonly _baseUrl?: string;

  constructor(node: AnyNode, baseUrl?: string) {
    this.raw = node;
    this._baseUrl = baseUrl;
  }

  get isDocument(): boolean {
    return this.raw.type === "root";
  }

  get tag(): string {
    return isTag(this.raw) ? this.raw.name.toLowerCase() : "";
  }

  get id(): string {
    return this.attr("id") ?? "";
  }

  get classes(): string[] {
    const raw = this.attr("class");
    return raw ? raw.trim().split(/\s+/).filter(Boolean) : [];
  }

  get attrs(): Readonly<Record<string, string>> {
    if (!isTag(this.raw) || !this.raw.attribs) return Object.freeze({});
    return Object.freeze({ ...this.raw.attribs });
  }

  attr(name: string): string | undefined {
    if (!isTag(this.raw)) return undefined;
    return getAttributeValue(this.raw, name.toLowerCase());
  }

  hasAttr(name: string): boolean {
    if (!isTag(this.raw)) return false;
    return hasAttrib(this.raw, name.toLowerCase());
  }

  hasClass(name: string): boolean {
    return this.classes.includes(name);
  }

  href(baseUrl?: string): string | null {
    return resolveMaybeUrl(this.attr("href"), baseUrl ?? this._baseUrl);
  }

  src(baseUrl?: string): string | null {
    return resolveMaybeUrl(this.attr("src"), baseUrl ?? this._baseUrl);
  }

  is(selector: string): boolean {
    return isTag(this.raw) && cssIs(this.raw, selector);
  }

  matches(filterSpec: string | HtmlFilter): boolean {
    return matchesFilter(this, filterSpec);
  }

  one(selector: string): HtmlNode | null {
    const opts = isTag(this.raw) ? { context: this.raw } : undefined;
    const found = selectOne(selector, this.raw, opts);
    return found ? new HtmlNode(found, this._baseUrl) : null;
  }

  all(selector: string): HtmlNode[] {
    const opts = isTag(this.raw) ? { context: this.raw } : undefined;
    return selectAll(selector, this.raw, opts).map((el) => new HtmlNode(el, this._baseUrl));
  }

  has(selector: string): boolean {
    return this.one(selector) !== null;
  }

  find(filterSpec: string | HtmlFilter): HtmlNode | null {
    if (typeof filterSpec === "string") return this.one(filterSpec);
    for (const el of collectDescendants(this.raw, Boolean(filterSpec.direct))) {
      const wrapped = new HtmlNode(el, this._baseUrl);
      if (matchesFilter(wrapped, filterSpec)) return wrapped;
    }
    return null;
  }

  findAll(filterSpec?: string | HtmlFilter, limit?: number): HtmlNode[] {
    const max = limit !== undefined && limit >= 0 ? limit : Number.POSITIVE_INFINITY;
    if (max === 0) return [];
    if (typeof filterSpec === "string") {
      const matched = this.all(filterSpec);
      return Number.isFinite(max) ? matched.slice(0, max) : matched;
    }
    const results: HtmlNode[] = [];
    for (const el of collectDescendants(this.raw, Boolean(filterSpec?.direct))) {
      const wrapped = new HtmlNode(el, this._baseUrl);
      if (!filterSpec || matchesFilter(wrapped, filterSpec)) {
        results.push(wrapped);
        if (results.length >= max) break;
      }
    }
    return results;
  }

  children(filterSpec?: string | HtmlFilter): HtmlNode[] {
    const out: HtmlNode[] = [];
    for (const child of getChildren(this.raw)) {
      if (!isTag(child)) continue;
      const wrapped = new HtmlNode(child, this._baseUrl);
      if (!filterSpec || matchesFilter(wrapped, filterSpec)) out.push(wrapped);
    }
    return out;
  }

  parent(): HtmlNode | null {
    const p = getParent(this.raw);
    return p && isTag(p) ? new HtmlNode(p, this._baseUrl) : null;
  }

  closest(filterSpec: string | HtmlFilter): HtmlNode | null {
    let cur: AnyNode | null = this.raw;
    while (cur && isTag(cur)) {
      const wrapped = new HtmlNode(cur, this._baseUrl);
      if (matchesFilter(wrapped, filterSpec)) return wrapped;
      cur = getParent(cur);
    }
    return null;
  }

  next(filterSpec?: string | HtmlFilter): HtmlNode | null {
    let cur: Element | null = nextElementSibling(this.raw);
    if (!filterSpec) return cur ? new HtmlNode(cur, this._baseUrl) : null;
    while (cur) {
      const wrapped = new HtmlNode(cur, this._baseUrl);
      if (matchesFilter(wrapped, filterSpec)) return wrapped;
      cur = nextElementSibling(cur);
    }
    return null;
  }

  prev(filterSpec?: string | HtmlFilter): HtmlNode | null {
    let cur: Element | null = prevElementSibling(this.raw);
    if (!filterSpec) return cur ? new HtmlNode(cur, this._baseUrl) : null;
    while (cur) {
      const wrapped = new HtmlNode(cur, this._baseUrl);
      if (matchesFilter(wrapped, filterSpec)) return wrapped;
      cur = prevElementSibling(cur);
    }
    return null;
  }

  siblings(filterSpec?: string | HtmlFilter): HtmlNode[] {
    const parent = getParent(this.raw);
    if (!parent) return [];
    const out: HtmlNode[] = [];
    for (const child of getChildren(parent)) {
      if (child === this.raw || !isTag(child)) continue;
      const wrapped = new HtmlNode(child, this._baseUrl);
      if (!filterSpec || matchesFilter(wrapped, filterSpec)) out.push(wrapped);
    }
    return out;
  }

  text(options?: HtmlTextOptions): string {
    const skip = normalizeSkipSelectors(options?.skip);
    return formatCollapsedText(walkPlainText(this.raw, skip), options?.maxLength);
  }

  readableText(options?: HtmlTextOptions): string {
    const skip = normalizeSkipSelectors(options?.skip);
    return formatReadableText(walkPlainText(this.raw, skip), options?.maxLength);
  }

  form(selector?: string): HtmlForm | null {
    if (!selector && this.tag === "form") return buildHtmlForm(this, this._baseUrl);
    const target = this.one(selector ?? "form");
    return target ? buildHtmlForm(target, this._baseUrl) : null;
  }

  forms(selector = "form"): HtmlForm[] {
    const matched = this.all(selector);
    if (matched.length === 0 && this.tag === "form" && this.is(selector)) {
      return [buildHtmlForm(this, this._baseUrl)];
    }
    return matched.map((node) => buildHtmlForm(node, this._baseUrl));
  }

  table(options?: HtmlTableOptions): HtmlTable | null {
    if (isTag(this.raw) && this.tag === "table") return buildHtmlTable(this.raw, options);
    const target = this.one("table");
    return target && isTag(target.raw) ? buildHtmlTable(target.raw, options) : null;
  }
}

/**
 * Parse an HTML document or fragment into an ergonomic read-only `HtmlNode` root.
 * Supports CSS selectors (`one`/`all`/`has`), JSSoup-style filters (`find`/`findAll`),
 * element navigation (`children`/`next`/`prev`/`closest`), clean text extraction,
 * and structured `form()` / `table()` extraction.
 */
export function loadHtml(html: unknown, options: LoadHtmlOptions = {}): HtmlNode {
  let source = typeof html === "string" ? html : html == null ? "" : String(html);
  if (options.maxLength !== undefined && options.maxLength >= 0 && source.length > options.maxLength) {
    source = source.slice(0, options.maxLength);
  }
  return new HtmlNode(parseDocument(source), options.baseUrl);
}

/** Wrap an existing `domhandler` node as an `HtmlNode`. */
export function wrapHtmlNode(node: AnyNode, baseUrl?: string): HtmlNode {
  return new HtmlNode(node, baseUrl);
}

/** Convert an HTML snippet into clean plain text (skipping scripts/styles/iframes). */
export function htmlToText(html: unknown, options: HtmlToTextOptions = {}): string {
  const doc = loadHtml(html, { maxLength: options.maxInputLength });
  return options.readable ? doc.readableText(options) : doc.text(options);
}

// ---- adapter 通用工具（与 HTML 解析紧耦合的 helper，audit 发现两 adapter 逐字重复） ----

/**
 * "2026-06-12" / "2026/06/12" / "2026.06.12" / "2026年6月12日" → RFC3339/UTC。
 * 校验真实公历日期；无法识别或非法日期返回 null → 调用方省略 `publishedAt`。
 */
export function normalizeDate(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const m =
    s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/) ??
    s.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日?/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() + 1 !== month || check.getUTCDate() !== day) {
    return null;
  }
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T00:00:00Z`;
}

/**
 * 标准 URL 绝对化（基于宿主内置 `URL`）：支持 `./`、`../`、`//host`、`?query` 等相对路径，
 * 并仅放行 `http:` / `https:` 协议（拒绝 `javascript:` / `data:` 等非 HTTP(S) 链接）。
 */
export function makeUrlAbsolute(href: string, base: string): string {
  if (typeof href !== "string") return "";
  const trimmed = href.trim();
  if (!trimmed) return "";
  try {
    const resolved = new URL(trimmed, base);
    if (resolved.protocol !== "http:" && resolved.protocol !== "https:") return "";
    return resolved.href;
  } catch {
    return "";
  }
}
