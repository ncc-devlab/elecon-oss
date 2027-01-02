// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface ParamsMessagesSession {
  /** 默认 status，仅查询；login 为显式登录；logout 仅清除此服务本地会话，不等于远端注销。 */
  operation?: "status" | "login" | "logout";
}
