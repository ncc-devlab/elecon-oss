// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface ParamsAccountSession {
  /** 包内账号声明的稳定 id。 */
  account: string;
  /** status 只读验证；login 用户明确触发且不自动重试；logout 用户明确触发退出并清理该账号会话。 */
  operation: "status" | "login" | "logout";
}
