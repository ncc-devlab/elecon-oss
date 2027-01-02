// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface PageAction {
  /** succeeded/already 需脚本核验；unknown 表示副作用可能已发生且不可自动重发。 */
  status: "succeeded" | "already" | "ended" | "unsupported" | "cancelled" | "rejected" | "unknown";
  /** 脚本自定义的未完成原因标识（小写字母、数字与下划线），由同包页面解释；无法判断时省略。 */
  reason?: string;
  /** 已严格解析的业务对象 ID（如活动 ID）；取消或无有效对象时省略。 */
  referenceId?: string;
  /** 可选同包结构化结果负载，由同包页面解释，受宿主回复字节上限约束。 */
  data?: unknown;
}
