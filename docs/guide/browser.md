# WebView、HTML 解析与包内本地页面

[返回目录](index.md) · 相关：[登录与凭据](accounts.md)、[交互与前台输入](interactions.md)、[SDK 与宿主接口](sdk-and-host.md)

## HTML 与网页能力选型

客户端面向脚本提供三类互不混用的 HTML / 网页能力：

| 场景 | 接口与声明 | 运行边界 |
|---|---|---|
| 后台静态 HTML 解析 | 全局 `fetch` + 内置模块 `elecon:html` | 纯后台 QuickJS 内存解析，不创建 WebView，开销最低 |
| 可见官方网页 / 临时包内视图 | `"browser": true` + `elecon.browser.interact`（远端 `{ url, origins }` 或包内 `{ asset, args }`；底层 `open` / `evaluate`） | 前台展示学校官方页面（处理登录、滑块、MFA 或辅助网页）或零出网同包签名 HTML 视图（如指令消息自定义详情） |
| 包内零出网本地页面 | `pages[].template = "package"` + `asset`（搭配可选 `page.action`） | Android 与 iOS 双端支持，挂载同包签名 HTML 与静态资源，100% 禁止外部网络请求，仅通过 `window.eleconPage` 受控桥接 |

> **附：手动输入网址工具（仅 `kDebugMode` 调试构建）**：开发者设置中的「浏览网页」仅在 `kDebugMode` 调试构建开放排障，正式版不作为用户可用功能暴露；任何需要 WebView 的校园功能均由学校脚本通过 `elecon.browser` 负责其域名边界、Cookie 注入与交互监控。

## 1. 后台静态 HTML 解析（`elecon:html`）

仅需抓取通知列表、登录表单隐藏字段或表格文本时，**禁止用正则手写 HTML 标签扫描器**，应直接使用全局 `fetch` 搭配宿主内置的 `elecon:html` 高层查询接口 `loadHtml(html, { baseUrl })` 与 `htmlToText(html)`，避免无谓拉起 WebView 或踩中注释/实体编码/多行属性坑：

| 常用能力 | 接口 | 说明 |
|---|---|---|
| 解析与探测 | `loadHtml(html, { baseUrl?, maxLength? })`、`doc.has(sel)`、`doc.one(sel)`、`doc.all(sel)` | 仅匹配后代元素（不误匹配自身），兼容 `:scope >` 与大小写不敏感属性选择器 |
| JSSoup 风格筛选 | `node.find({ tag, id, className, attrs, text, direct, where })`、`node.findAll(filter, limit?)` | 支持属性字符串/正则/布尔存在性与文本正则组合过滤 |
| 节点与链接导航 | `node.tag`、`node.id`、`node.classes`、`node.attr(k)`、`node.href()`、`node.src()`、`node.children(f?)`、`node.next(f?)`、`node.prev(f?)`、`node.closest(f)` | 自动跳过非元素节点，无需手写 `isTag()`；`href()`/`src()` 自动按 `baseUrl` 归一化 |
| 干净纯文本提取 | `node.text({ skip?, maxLength? })`、`node.readableText({ skip?, maxLength? })`、`htmlToText(html, opts?)` | 自动跳过 `<script>`/`<style>`/`<noscript>`/`<iframe>`/`<template>` 并解码 HTML 实体；`readableText` 保留 `<br>` 与块级换行 |
| 表单与表格提取 | `node.form(sel?)`、`node.forms(sel?)`、`node.table(opts?)` | 表单一步拿到 `{ action, method, fields, hidden, inputs, field(nameOrId) }`；表格自动展开 `colspan`/`rowspan`、拒绝嵌套布局表并提供 `records()` 对象数组 |

