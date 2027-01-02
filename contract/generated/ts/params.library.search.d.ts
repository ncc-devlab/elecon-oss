// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface ParamsLibrarySearch {
  /** 书目关键词；去除首尾空白后非空。 */
  query: string;
  /** 页码，从1开始。 */
  page?: number;
  /** 每页书目数，1至50。 */
  size?: number;
}
