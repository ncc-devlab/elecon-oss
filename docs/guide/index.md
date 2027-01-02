# 插件开发指南

首次开发请从[校园通知示例](quick-start.md)开始。已有项目可以直接查[能力参考](../reference/capabilities.md)。使用编程助手时，先阅读[AI 协作指南](agent-workflow.md)。

## 按任务查找

| 主题 | 文档 |
|---|---|
| 从零创建、调试并打包第一个脚本 | [快速开始](quick-start.md) · [学校包开发指南](adapters-development.md) |
| 考勤流水、判定、统计与校车时刻表 | [三项只读实验契约](attendance-transport.md) |
| 用户交互时机与宿主调用触发矩阵 | [用户动线与触发逻辑](user-journey.md) |
| 全局 `elecon` / `ctx` 端口、统一 `fetch`、内置标准库（`elecon:html` / `elecon:net` / `elecon:crypto`）与错误码 | [SDK 与宿主接口](sdk-and-host.md) |
| `defineAdapter` 能力选项、`defineSetting` 与宿主策略的边界 | [能力选项与设置项](capability-options.md) |
| 登录流程、保存密码、Cookie 快照与具名会话依赖图 | [登录与凭据](accounts.md) · [账号与具名会话](account-sessions.md) |
| 标准缓存、`storage.open` / `cache.open`、设置项与存储分层 | [数据与缓存](data.md) |
| 官方网页交互（`browser.interact`）、HTML 解析与包内本地页面 | [WebView、HTML 解析与包内本地页面](browser.md) |
| 卡片模板、门户绑定页、动态查询表单与扫码/相机/定位 | [卡片模板目录](cards.md) · [交互与前台输入](interactions.md) |
| Ed25519 打包签名、展开式包布局、公钥绑定与跨包依赖 | [源码包签名与依赖](package-signing.md) |
| 模拟响应、排查错误与交付 | [调试、验证与交付](debugging.md) |
| 授权、凭据存储与信任边界 | [安全模型与权限边界](security.md) |

精确接口字段始终以 [@elecon/sdk 入口声明](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/index.d.ts)、[SDK 类型声明](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/types.d.ts)、[全局类型](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/globals.d.ts)、[包内页面类型](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/package-page.d.ts)、[包清单 Schema](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-package.schema.json) 及 [领域 Schema](https://github.com/ncc-devlab/elecon-oss/tree/main/contract/schema/) 为准。
