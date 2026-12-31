# 学校包开发指南

[返回目录](index.md) · [用户动线与触发逻辑](user-journey.md) · [快速开始](quick-start.md)

本指南面向新学校适配作者与仓内学校脚本维护者。当前全仓采用预发版单基线：签名源码包格式 `elecon-script/1`、宿主 `sdkVersion = 1`、全部领域能力 `schemaVersion = "1.0"`。精确契约定义见 [包清单 Schema](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-package.schema.json)、[能力策略表](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-capabilities.json)、[领域 Schema 目录](https://github.com/ncc-devlab/elecon-oss/tree/main/contract/schema/) 与 [SDK 类型声明](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/types.d.ts)。

## 1. 仓库资产与职责边界

学校专有协议、认证流、业务签名、HTML 选择器与字段归一化全部封装在受信学校脚本包中；客户端宿主负责签名与全文件哈希核验、身份与凭据保护、声明式网络与纯 JS 隧道边界、标准契约校验、原生领域页面及受控网页容器。

| 资产 | 仓库路径 | 用途 |
|---|---|---|
| 最小合成模板 | [school-scripts/_template/](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/) | 复制 HTTP、浏览器、签到、隧道、多语言、离线资产等骨架 |
| 标准库与脚手架 | [school-scripts/README.md](https://github.com/ncc-devlab/elecon-adapters) | 仅含内置 `_stdlib`、`_template` 与 `test-support`（西电 `xidian` 及复旦/交大/清华等官方学校包统一维护在开源仓 `elecon-adapters`，通过 npm `@elecon/sdk` + `@elecon/cli` 开发） |
| 标准契约与 SDK | [contract/](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/) | 40 项标准能力的输入/输出 JSON Schema 与 TypeScript 声明（`@elecon/sdk` 导出 `defineAdapter`、`defineVariants`、`CapabilityFn<K>` 与 `@elecon/sdk/testing`） |
| 打包、签名与脱敏工具 | `@elecon/cli` · `elecon scan` | 静态校验、Ed25519 签发与合成夹具隐私扫描 |

## 2. 从学校协议到可安装包

1. **梳理用户入口与副作用边界**：将每项校园业务归类为「只读查询」「账号登录/状态核验」或「前台主动写操作」，对照 [触发矩阵](user-journey.md#2-动作触发与禁止边界矩阵) 映射到已有原生卡片或功能页。`capabilities` 不会凭空生成自定义按钮，manifest 也不存在 `actions` 或 `onClick` 字段。
2. **对齐标准领域契约**：固定校内实体稳定 ID、金额最小单位（分）、IANA 学校时区、分页游标与缺失值语义。源站未提供的可选字段直接省略，解析异常须抛出 `elecon.errors.invalidResponse()`（源站维护或超时抛 `elecon.errors.unavailable()`），严禁伪造空数组、将未出分成绩填为 `0`、按同名合并不同教师或用当前页条数冒充总条数。
3. **显式最小化权限与资源声明（`defineAdapter` + 编译器静态核对）**：
   - `origins` / `tls`：在 `defineAdapter({ origins, tls })` 中显式声明全部 HTTP(S) / WSS 源，支持严格 DNS 标签边界的子域通配（仅禁止顶级/二级公共后缀如 `*.com`、`*.edu.cn`，不对多租户平台设黑名单；`websocketOrigins` 保持精确 `wss://`）。非教育网域名（非 `.edu` / `.edu.<cc>` / `.ac.<cc>`）在打包与安装审查弹窗中会被显著高亮提示；若源站使用自签/校园私有 CA 或偶发过期证书，通过 `tls: [{ origin, pinnedCaAssets | pinnedSha256, allowExpired? }]` 声明显式信任锚；需要校园网内网接入时在包内或跨包声明 `defineTunnel({ id, endpoints, connect })`，并在能力/账号上通过 `tunnel` 引用（跨包写 `{ packageId, tunnelId }` 并配合 `dependencies` 钉扎，亦可搭配 `directProbeOrigin` 或 `tunnelMode: "onDemand"` 先直连探测再按需激活隧道）。
   - `permissions`：显式声明 `{ browser?, scanner?, tlsNotary?, deviceInputs? }`，编译器在构建时做 AST 静态核对，任何未声明却调用 `ctx.browser` / `ctx.ui.scanQRCode` / `ctx.tlsNotary` / `ctx.ui.pickFile` / `ctx.files` 等宿主端口的代码会直接报 `script_package_permission_undeclared` 阻断打包，杜绝静默猜权限。
   - `defineAccount` 与 `defineSession`：按 [具名会话依赖图](account-sessions.md) 声明认证前置与能力 `session`（底层 `requiredSessions`）；跨包派生通过顶层 `dependencies` 绑定提供方公钥与兼容版本区间，无需手写 `accounts[].capabilities` / `login` / `status`。
   - 凭据并发锁与 `datasets`：宿主自动由能力声明的 `requiredSessions` 传递闭包推导凭据并发锁，仅在访问会话外额外凭据时才需补充 `credentials: ["ns/key"]`；`defineDataset` 须显式指定 `kind: "storage" | "cache"`，并通过 `datasets: [myDataset]` 绑定私有数据集以支持安全并行调度。
4. **编写无跨轮残留的模块实现**：每次能力调用都在全新 QuickJS 实例中运行，内存变量不跨调用保留。标准查询输出由宿主自动缓存；脚本私有派生缓存使用 `elecon.cache.open(id)`，跨升级保留的用户配置使用 `elecon.storage.open(id)`，认证票据使用 `elecon.credentials.open(namespace)`。外部写操作前需持久记录幂等键时，写入凭据库并调用 `await credentials.flush()`。
5. **离线回归、脱敏夹具与真机走查**：
   - 浏览器抓包先通过 `npx elecon har inspect <raw.har>` 与 `npx elecon har sanitize <raw.har> --out tests/fixtures/` 在本机剥离 Cookie/Token/个人隐私生成安全夹具（严禁将未脱敏抓包送入公开仓或云端 AI 上下文）；
   - 使用 `@elecon/sdk/testing` 的 `createAdapterHarness(adapter, { validatorFor })` 编写离线单测（自动强制 `origins` 白名单、QuickJS 严格 JSON 序列化与 `v1.0` Schema 校验），或用 `npx elecon run <dir> <capability> --fixture <routes.json>` / `--live --redact-for-ai` 在本地沙箱试跑；
   - 运行 `npx elecon verify <dir> --json` 与 `npx elecon doctor <dir>`，通过后打包签发 `.eleconpkg` 导入客户端走查首次加载、缺账号引导、取消、切后台恢复、切换来源与超时未知态。
   - **SDK 升级演进同步**：升级 `@elecon/sdk` 与 `@elecon/cli` 时保持两者版本一致，升级后执行 `npx elecon doctor --since <旧版本>` 读取来自 `contract/sdk-migrations.json` 的变更提示与静态用法检测，并通过 `npx elecon schema` / `npx elecon sdk-ref` 查询随当前版本打包的最新单一事实源契约。

## 3. 常用高级能力速查

| 业务需求 | Manifest 声明 | 核心实现要点 |
|---|---|---|
| 具名会话与跨包派生 | `account.session`（`1.0`）、`accounts[].sessions`、`dependencies` | `status` 仅做无交互核验；跨包 `requires` 写 `{packageId, accountId, sessionId}`；缺根会话时精确引导根账号登录 |
| 官方网页登录 / 验证码 / MFA | `"browser": true` + 认证/业务 `origins` | 使用 `elecon.browser.interact` 限定注入 origin，返回后独立向业务服务端核验身份，不凭页面跳转或存在 Cookie 直接判定成功 |
| 受控包内本地页面 | `pages[].template = "package"` + `asset` + 可选 `page.action`（`1.0`） | Android 与 iOS 均支持零外部网络的包内 HTML 页，支持同包静态子资源与 `window.eleconPage` 受控桥接（见 [WebView 与包内本地页面](browser.md#4-包内零出网本地页面template-package)） |
| 动态筛选表单 | `query.controls`（`1.0`） | 面向 `grades.list` / `classroom.available` 声明控件、级联 `dependsOn` 与可选 `deferred` 延迟加载字段，提交 `{ filters }`（空教室统一返回全天分节 `sections`，不设墙钟或节次范围筛选，详见 [卡片模板目录](cards.md#空教室-classroom-与多日预取-classroomprefetch)） |
| 学期/周与空教室只读预取 | `query.prefetch`（`1.0`） / `classroom.prefetch`（`1.0`） | `query.prefetch` 为课表/成绩/考试生成最多 24 项可续片计划；`classroom.prefetch` 为空教室生成 1–3 日完整查询计划 |
| 图书馆馆藏检索与个人资料 | `library.search`（`1.0`） / `profile.me`（`1.0`） | 借阅页同时声明 `library.search` 时自动呈现馆藏书目检索；`profile.me` 提供脱敏学号与院系身份摘要 |
| 聊天受保护原图加载 | `messages.image`（`1.0`） | 为未撤回的 `kind: "image"` 消息按需拉取 `image/jpeg` 或 `image/png`（`≤ 1 MiB`） |
| 教师检索、评价阅读与投稿 | `faculty.search` / `faculty.reviews` / `faculty.review.submit`（均 `1.0`） | 详情与评价严格绑定搜索结果的包与 `digest`；投稿使用 `elecon.signing` P-256 签名与 `credentials.flush()` 幂等屏障 |

## 4. 登录、网页交互与前台动作准则

- **标准库优先，禁止重复造轮子**：静态 HTML 解析、表单隐藏字段、表格矩阵与去标签文本提取直接使用 `elecon:html`（`loadHtml` / `find` / `form` / `table` / `htmlToText`，禁止手写 HTML 标签正则，详见 [WebView 与 HTML 解析](browser.md#1-后台静态-html-解析eleconhtml)），Cookie Jar 与多跳重定向直接使用 `elecon:net`，MD5 / SHA / HMAC / PBKDF2 / HKDF / AES（CBC/ECB/CTR/CFB/GCM）及 Base64/Hex 编解码直接使用 `elecon:crypto`（基于 `@noble/hashes` + `@noble/ciphers`），详见 [SDK 与宿主接口](sdk-and-host.md#内置-eleconcrypto-标准加密库)。
- **账号管理与业务提交严格解耦**：设置页或业务缺态触发的显式登录/退出会先持久清理同校业务缓存；前置或目标账号登录完成后仅更新认证态，绝不自动接续执行包内前台动作（如签到）、评价投稿、空调控制或消息发送。包内页面仅从关联 `page.action`（含其 `requiredSessions`）的已声明账号提供登录入口。
- **`browser.interact` 页面边界**：`inject` 与 `until` 在匹配精确 `origin` 的主文档内运行，不捕获 QuickJS 闭包，参数通过 `args` 显式传入；`until` 仅做只读完成条件探测，禁止在轮询函数内提交密码或业务写请求。用户在验证中途切到短信/验证器 App 时，宿主保留当前 WebView 与剩余超时预算；离开所属功能页或切换身份则立即销毁页面并取消调用。
- **签到单次提交与未知态保留**：按「用户手势触发 → 核验会话与活动 → 按需采集扫码/现场照片/定位/用户地点 → 发送一次请求 → 核验源站结果」执行。地点可选择设备当前定位、常用地点或本次手填地址/坐标，设备码可编辑/保存为协议数据；宿主不因模拟或手填位置、设备码额外拦截。二维码仅作为纯文本载荷解析，禁止直接请求二维码内任意外部 URL；请求发出后若遇超时或断网，必须保留 `unknown` 状态供用户核实，禁止盲目重放。特定学校的人工验证码续提（如学习通在同时具备明确挑战响应、独立未签到证据与人工完成回执时的单次续提）作为第三方/社区学校协议分支在对应扩展包中实现。人脸活体不由普通照片模拟。

## 5. 教师检索与评价接入

教师名录检索、评价阅读与评价投稿由三项独立能力组成，可按学校支持情况单独或组合声明：

```json
{
  "sdkVersion": 1,
  "capabilities": [
    { "id": "faculty.search", "credentials": [] },
    { "id": "faculty.reviews", "credentials": [] },
    {
      "id": "faculty.review.submit",
      "requiredSessions": [{ "accountId": "school", "sessionId": "ids" }],
      "credentials": ["school.reviews/identity", "school.reviews/session"]
    }
  ]
}
```

| 能力 | 输入契约 | 输出与安全要求 |
|---|---|---|
| `faculty.search` | [params.faculty.search.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.faculty.search.schema.json) | 返回稳定 `teacherId`，可选附带公开 `email`、`phone`、`officeLocation` 与 `photo`（PNG/JPEG/WebP data URI，单张原始字节 `≤ 512 KiB`）；宿主 UI 不直接请求远端图片 URL |
| `faculty.reviews` | `teacherId`、`teacherName`，可选分页 `cursor` | 回显 `teacherId`（可选 `teacherName`）、顶层来源 `sourceLabel`/`sourceUrl`、总体评分制 `ratingScale`（`thumbs` / `thumbsNeutral` / `stars5` 含整星 `1–5` 或半星 `0.5–5` / `percent100`）、可选扩展维度声明 `dimensions`（课程难度 `difficulty`、是否愿意再选 `wouldTakeAgain`、受控标签 `tags` 含可选 `minSelect`、已有课程候选 `subjects`）、评价列表（不含单条来源字段，统一归属顶层来源）与可选全量公开统计 `statistics`（含难度均值、愿意再选比例与 `topTags`）；不可加入 `home` 或预取 |
| `faculty.review.submit` | [params.faculty.review.submit.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.faculty.review.submit.schema.json) | 携带 `teacherId`、`teacherName`、`subject`、`content`、`rating` 及可选 `difficultyScore`、`wouldTakeAgain`、`tags`；回显 `teacherId` 与规范化绑定 `requestId`；明确区分 `pending` / `published` / `rejected` / `hidden` / `deleted` / `unknown`，未知结果锁定表单供用户同键重试 |

第三方与社区扩展包由各自作者按上述标准契约在外部独立仓库通过 `@elecon/sdk` + `@elecon/cli` 构建签发，客户端通过本地 `.eleconpkg` 导入审查使用。

## 6. 交付前检查清单与常用验证命令

- **契约与声明一致性**：manifest 能力列表、参数/输出 Schema、单位、时区与分页边界均有正反合成用例覆盖。
- **身份与凭据安全**：网络域名与凭据地址声明完整；同主体续期、换号撤销、子会话退出阻断均已验证；夹具 100% 合成或脱敏，通过扫描器检查。
- **前台交互与防重放**：进入页面或恢复缓存零写请求；双击、取消、退后台、超时未知态均不会触发重复副作用；外部提交前 `credentials.flush()` 失败即刻中止。

```bash
# 安装最新 SDK 与 CLI（两包保持版本一致）
npm install -D @elecon/sdk@latest @elecon/cli@latest

# 检查契约同步、过时用法与 QuickJS 兼容性
npx elecon doctor school-scripts

# 一键运行编译校验、QuickJS 兼容、PII/私钥扫描、离线单测与确定性构建
npx elecon verify school-scripts/my-school --json
```
