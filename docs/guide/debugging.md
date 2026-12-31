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

## 2. 离线验证入门示例

先运行 [快速开始的打包命令](quick-start.md#4-打包导入与查看)，再用仓库已安装的 Ajv 离线校验 `hello` 示例的输出契约（无需联网）：

```bash
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';

const source = readFileSync('docs/wiki/examples/hello/index.js', 'utf8');
const module = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);
const result = await module.capabilities['generic.section']({}, { section: 'welcome' });
const schema = JSON.parse(readFileSync('contract/schema/generic.section.schema.json', 'utf8'));
const ajv = new Ajv2020({ strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);
assert.equal(validate(result), true, JSON.stringify(validate.errors));
assert.equal(result.sectionId, 'welcome');
console.log('Wiki offline example: PASS');
JS
```

注意：Node 离线单测可直接引入 `@elecon/sdk/testing`（提供与真机对齐的 `createAdapterHarness`、`createMockContext`、`withMockElecon` 与 `assertSerializableOutput`，支持 `allowedOrigins` 域名白名单拦截、`fetch` `clone()`/`bodyUsed`/`tunnel`/`timeoutMs`、`assets.stat` `{ size, sha256 }`、`assets.readText`/`readJSON` 与 `allowedCredentials` 锁校验），配合 `@elecon/cli` 的 `loadAdapter` / `validatorFor` 与单命令 `npx elecon verify <dir> --json`、`npx elecon run <dir> <capability> --fixture <routes.json>` 完成本地全门禁与沙箱联调；宿主真实行为仍须在客户端 QuickJS 与目标平台 WebView 中核实。

### 2.1 免真机即时预览工作台（`elecon preview`）

开发期无需安装 Flutter 或打包真机安装包，可直接在本机启动浏览器预览台（仅监听 `127.0.0.1`，内存凭据关闭即销毁，严格执行 `manifest.network.origins` 白名单与 v1.0 JSON Schema 实时校验）：

```bash
# 直连模式（例如配合 sandbox.elecon.app 靶场或学校实网联调，监听源码热重载）
npx elecon preview ./my-school --live

# 离线夹具回放模式（配合 `elecon har sanitize` 生成的 routes.json）
npx elecon preview ./my-school --fixture ./my-school/tests/fixtures/routes.json
```

工作台提供三栏视图：左侧为能力列表 / JSON 参数 / 账号登录与持久设置；中间为移动端卡片预览、安装审查弹窗预览（`ScriptInstallReviewDialog` 域名与权限映射）与零出网 `PackagePage` 沙箱 `iframe`；右侧实时显示 v1.0 Schema 校验结果、出网域名白名单追踪与 `ctx.log` 日志。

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

## 4. Android / 桌面端 Debug CLI（`scripts/elecon-debug.py`）

Debug 构建的应用（包名 `com.ncclab.elecon`）在前台且已解锁目标 Profile 时，自动启用私有文件调试收件箱（；Profile / Release 构建完全不包含该入口）。

先以 Debug 模式启动客户端并停留在前台：

```bash
cd client
bash tool/with_build_time.sh fvm flutter run --debug
```

### 包热替换与日志追踪

在仓库根目录直接调用零外部依赖的 Python 3 CLI（多设备可前置 `--serial SERIAL`，桌面端可前置 `--local /path/to/application-support/debug-tools`）：

```bash
# 查看当前前台 Profile 与已安装脚本包列表
python3 scripts/elecon-debug.py status

# 同版本快速迭代：在适配器仓重新打包签发 .eleconpkg 后直接替换安装（仍强制验签与核对已绑定公钥）
npx elecon build --project school-scripts/xidian --out-dir /tmp/elecon-packages
python3 scripts/elecon-debug.py put /tmp/elecon-packages/school-xidian-undergraduate.eleconpkg

# 监听专用输出目录内的 *.eleconpkg 增删改自动同步，或卸载指定包
python3 scripts/elecon-debug.py sync /tmp/elecon-packages --watch
python3 scripts/elecon-debug.py remove enhancement-xidian-undergraduate-chaoxing

# 实时跟随调用与 HTTP 各阶段耗时（queue / dns / connect / headers / body）或按 trace 导出
python3 scripts/elecon-debug.py logs --follow --category runtime --tail 50
python3 scripts/elecon-debug.py traces --limit 5
python3 scripts/elecon-debug.py logs --trace TRACE_ID --output /tmp/elecon-call.jsonl
```

### 真机语义树 UI 自动化操作

无需坐标点击或额外输入法，直接通过 Flutter Semantics 树导航、填表与触发动作（快照绝不导出输入框当前文本值）：

```bash
python3 scripts/elecon-debug.py pages
python3 scripts/elecon-debug.py open feature/faculty
python3 scripts/elecon-debug.py ui
python3 scripts/elecon-debug.py input --label '教师姓名或关键词' --text '王'
python3 scripts/elecon-debug.py act tap --label '查询'
python3 scripts/elecon-debug.py --timeout 30 wait --label '查询' --action tap
python3 scripts/elecon-debug.py back
```

西电包的离线夹具回归与登录后真机页面巡检命令见 `elecon-adapters` 仓的 `school-scripts/xidian/README.md`。

### 底层私有收件箱文件协议

宿主每约 1 秒扫描一次 `files/debug-tools/inbox/`（单轮最多处理 8 条 32 位小写十六进制 `<requestId>.json` 请求；先写 `.tmp` 再原子重命名）：

| 操作 `operation` | 请求附加字段与暂存文件 | 说明 |
|---|---|---|
| `upsert` | 先将签名包原子写为 `inbox/<requestId>.eleconpkg`，再在 `<requestId>.json` 中携带 `"digest": "<package.json 的 64 位 hex SHA-256>"` | 宿主流式验签并核对 `digest`、已绑定公钥、学校与前置依赖后完成同版本替换 |
| `remove` | `"packageId": "<已安装包 ID>"` | 取消在途运行并移除该包安装记录 |
| `pages` / `open` / `back` / `ui` / `input` / `act` | `page`、`target`、`text`、`action` 等语义树参数 | 要求 `status.uiProtocol == 1`；结果写入 `results/<requestId>.json`（最多保留 64 份） |

## 5. 交付前检查清单

| 改动类型 | 推荐命令 |
|---|---|
| 仅文档 / 注释 | 检查相对链接与示例语法 |
| 学校适配器实现 | `npx elecon doctor <dir>` · `npx elecon verify <dir> --json` · `npm run check` |
| 在线契约预览 | `npx elecon preview <dir> --live`（配合 `https://sandbox.elecon.app` 靶场） |

提交代码时保持单一目的原子提交，新增依赖须确认许可证兼容，且严禁提交任何真实学生隐私、凭据、未脱敏抓包或私钥。
