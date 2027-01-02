// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface ParamsEnergyUsage {
  /** 指定当前账户发现的表；多表提供者要求选择。 */
  meterId?: string;
  /** 查询起始时刻，RFC3339/UTC；缺失采用学校默认窗口。 */
  from?: string;
  /** 查询结束时刻，RFC3339/UTC；缺失采用学校默认窗口。 */
  to?: string;
}