```ts
import { htmlToText, loadHtml } from "elecon:html";
import { defineAdapter, errors } from "@elecon/sdk";

const CAMPUS = "https://campus.example.edu";

export default defineAdapter({
  id: "school-campus-demo",
  version: "1.0.0",
  schoolId: "campus_demo",
  name: "示例大学",
  origins: [CAMPUS],
  capabilities: {
    "notice.list": async () => {
      const response = await fetch(`${CAMPUS}/notices`);
      if (response.status >= 500) throw errors.unavailable();
      if (!response.ok) throw errors.business("notice_http_failed", "通知列表请求失败");
      const doc = loadHtml(await response.text(), { baseUrl: response.url || CAMPUS });
      const heading = doc.find({ tag: "div", className: "tit", text: /通知公告/ });
      const list = heading?.next("ul");
      if (!list) throw errors.invalidResponse();
      const items = list.all("li a[data-notice-id]").map((a) => ({
        id: a.attr("data-notice-id") ?? "",
        title: a.attr("title")?.trim() || a.readableText({ skip: ".time" }),
        url: a.href() ?? undefined, // 对象属性值为 undefined 时由宿主按 JSON.stringify 语义自动省略
        source: "示例教务处",
        category: "academic" as const,
      }));
      if (items.some((item) => !item.id || !item.title)) {
        throw errors.invalidResponse();
      }
      return { items };
    },
  },
});

// 登录隐藏字段与数据表一步提取示例：
// const form = loadHtml(loginHtml, { baseUrl }).form("form#pwdFromId");
// const salt = form?.hidden.pwdEncryptSalt;
// const rows = loadHtml(gradeHtml).one("table.grades")?.table()?.records() ?? [];
// const summary = htmlToText(snippet, { readable: true, maxLength: 500 });
```

`loadHtml` 返回纯内存解析树只读包装而非浏览器 DOM（原有 `parseDocument`、`selectAll`、`domutils` 等低层导出继续保留兼容）；学校页面改版时只需更新选择器与离线夹具。正则仅应用于纯文本内部提取（如日期、金额、学号）。

## 2. 前台官方网页有界交互（`elecon.browser.interact` vs 分步 DOM 端口）

> **选型结论**：**新脚本一律优先使用全局 `fetch` + `elecon.browser.interact`**，仅在多步动态条件分支确需细粒度驱动时才退回底层 `browser.open` / `evaluate` 端口。

| WebView 端口 | 推荐度 | 适用场景与生命周期差异 |
|---|---|---|
| `elecon.browser.interact(options)` | **首选（推荐）** | 一次性声明允许的主帧 `origins`、初始化 `inject`、只读完成判定 `until` 与收割 `cookieUrls`；宿主自动托管轮询、超时、切到短信/验证器 App 期间的页面保活与完成后收尾 |
| `elecon.browser.open` + `evaluate` / `cookies` | 底层兼容 | 适合跨多次导航、需根据实时 DOM 分支决定下一步脚本动作的复杂存量登录流；需由脚本自行处理导航竞态（`browser_navigation_changed`）与 `setBusy` 遮罩 |

当学校登录、验证码或人工挑战需要用户操作真实网页时，在 `defineAdapter({ origins, permissions: { browser: true } })` 显式声明权限与允许跳转的全部源（编译器静态核对，遗漏声明会直接报 `script_package_permission_undeclared`），并在前台能力中调用 `elecon.browser.interact`（，类型示例见 [browser-interaction.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/examples/browser-interaction.ts)）：

```ts
const result = await elecon.browser.interact({
  url: "https://campus.example.edu/challenge", // 省略则续接当前调用已打开的网页
  title: "完成学校验证",
  origins: ["https://campus.example.edu"],
  args: ["elecon"],
  inject: "(clientName) => { document.documentElement.dataset.clientName = String(clientName); }",
  until: `() => {
    const el = document.querySelector("[data-verification-receipt]");
    return el ? { done: true, value: el.dataset.verificationReceipt } : null;
  }`,
  extractStorage: ["browser_fingerprint"], // 声明式只读提取 localStorage，免写内联 JS
  cookieUrls: ["https://campus.example.edu/api/session"],
  timeoutMs: 180000,
  pollIntervalMs: 750,
});

if (result.status === "closed") throw errors.cancelled();
if (result.status === "timedOut") throw errors.authTimeout();
// result.value、result.cookies、result.userAgent 与 result.storage 均为待核验材料，须经源站业务 API 确认后方可保存会话
```

