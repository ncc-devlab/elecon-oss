// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface ParamsNoticeList {
  /** 按分类过滤；省略 = 全部（与 elecon.notice.list.category 对齐） */
  category?: "academic" | "admin" | "event" | "unknown";
  /** 页码，从 1 起 */
  page?: number;
  /** 每页条数 */
  size?: number;
}
