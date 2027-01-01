# 调试、验证与交付

[返回目录](index.md) · 建议先完成：[快速开始](quick-start.md)

## 1. 常见问题分层排查

| 现象 | 优先核查项 |
|---|---|
| 无法打包签发 | `elecon.package.ts` 默认导出是否为 `defineAdapter` / `defineVariants`、`permissions` 是否完整声明全部用到的宿主端口（遗漏时报 `script_package_permission_undeclared`）、`sdkVersion: 1`、逻辑路径规则（禁止首尾 `.` 与 Windows 保留设备名）、同包能力依赖与文件体积上限 |
| 安装成功但首页不显示卡片 | 当前选定 `schoolId` 是否一致、包是否启用、`cards[].type` 及配套必需能力是否齐全、看板编辑中是否被隐藏 |
| 调用运行报错 | `export const capabilities` 导出键名、参数 Schema、QuickJS 支持的 API 范围、固定错误码与返回 JSON Schema 校验 |
| HTTP 请求被拒绝（`network_denied`） | `network.origins` 是否包含精确协议/主机/端口及全部重定向目标跳、`ipAllow` 限制、声明的纯 JS 隧道（`tunnelId` / `tunnelPackageId`）会话是否已登录就绪 |
| 登录后业务仍报 `authentication_required` | 登录流是否真正向业务 API 核验过会话、Cookie 快照是否覆盖 API 路径与域名、母会话到子会话的 `exchange` 是否生效 |
| 升级包后仍看到旧结果 | 是否已重新导入并批准新版本 `digest`、页面是否绑定了另一个包来源、本地缓存的获取时间与 TTL |
| 后台预加载中无法弹窗或打开网页 | `preload: true` 与 `interactive: false` 调用严格禁止任何 UI/浏览器交互，须放到用户主动触发的前台入口 |
| 包内本地页面（`template: "package"`）无法请求外部接口 | `PackagePage` 强制 100% 零外部网络出网，所有远端只读查询必须经 `window.eleconPage.query(...)` 委托同包后台能力完成 |
| 控制或提交超时 | 必须保留 `unknown` 状态提示用户核实，严禁在 catch 分支或重登后自动重发写请求 |

## 2. 复现和定位问题

完成[快速开始](quick-start.md)后，在包含 `my-school` 的项目目录执行。

```bash
npx elecon schema notice.list --example --json
npx elecon test ./my-school
npx elecon verify ./my-school --json
```

1. 先对照参数和输出结构。比如空列表应返回 `{ items: [] }`，不能省略 `items`。
2. 在 `my-school/tests/adapter.test.mjs` 的 `routes` 中模拟响应。先跑通 200 和 503 两个基准用例，再补一条能触发问题的合成响应。
3. 检查失败阶段和退出码。若测试被跳过，请记录缺少的验证，不能将静态检查通过当作插件已在客户端运行。