关键约束与前后台连续性：
- **注入与轮询隔离**：`inject` 与 `until` 在匹配精确 `origins`（最多 16 项，不含路径/查询串）的主文档内运行，不捕获 QuickJS 闭包，也不持有 `elecon` 权限，外部参数须通过 JSON `args`（`≤ 64 KiB`）传入（TypeScript 工程由于不引入完整 DOM 库，推荐以源码字符串传入，或使用 `extractStorage` 声明式采集 `localStorage`）。`inject` 在每次主文档加载后至多运行一次；`until` 为只读完成探测（间隔 `250..5000 ms`），严禁在 `until` 中提交密码或业务写操作。省略 `until` 则等待用户手动关闭页面。
- **预算与连续性**：单次交互默认超时 `180s`（上限 `600s`），单次能力调用最多打开 `4` 次交互、累计等待不超过 `600s`；交互等待期间暂停短查询墙钟计时，但禁止并行发起其他宿主 UI 操作（并发调用报 `input_busy`）。用户在验证中途切到短信/验证器 App 或进入子路由时，宿主保留原网页与剩余期限；离开所属功能页、身份变更或包撤销则立即销毁页面并取消调用。
- **不关窗异步核验与指纹同步（`onCheck` + `doneLabel` + `extractStorage` / `extract`）**：需要边保持 WebView 挂载边在 QuickJS 中调用 `fetch` 校验后端状态（如校园 VPN/SSO 多步 MFA、图形/短信二次挑战、HttpOnly Cookie 变化）时，可传入 `onCheck: async ({ trigger, url, value, cookies, userAgent, storage, extracted }) => boolean | { done: true, value? } | { done: false, hint? }`、可选右上角操作按钮文案 `doneLabel`、声明式只读 `localStorage` 键列表 `extractStorage: string[]`（1–32 个键，自动采集到 `snapshot.storage` / `result.storage` 无需手写内联页面脚本）以及可选只读页面提取函数 `extract`。宿主在 `onCheck` 快照与最终返回结果（含一次性 `interact`）中自动暴露实时 WebView `userAgent`、`storage` 与 `extracted`；推荐将采集到的 `userAgent`、页面设备指纹与稳定 `deviceId` 存入同包 `kind: "storage"` 数据集（按 Profile + 学校隔离），在后续 `fetch` / 隧道认证中保持指纹一致以减少重复 MFA，同时保持 WebView 每次关闭彻底清库。宿主监听 `cookieUrls` 的 HttpOnly Cookie 摘要变化（300 ms 防抖）、主帧导航与用户点击 `doneLabel`（`trigger: "cookie" | "navigation" | "until" | "manual"`），唤醒 `onCheck` 而**不关闭 WebView**；`until` 触发按 `(documentGeneration, value)` 边沿去重（`until` 回到 `null` 后重新布防，避免连续轮询风暴），单步 `extract` 瞬态求值错误不会丢弃已采集的 `cookies` 或 `userAgent`；返回 `{ done: false, hint }` 会在页面顶部展示简短提示条供用户继续操作，返回 `true` / `{ done: true, value? }` 才正常收尾返回 `{ status: "completed", value, cookies, userAgent?, storage?, extracted? }`（最多 60 轮校验）。
- **底层分步 DOM 端口**：亦可使用 `elecon.browser.open(url)`、`evaluate(fn, ...args)`、`cookies(url)`、`setCookies(url, cookies)` 与收尾遮罩 `setBusy(boolean)`。填充密码表单时请通过 `evaluate((u, p) => ..., username, password)` 传参，切勿将密码拼接进脚本源码字符串。注意：普通 WebView 不走声明的纯 JS 隧道，绑定 `tunnelId` 的页面调用会被明确拒绝而非静默直连。

