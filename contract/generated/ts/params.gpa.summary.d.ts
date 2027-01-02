// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface ParamsGpaSummary {
  /** 可选学期标识，如 2025-2026-2；缺省按学校默认范围汇总。 */
  term?: string;
  /** 可选统计窗口标识（如学期、学年或全学段）；缺省按学校默认口径统计。 */
  window?: string;
}
