// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface MessagesOpen {
  /** 网页关闭、交互超时或页面返回；仅描述浏览生命周期。 */
  status: "closed" | "timedOut" | "completed";
}