- **包内零出网签名视图模式（`elecon.browser.interact({ asset, title?, args?, timeoutMs? })`）**：用于需要脚本自定义展示/决策、但不应直接连接外网的临时前台页面（例如指令消息详情页）。`asset` 必须指向同包 `files[]` 中已签名的 `.html` 资产，复用与 `template: "package"` 相同的零外部网络隔离容器（Android/iOS 对等实现），不触发外部请求计数。页面通过只读 `window.eleconPage.args` 读取调用方传入的 JSON 数组参数（`≤ 64 KiB`），并通过 `window.eleconPage.complete(value)` 结束本次交互将结果返回给脚本；该临时视图**仅开放 `args` 与 `complete`**，不暴露 `storage`、`query`、`invoke` 或设备输入桥。该模式不支持 `url`、`origins`、`inject`、`until`、`cookieUrls` 或 `pollIntervalMs`。

## 3. 从指令消息打开自定义详情与官方网页（`messages.open`）

聊天流中的活动、通知、作业或系统指令卡片可通过 `messages.history`（`1.0`）返回 `kind: "command"`、可选的脚本自定义徽标 `commandLabel`（`1..32` 字符，核心不预设具体学校类别枚举）、纯文本摘要与不透明业务引用标识 `webRef`（只存业务标识，不存一次性票据或 Cookie）。用户点击指令消息卡片时，宿主固定调用同包 `messages.open`（`1.0`），传入 `{ accountId, conversationKind, conversationId, messageId, webRef }`，由脚本自行决定展示自定义页面还是导航至官方网页：
1. **推荐先开包内自定义视图**：脚本校验 `webRef` 与 `messageId` 归属后，优先调用 `elecon.browser.interact({ asset: "assets/command_view.html", title, args: [payload] })` 在零出网本地 WebView 中展示消息结构化详情，避免官方网页额外依赖 App 环境或触发非必要外部访问；
2. **按需辅助打开官方网页**：仅当存在经过严格域名白名单校验的官方 URL 且用户在本地详情页明确点击操作按钮（如 `complete({ action: "open_web" })`）时，脚本再筛选匹配该 URL 的当前授权账号 Cookie 调用 `elecon.browser.setCookies(url, cookies)`，随后 `elecon.browser.interact({ url, origins })` 展示官方网页并返回 `{ status }`（绝不把他人消息正文中的任意外部链接作为凭据注入目标）；
3. **撤回失效**：若源站后续撤回该消息，在 `messages.history` 的 `recalledIds` 中回传该 `messageId`，客户端会自动展示撤回标记并禁用其打开入口。

## 4. 包内零出网本地页面（`template: "package"`）

脚本包可在 `pages[]` 中声明 `{ id, title, template: "package", asset: "assets/checkin.html" }`，将该 HTML 及关联静态文件一并签入 `elecon-script/1` 包（**Android 与 iOS 双端原生支持**，参）：

