# `@elecon/cli` 与 `@elecon/sdk` 命令速查

Elecon 官方 SDK 与 CLI 已发布至 npm，外部适配器项目直接安装即可完成开发、校验、预览与打包签发：

```bash
npm install --save-dev --save-exact @elecon/cli@1.0.0 @elecon/sdk@1.0.0
```

## 常用命令

| 命令 | 用途 |
|---|---|
| `npx elecon init --dir ./my-school --id school-demo --school-id demo --school-name "示例大学" --yes` | 一键初始化 `elecon-script/1` 骨架与离线测试 |
| `npx elecon schema --list` | 列出全部标准能力读写属性与缓存策略 |
| `npx elecon schema <capability> --example --json` | 查询精确输入/输出 Schema 与合法示例 JSON |
| `npx elecon sdk-ref --json` | 输出 SDK 构造器、内置标准库、错误码与本地页类型摘要 |
| `npx elecon har inspect <raw.har> --host <domain>` | 本机检查浏览器导出的 HAR 抓包路由 |
| `npx elecon har sanitize <raw.har> --host <domain> --out <dir>` | 在本地生成待复核的夹具。人工检查残余隐私后再分享 |
| `npx elecon check <dir>` | 编译、校验 manifest、AST 权限与分块 |
| `npx elecon doctor [dir...] [--since <ver>] [--json]` | 核对 SDK/CLI 契约同步、升级变更与 QuickJS 兼容性 |
| `npx elecon verify [dir...] [--skip-tests] [--json]` | 单命令全门禁：同步 + 编译确定性 + QuickJS + PII/私钥扫描 + 离线单测 |
| `npx elecon preview <dir> --fixture <routes.json>` | 使用合成路由在本机浏览器预览适配器 |
| `npx elecon run <dir> <capability> --fixture <routes.json>` | 使用合成路由调用指定能力 |
| `npx elecon build --project <dir> --key <pem>` | 构建按需分块产物并签发 Ed25519 `.eleconpkg` |
| `npx elecon inspect --package <file>` | 验证签名与内容，查看包信息。签发操作见[发布指南](../guide/package-signing.md) |

## 相关入口

- 官方开源适配器仓库：<https://github.com/ncc-devlab/elecon-adapters>
- 在线模拟高校靶场：<https://sandbox.elecon.app>
- 契约与类型声明镜像：<https://github.com/ncc-devlab/elecon-oss/tree/main/contract>
