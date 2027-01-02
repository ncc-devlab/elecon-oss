// DO NOT EDIT —— 由 tools/src/codegen 从 contract/schema/ 生成。
// 改动请修改契约 schema 并重跑 `npm run codegen -w tools`。

export interface ClimateCommand {
  /** accepted 不等于 applied；只有独立状态核验才确认 applied。 */
  status: "accepted" | "applied" | "rejected" | "unknown";
}