- **零外部网络与同包静态子资源**：宿主为每次打开分配独立受控源（Android `https://p-<uuid>.invalid/<asset>`、iOS `elecon-page://p-<uuid>/<asset>`），注入严格 CSP 并在原生层拦截阻断一切外部网络请求、跨源导航、iframe、任意本地文件读取及网页直接相机/定位权限。主 HTML 上限 `256 KiB`；页面可通过相对路径只读加载已签入本包 `files[]` 的静态子资源（`.css`、`.js`、`.mjs`、`.json`、`.txt`、`.svg`、`.png`、`.jpg`、`.jpeg`、`.webp`、`.woff2`、`.bin`，单文件上限 `64 MiB` 分块流式响应；其中 `.js`/`.mjs` 子资源须位于 `asset` 所在目录树内且不得为包 `entry`），页面存活期间自动持有包展开目录读租约。
- **状态连续性**：用户临时切到后台或打开相机/扫码子界面时，当前文档的输入草稿、滚动位置与页面内 JS 状态保持不变；点击返回退出页面时立即销毁 WebView 并释放目录租约。
- **签到业务资料**：包内页面通过 `storage.entry/write/remove` 保存常用地点（最多 16 项，含标签、地址、坐标及来源说明）与签到设备码等用户配置；设置页与页面编辑同一 `checkin-preferences` 记录。页面支持本次手填/选择地点或使用设备定位，脚本按学校字段组装提交；定位/设备字段不设“必须真实 GPS/硬件指纹”限制，人脸活体仍由官方 App/原生 SDK 处理。

主文档内自动注入只读 `window.eleconPage` 桥接对象（类型声明见 [package-page.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/package-page.d.ts)，骨架示例见 [school-scripts/_template/attendance/](https://github.com/ncc-devlab/elecon-oss/tree/main/templates/attendance/)）：

| `window.eleconPage` 方法 | 用途与安全边界 |
|---|---|
| `storage.entry(dataset, key)` | 读取本包 `kind: "storage"` 数据集中的记录，返回 `{ value, revision }` |
| `storage.write(dataset, key, revision, value)` / `remove(dataset, key, revision)` | 携带上次读取的 `revision` 执行 CAS 保存或删除；遇 `storage_conflict` 时保留页面草稿提示用户刷新 |
| `query(capability, params?)` | 调用本包已声明且 `shareable: true` 的无交互只读能力（含通用同包只读查询 `page.query`），由后台 QuickJS 在批准网络范围内取数 |
| `scanQRCode()` / `capturePhoto()` | 须由用户手势同步触发；分别要求包已声明 `"scanner": true` 或 `"deviceInputs": ["camera"]`，用户取消返回 `null` |
| `invoke(action, input?)` | 须由用户手势同步触发，调用同包 `page.action`（传递动作标识 `action` 与最多 `8192` 个字符的 `input`，返回 `{ status, reason?, referenceId?, data? }`；单次手势准入一次操作，带 350ms 交互冷却；未知结果严禁自动重发）。若包声明了 `"deviceInputs": ["file"]`，前台 `page.action` 还可使用路径不透明的单次文件桥 `ctx.ui.pickFile()`、`ctx.files.readSlice()`、`ctx.files.uploadMultipart()` 与 `ctx.files.downloadFile()`（严格受 `manifest.network.origins` 与单次 256 MiB 上限约束，绝不向脚本暴露本地路径） |
| `args` / `complete(value)` | 仅用于 `elecon.browser.interact({ asset, args })` 临时包内视图：`args` 为冻结的 JSON 数组只读参数，`complete(value)` 关闭视图并将结果返回调用方脚本（临时视图不开放上述 `storage`/`query`/设备/`invoke` 方法） |
| `hostRead(domain, params?)` *(实验性 · 设计规范)* | 仅当包在 `manifest.hostReads` 中声明了对应标准域（首期仅支持 `"schedule.week"`）且**完全离线**（零 `network.origins` / `websocketOrigins` / `tunnels` / `browser` / `tlsNotary`）时开放；按当前所选学校的 设计规范 权威生效源只读返回标准化缓存快照（`schedule.week` 含合并后的自建课程与同学期 `availableWeeks`），永不发起网络请求或写入数据 |
| `environment` & `elecon:lifecycle` | 只读冻结对象 `window.eleconPage.environment` 提供当前宿主主题明暗、高对比度、减弱动效、语言/RTL 与克制表面色值令牌；当应用退后台、锁屏或路由被遮挡/恢复时，宿主派发 `CustomEvent("elecon:lifecycle", { detail: { active } })` 便于页面及时暂停/恢复动画与 Web Audio 资源 |
