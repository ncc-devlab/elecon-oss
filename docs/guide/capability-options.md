# 能力选项与设置项

[返回目录](index.md) · 相关：[SDK 类型声明](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/types.d.ts)、[SDK 运行时声明](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/runtime.d.ts)、[能力策略表](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-capabilities.json)、[账号与具名会话](account-sessions.md)、[数据与缓存](data.md)、[交互与前台输入](interactions.md)

`defineAdapter({ capabilities })` 中每项能力有两种写法。直接传入异步函数时只声明能力 id，输出 Schema、默认缓存 TTL、预加载与凭据并发锁全部由宿主按 [script-capabilities.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-capabilities.json) 推导：

```ts
export default defineAdapter({
  // ...
  capabilities: {
    "notice.list": async (ctx) => ({ items: [] }),
  },
});
```

需要声明会话、数据集、隧道或覆盖推导结果时，传入 `{ ..., run }` 选项对象：

```ts
export default defineAdapter({
  // ...
  capabilities: {
    "grades.list": {
      session: schoolSession,
      datasets: [gradesPrefsDataset],
      cache: { ttlSeconds: 600, preload: false },
      controls: async (ctx, params) => ({ title: "筛选", controls: [] }),
      run: async (ctx, params) => ({ items: [] }),
    },
  },
});
```

## 1. 选项一览

| 选项 | 写入 manifest 的内容 | 说明 |
|---|---|---|
| `session` | `capabilities[].requiredSessions` | 宿主在执行前准备好这些具名会话（含前置隧道与跨包根会话换票）。可传 `defineSession(...)` 结果或 `{ accountId, sessionId }`。 |
| `account` | `capabilities[].accountId` | 为非 DAG 的门户/服务能力绑定账号（如 `messages.session`）。 |
| `credentials` | `capabilities[].credentials` | 会话之外额外访问的 `namespace/key` 凭据地址（可传 `defineCredential(...)` 句柄或字符串）。**必须完整**：宿主以此作为该次调用的凭据允许清单与调度锁键，漏声明会在运行期得到 `credential_scope_mismatch`。 |
| `exclusive` | 省略 `capabilities[].credentials` | 移除该能力的凭据允许清单，授予当前学校 `script2:` 凭据的无限制访问（含 `credentials.list()`），并同时获取 **Profile 级全局互斥引擎锁（`keys: null`）**，执行期间阻塞同 Profile 其他脚本并发。若在非宿主排他能力上同时传 `session` 或显式 `credentials`，此选项不会生效；仓内仅 `xidian/src/login.js` 的登录入口使用。 |
| `datasets` | `capabilities[].dataAccess` | 该能力实际访问的私有数据集；不相交的数据集调用可并发。 |
| `origins` | `network.origins`（并入） | 与该能力相关的出网源，与顶层 `defineAdapter({ origins })` 合并去重。 |
| `tunnel` | `capabilities[].tunnelId` / `tunnelPackageId` | 需要使用的纯 JS 应用隧道（可传同包 `defineTunnel(...)` 结果、同包字符串 id，或跨包 `{ packageId, tunnelId }` 引用）。 |
| `tunnelMode` | `capabilities[].tunnelMode` | 隧道激活模式：默认 `"required"`（调用前即准备隧道会话）；`"onDemand"` 表示先直连校园网/外部系统 VPN，仅当脚本显式发起 `fetch(url, { tunnel: "tunnel" })` 时才惰性激活隧道（隧道未登录时静默回落为卡片「需要登录」，避免进首页即被 MFA 打断）。 |
| `directProbeOrigin` | `capabilities[].directProbeOrigin` | 先做无凭据 HTTPS `HEAD` 探测的已批准源；可达则直连，否则回退 `tunnel`。 |
| `cache` | `home[]` | 覆盖宿主默认 `ttlSeconds` / `preload` / 默认查询 `params`。**仅对策略允许缓存的能力生效**，否则构建会打印告警并忽略。 |
| `controls` | 合成 `query.controls` | 动态筛选表单钩子。契约的 `target` 目前只允许 `grades.list` 与 `classroom.available`。 |
| `prefetch` | 合成 `classroom.prefetch` 或 `query.prefetch` | 只读预取规划钩子。挂在 `classroom.available` 上合成前者，挂在其他能力上合成按 `params.target` 分发的后者。 |

## 2. `defineSetting`：包持久设置项

`settings.fields` 让宿主在「设置」中渲染脚本自有的持久配置项，值存放在 `defineDataset({ kind: "storage" })` 声明的数据集里。

```js
import { defineDataset, defineSetting } from "@elecon/sdk";

export const prefsDataset = defineDataset({
  id: "checkin-preferences",
  kind: "storage",
  maxEntries: 8,
  maxBytes: 16384,
});

export const deviceCodeSetting = defineSetting({
  id: "checkinDeviceCode",
  dataset: prefsDataset,
  key: "checkinDeviceCode", // 省略时默认等于 id
  kind: "text",             // 契约与宿主编辑器目前只支持纯文本
  label: { zh: "签到设备码", en: "Attendance device code" },
  description: {
    zh: "签到提交使用的可编辑设备码（协议设备字符串），与包内页面共享同一记录；可手填或修改。",
    en: "Editable attendance device code (protocol device string) used for check-in, shared with the in-package page.",
  },
  maxBytes: 256,            // 1-1024，宿主默认 1024
});
```

约束：
- `kind` 只能是 `"text"`。`defineSetting` 不接受 `boolean` / `select`、`defaultValue` 或 `options`——契约的 `settings.fields[]` 与宿主都只支持纯文本。
- `dataset` 必须指向本包已声明且 `kind: "storage"` 的数据集；`storage` 数据集的 `ttlSeconds` 固定为 `null`。
- 字段 `id` 唯一，`dataset` + `key` 组合也必须唯一。
- 读取时用 `errors.configRequired({ setting })` 引导用户前往设置；后台预加载遇到未配置会静默跳过。

## 3. 何时用哪种写法

- **绝大多数能力不需要任何选项**：输出 Schema、缓存与凭据锁都由宿主推导。
- **需要登录的能力**用 `session`（具名会话 DAG），而不是手写 `params.operation` 分发；`account.session` 能力本身会在包声明了会话/隧道/认证时由构建自动补齐，无需作者导出。
- **需要覆盖默认缓存**才写 `cache`，并且先确认该能力在 [script-capabilities.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-capabilities.json) 中 `cacheable`。
- **动态筛选与预取**用 `controls` / `prefetch` 钩子，由构建合成 `query.controls` / `query.prefetch` / `classroom.prefetch`，不要手写这些能力的导出。

## 4. 相关错误码

宿主可跨越桥接抛出的完整失败码集合见 [contract/host-error-codes.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/host-error-codes.json)。与本页最相关的几项：

| `code` | 触发原因 |
|---|---|
| `credential_scope_mismatch` | 访问了未在 `session.credentials` / `credentials` 中声明的凭据地址，或在声明了会话/凭据的能力中调用 `credentials.list()`。被拒地址会记入 Debug 诊断（`event=credential.denied`）。 |
| `network_denied` | 目标 URL 超出 `network.origins`（含 `defineAdapter({ origins })` 与能力 `origins` 合并结果）。 |
| `script_package_permission_undeclared` | 构建期静态检测到调用了未在 `permissions` 声明的 `browser` / `scanner` / `tlsNotary` / `deviceInputs` 宿主端口。 |
| `capability_not_declared` | 调用了未在入口模块导出的能力。 |
| `session_dependency_cycle` / `session_handler_missing` | 会话 DAG 成环，或 `verify` / `acquire` 处理器缺失。 |