想直接看卡片时，打开[离线插件工作台](https://elecon.app/play/)。本地调试已有离线路由的项目，可使用 `npx elecon preview ./my-school --fixture ./routes.json`，把路径换成自己的合成夹具。只有获得明确授权后才可使用 `--live` 访问声明的来源。

## 3. 错误分类与脱敏日志

### 结构化错误与取消边界（`elecon.errors`）

- **统一脚本语义构造器**：
  - `throw elecon.errors.authRequired({ account?, session? })`（映射为 `authentication_required`，只读非独占能力带 `exchange` 子会话时宿主自动换票重试一次；否则精确引导对应账号/会话登录）
  - `throw elecon.errors.configRequired({ setting? })`（映射为 `configuration_required`，提示前往设置并在静默预加载中跳过）
  - `throw elecon.errors.unavailable({ retryAfter? })`（映射为 `source_unavailable`，学校服务器 `5xx` 或维护停机时保留旧缓存并提示稍后重试）
  - `throw elecon.errors.invalidResponse(reason?)`（映射为 `source_response_invalid`，学校页面改版或字段解析异常时保留旧缓存并提示接口格式异常）
  - `throw elecon.errors.invalidInput(reason?)`（映射为 `input_invalid_request`）
  - `throw elecon.errors.timeout(reason?)` / `authTimeout(reason?)`（映射为 `script_timeout` / `authentication_timeout`）
  - `throw elecon.errors.business(localCode, message?)`（映射为 `script_business_error` 并附带 `businessCode: "<packageId>:<localCode>"`；优先展示 `locales` 中 `"error.<localCode>"`，否则回退经控制符清理、凭据防泄漏校验与 `≤ 160` 字符自动截断的 `message`）
  - `throw elecon.errors.cancelled({ reason? })`（映射为 `input_cancelled`，将交互返回 `null` 或 `status: "closed"` 的用户取消交由宿主统一处理）
- **宿主错误、取消与超时识别函数（`elecon.errors.isHostError(err)` / `isCancelled(err)` / `isTimeout(err)`）**：在 `catch (err)` 中捕获到宿主抛出的受控错误或取消时返回 `true`，脚本**必须直接 `throw err` 原样重抛**，切勿改写为 `authRequired`：

| 宿主受控 `code` | 含义与宿主行为 |
|---|---|
| `authentication_timeout` / `script_cancelled` | 可见网页认证超时或用户离开页面取消 |
| `network_denied` | 目标 URL/IP 超出包 `network` 声明范围 |
| `credential_persist_failed` / `account_storage_failed` | 底层 `H / S` 凭据库落盘失败，必须中止依赖该记录的后续外部操作 |
| `account_interactive_fallback` | 用户在密码框主动点击「使用学校网页登录」，脚本据此切入 `browser.interact` |
| `input_*` / `scanner_*` / `device_input_*` | 前台表单、扫码或相机/定位取消、忙碌或权限拒绝 |

未通过 `elecon.errors.*` 构造的普通 JS 异常（如 `TypeError`）一律被宿主隔离为 `adapter_failed`（UI 仅展示通用提示，脱敏摘要写入本地调试日志）；HTTP `4xx`/`5xx` 仍会正常解析出 `Response` 对象，脚本须检查 `response.ok` / `response.status`。

宿主可跨越桥接抛出的**完整**失败码集合见 [contract/host-error-codes.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/host-error-codes.json)（单一事实源，由此导出 `@elecon/sdk` 导出的 `HostErrorCode` 联合类型 [host_error_codes.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/generated/ts/host_error_codes.d.ts)）。上表只是其中最常见的几项；遇到未列出的 `code` 时以该文件为准。

### 脱敏运行日志

使用 `elecon.log("info", "campus_session_probe_started")` 输出固定阶段标记，**严禁记录密码、Cookie、Token、学号、原始请求/响应体、DOM 片段或二维码原文**。Debug 构建会将脱敏后的 JSONL 日志写入私有 `debug-tools/logs/dev-log.jsonl`（单文件目标上限 `4 MiB`，轮转时 gzip 打包为 `dev-log.jsonl.1.gz`、`.2.gz`、`.3.gz`，`.1.gz` 最新、最多保留 3 份归档并在超出时删除最旧归档；内存 UI 环缓冲显示最近 500 条；Release 构建不落盘调试日志）。

宿主诊断统一使用 `host/1` 记录，字段按固定顺序输出并做 token 净化：

```text
host/1 event=script.http trace=<id> capability=grades.list method=GET elapsedMs=42 waitMs=3 url=https://host/path result=ok status=200 queueMs=3 ...
```

固定字段包括 `event`、`trace`、`capability`、`method`、`elapsedMs`、`waitMs`、`url`、`result`、`slotChange`、`runningSlots`/`waitingSlots`/`slotLimit`；其余字段按名称排序。URL 仅保留经 `formatUrlForLog` 脱敏后的无参地址，不得携带 header/body、Cookie、Token 或异常原文。槽位变更使用 `event=slot.change` 记录等待、获取、释放、取消与过期。

## 4. 交付前检查

- 提供可复现的合成样例和验证结果，注明哪些客户端行为仍待实测。
- 说明权限、网络来源和持久化变化。官方适配器仓库另执行 `npm run check`。
- 参阅[AI 协作指南](agent-workflow.md)和[签名与升级](package-signing.md)。
