# 快速开始：第一张卡片

[返回目录](index.md) · 下一篇：[卡片模板目录](cards.md)

完整学校接入还需对照 [学校包开发指南](adapters-development.md) 与 [用户动线与触发逻辑](user-journey.md)。本页命令均在 **Elecon 仓库根目录**执行。

## 1. 准备环境

在仓库根目录使用 Node.js 20 或以上版本安装 workspace 依赖：

```bash
npm ci
```

学校脚本运行在客户端后台独立的 QuickJS 实例中，不提供完整浏览器 DOM 或 Node.js 内置模块。宿主默认注入全局 `elecon`（与能力入参 `ctx` 指向同一调用上下文）、标准 `fetch` / `Request` / `Response` / `Headers` / `AbortController` / `AbortSignal` / `URL` / `URLSearchParams` / `TextEncoder` / `TextDecoder` / `atob` / `btoa`，以及内置虚拟标准库 `elecon:html`、`elecon:net`、`elecon:crypto`；支持范围与限制见 [SDK 与宿主接口](sdk-and-host.md)。

## 2. 使用 `@elecon/sdk` 一键初始化与构建（推荐）

使用内置脚手架在几秒内生成一个完整的类型化学校包工程（零手写 `manifest.json`）：

```bash
npx elecon init \
  --dir /tmp/my-school \
  --id school-demo \
  --school-id demo \
  --school-name "示例大学" \
  --yes
```

生成的工程包含显式单入口 `elecon.package.ts`、按能力拆分的 `src/*.ts`、扁平多语言字典 `locales/zh.json` 与可直接运行的离线契约测试 `tests/adapter.test.mjs`（基于 `@elecon/sdk/testing` 的 `createAdapterHarness` 与 `@elecon/cli` 的 `loadAdapter` / `validatorFor`；也支持 `--preset blank` 生成离线空骨架）：

```ts
// elecon.package.ts
import { defineAdapter } from "@elecon/sdk";

export default defineAdapter({
  id: "school-demo-undergraduate",
  version: "0.1.0",
  schoolId: "demo_undergraduate",
  name: "示例大学（本科生）",
  origins: ["https://www.demo.edu.cn"],
  capabilities: {
    "notice.list": async (ctx, params) => (await import("./src/notices.js")).listNotices(ctx, params),
  },
});
```

```ts
// src/notices.ts
import { type CapabilityFn, errors } from "@elecon/sdk";

const PORTAL_ORIGIN = "https://www.demo.edu.cn";

export const listNotices: CapabilityFn<"notice.list"> = async (_ctx, _params) => {
  const res = await fetch(`${PORTAL_ORIGIN}/api/notices`, { timeoutMs: 8000 });
  if (res.status >= 500) throw errors.unavailable({ retryAfter: 60 });
  if (!res.ok) throw errors.business("portal_closed", "当前无法读取通知列表");
  const data = await res.json();
  return { items: data.items };
};
```

外部适配器仓（经 npm 安装 `@elecon/sdk` 与 `@elecon/cli`）可直接通过单命令完成全链路校验与单一事实源契约查询：

```bash
npx elecon schema --list                         # 查全部 40 项 v1.0 能力策略与关联卡片
npx elecon schema notice.list --example          # 实时生成指定能力的 Schema 与合法示例
npx elecon sdk-ref                               # 查最新 SDK 构造器、内置标准库与宿主错误码
npx elecon verify ./my-school --json             # 一键跑完 SDK 同步、编译、AST 权限、QuickJS 兼容、PII/私钥扫描、离线单测与确定性校验
npx elecon doctor ./my-school --since 1.0.0-alpha.3  # 例如从 1.0.0-alpha.3 升级到 1.0.0-beta.1 后核对版本/契约指纹同步与用法迁移提示
```

多变体包（如本科生/研究生共享源码）在 `elecon.package.ts` 导出 `defineVariants(["./src/undergraduate.js", "./src/postgraduate.js"])`，各变体文件各自默认导出 `defineAdapter(...)`（无需任何宏或构建时 `define` 替换）。

在仓库根目录直接编译并签发 `.eleconpkg`（自动完成按需动态 `import()` 分块、聚合 `locales/*.json`、静态核对显式 `permissions` 并检测非教育网域名）：

```bash
npx elecon build --project /tmp/my-school
```

