# Elecon 脚本作者 Wiki

学校脚本作者使用 `@elecon/sdk`（`defineAdapter`、`defineVariants`、`defineAccount`、`defineSession`、`defineTunnel` 等）配合标准 TypeScript/ES 模块与 `async/await` 编写学校协议，无需手写冗长 `manifest.json`，由 `elecon build`自动完成按需分块打包、多语言 `locales/*.json` 聚合、显式权限静态核对与 Ed25519 签名。当前统一采用 **`elecon-script/1` 签名源码包、`sdkVersion = 1` 与 `schemaVersion = "1.0"`** 单基线。

## 阅读导航

| 主题 | 文档 |
|---|---|
| 从零创建、调试并打包第一个脚本 | [快速开始](quick-start.md) · [学校包开发指南](adapters-development.md) |
| 用户交互时机与宿主调用触发矩阵 | [用户动线与触发逻辑](user-journey.md) |
| 全局 `elecon` / `ctx` 端口、统一 `fetch`、内置标准库（`elecon:html` / `elecon:net` / `elecon:crypto`）与错误码 | [SDK 与宿主接口](sdk-and-host.md) |
| `defineAdapter` 能力选项、`defineSetting` 与选项与宿主策略的边界 | [能力选项与设置项](capability-options.md) |
| 登录流程、保存密码、Cookie 快照与具名会话依赖图 | [登录与凭据](accounts.md) · [账号与具名会话](account-sessions.md) |
| 标准缓存、`storage.open` / `cache.open`、设置项与存储分层 | [数据与缓存](data.md) |
| 官方网页交互（`browser.interact`）、HTML 解析与包内本地页面 | [WebView、HTML 解析与包内本地页面](browser.md) |
| 卡片模板、门户绑定页、动态查询表单与扫码/相机/定位 | [卡片模板目录](cards.md) · [交互与前台输入](interactions.md) |
| Ed25519 打包签名、展开式包布局、公钥绑定与跨包依赖 | [源码包签名与依赖](package-signing.md) |
| 真机文件热替换、语义树调试 CLI、脱敏日志与交付检查 | [调试、验证与交付](debugging.md) |
| 安全四原则、`H / S` 凭据存储与信任边界 | [安全模型与权限边界](security.md) |

精确接口字段始终以 [@elecon/sdk 入口声明](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/index.d.ts)、[SDK 类型声明](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/types.d.ts)、[全局类型](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/globals.d.ts)、[包内页面类型](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/package-page.d.ts)、[包清单 Schema](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-package.schema.json) 及 [领域 Schema](https://github.com/ncc-devlab/elecon-oss/tree/main/contract/schema/) 为准。