---

## 3. 底层精简 Manifest 与离线最小示例

若直接测试底层原始包输入（无需 TypeScript 构建步骤），完整离线文件见 [examples/hello/manifest.json](https://github.com/ncc-devlab/elecon-oss/blob/main/docs/guide/examples/hello/manifest.json) 与 [examples/hello/index.js](https://github.com/ncc-devlab/elecon-oss/blob/main/docs/guide/examples/hello/index.js)。当前全仓采用唯一版本基线：`sdkVersion = 1`、能力固定 `schemaVersion = "1.0"`、签名包容器 `elecon-script/1`：

```json
{
  "sdkVersion": 1,
  "id": "wiki.hello",
  "version": "1.0.0",
  "schoolId": "wiki-example",
  "name": "Wiki 离线示例",
  "network": {
    "origins": []
  },
  "capabilities": [
    {
      "id": "generic.section",
      "credentials": []
    }
  ],
  "cards": [
    {
      "type": "generic",
      "defaultVariant": "regular"
    }
  ],
  "home": [
    {
      "capability": "generic.section",
      "params": {
        "section": "welcome"
      },
      "preload": true
    }
  ]
}
```

- `capabilities`：仅需声明能力 `id`（输出 Schema 固定为 `elecon.<id>@1.0`，宿主默认缓存 TTL 与预加载策略由 [script-capabilities.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-capabilities.json) 自动提供，凭据并发锁由 `requiredSessions` 传递闭包自动推导）。
- `cards`：可选的原生卡片默认尺寸建议（省略时宿主按已声明能力自动点亮对应领域卡片）。
- `home`：仅当需要覆盖宿主默认缓存 `ttlSeconds`、`preload` 或附带默认查询 `params` 时才需声明。

入口模块导出 `capabilities` 对象，键名与能力 `id` 一致：

```js
export const capabilities = {
  async "generic.section"(ctx, params = {}) {
    const section = params.section ?? "welcome";
    if (section !== "welcome") throw elecon.errors.business("unsupported_section", "不支持的示例分区");
    return {
      sectionId: "welcome",
      title: "开发示例（合成数据）",
      fields: [
        { label: "状态", role: "status", value: "脚本已运行" },
        { label: "示例数量", role: "quantity", value: 1 }
      ]
    };
  }
};
```

返回值必须是可序列化的 JSON 数据（对象自有属性值为 `undefined` 时按 `JSON.stringify` 语义自动省略；数组元素 `undefined`、函数、`BigInt`、循环引用或 `NaN`/`Infinity` 仍直接拒绝），经宿主按 [generic.section.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/generic.section.schema.json) 校验后交由原生组件纯文本渲染，不会作为 HTML 解析。

## 4. 打包、导入与查看

在仓库根目录执行开发打包命令：

```bash
npx elecon build \
  --manifest docs/wiki/examples/hello/manifest.json \
  --source docs/wiki/examples/hello/index.js \
  --out /tmp/wiki-hello.eleconpkg
```

`scripts:package` 会静态校验 manifest、文件路径与体积上限，并使用指定的私钥（优先读取 `ELECON_SCRIPT_KEY`，否则回退到本地临时 `.elecon/keys/publisher.pem`）签发可直接导入客户端的 `elecon-script/1` 二进制包，全程不执行脚本源码。生产或正式发布请使用仓库外独立私钥并通过 `npx elecon sign build|sign --key <pem>` 显式指定密钥路径。

启动客户端（平台优先级：Android → iOS → Linux / Windows / macOS 桌面端，构建命令见 [仓库首页](quick-start.md)）：

```bash
cd client
fvm flutter pub get
bash tool/with_build_time.sh fvm flutter run
```

在应用中打开「设置 → 学校脚本」，导入 `/tmp/wiki-hello.eleconpkg`，核对学校、权限与内容摘要 `digest` 后批准安装，并将当前学校切换为 `wiki-example`，即可在首页看到「开发示例」卡片，或在调试工作台手动调用 `generic.section`（参数 `{"section":"welcome"}`）。

## 5. 接入真实学校协议

按学校需求选用 [卡片模板](cards.md) 并补充相应配置：
- 需要发起 HTTP 请求时，在 `network.origins` 中精确列出 `https://host[:port]`，再使用全局 `fetch`。
- 需要登录认证时，配置 [账号与凭据](accounts.md) 及 [具名会话依赖图](account-sessions.md)。
- 需要筛选表单、设备输入或主动提交按钮时，参考 [交互与前台输入](interactions.md) 与 [WebView 与包内本地页面](browser.md)。

仓库内置的最小合成脚手架可直接复制参考：

| 模板 | 用途 |
|---|---|
| [标准 JavaScript](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/standard-js/README.md) | 全局 `Request` / `Headers` / `fetch`、`elecon.errors`（`5 + 1` 错误模型）与模块辅助函数 |
| [HTTP 会话](https://github.com/ncc-devlab/elecon-oss/tree/main/templates/http/) | 从显式共享的 Cookie 快照筛选请求头并发起业务查询 |
| [浏览器登录](https://github.com/ncc-devlab/elecon-oss/tree/main/templates/browser/) | 可见官方网页登录、多目标 Cookie 采集与 DOM 抽取 |
| [包内多语言](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/localized/README.md) | `manifest.localization` 字典与 `ctx.i18n` 回退 |
| [前台签到](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/attendance/README.md) | 扫码、现场拍照、定位与单次签到提交骨架 |
| [隧道账号](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/tunnel-account/src/index.js) | 纯 JS 应用隧道（`defineTunnel`）与前置会话、自定义固定 CA 声明 |
| [包内离线资产](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/offline-assets/README.md) | 随包签发二进制权重/词典并通过 `elecon.assets` 分段读取 |

生产学校包的目录组织见 [school-scripts/README.md](https://github.com/ncc-devlab/elecon-adapters)。

## 6. 多文件组织、构建与类型检查

学校源码可按 `src/index.mjs`、`src/auth.mjs`、`src/notices.mjs` 等标准 ES 模块拆分：

```js
// src/index.mjs
import { listNotices } from "./notices.mjs";
export const capabilities = { "notice.list": listNotices };
```

宿主批准安装后会将包内 `files[]` 按逻辑路径 **1:1 展开到不可变包目录**（详见 [源码包签名与依赖](package-signing.md#展开式落盘布局与路径规则)），因此支持两种构建方式：

1. **直接签入多文件 ESM**：纯 JavaScript 项目无需打包器即可将子模块通过 `--assets` 映射进包内，QuickJS 会按入口模块的真实逻辑路径直接解析 `./` 与 `../` 相对导入。
2. **使用 `esbuild` 合并构建（推荐用于 TypeScript 或含纯 JS 第三方库的项目）**：若使用 `elecon build`，会自动处理分块与内置标准库 external；若手动调用 `esbuild`，请保留宿主内置模块 `elecon:html`、`elecon:net`、`elecon:crypto` 为 external：

```bash
./node_modules/.bin/esbuild school-scripts/demo/src/index.ts \
  --bundle --format=esm --platform=neutral --target=es2022 \
  --external:elecon:html --external:elecon:net --external:elecon:crypto \
  --legal-comments=inline --charset=utf8 \
  --outfile=school-scripts/demo/dist/adapter.mjs

npx elecon build \
  --manifest school-scripts/demo/manifest.json \
  --source school-scripts/demo/dist/adapter.mjs \
  --out /tmp/demo-script.eleconpkg
```

注意：`elecon` 是宿主注入的全局对象，不要将其写成 `import ... from "elecon"`；依赖 Node 原生模块、动态文件读取或完整浏览器 DOM 的第三方 npm 包即使被 `esbuild` 打包，也无法在 QuickJS 中运行。

编写 TypeScript 时，请使用 `ES2022` 标准库配合 [types.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/types.d.ts)、[globals.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/globals.d.ts)（包内 HTML 页面另配 [package-page.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/package-page.d.ts)），不要引入完整 `dom` 或 `@types/node` 以免掩盖宿主未提供的 API。仓库自带 SDK 类型示例检查命令：

```bash
npx elecon doctor
```

更新已安装包时，保持 `id`、`schoolId` 与发布者私钥不变，递增三段非负整数 `version`（如 `1.0.0` → `1.0.1`）后重新打包导入；相同版本号修改任何源码、资产或 manifest 内容都会被宿主拒绝。正式发布密钥管理与跨包依赖声明见 [源码包签名与依赖](package-signing.md)。
