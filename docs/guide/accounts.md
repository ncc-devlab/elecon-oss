# 登录、账号状态与凭据保存

[返回目录](index.md) · 相关：[账号与具名会话](account-sessions.md)、[WebView 与包内本地页面](browser.md)、[SDK 与宿主接口](sdk-and-host.md)

## 登录方式选型

| 场景 | 声明与接口 |
|---|---|
| 账号密码登录（支持用户勾选保存密码与网页回退） | `accounts[].authentication` + `elecon.accounts.password` / `completePassword` |
| 官方登录页含图形验证码、滑块或 MFA | `"browser": true` + `elecon.browser.interact` 打开可见官方网页并在返回后向业务服务端核验 |
| 仅需临时补充校区、学号等非密码参数 | `elecon.ui.requestInput`（见 [交互与前台输入](interactions.md#_3-临时原生输入表单-elecon-ui-requestinput)） |
| 无交互核验当前账号状态 | 同包 `account.session`（`operation: "status"`），严禁弹窗或自动重提密码 |
| 校园内网纯 JS 应用隧道接入 | `defineTunnel(...)` 声明 `manifest.tunnels[]` 数据面 + 标准 `defineAccount` / `defineSession` 控制面；能力侧可声明 `tunnelMode: "onDemand"` 先用 `ctx.fetch(url, { tunnel: "direct", timeoutMs })` 自探测校园网/外部系统 VPN，直连不可达时再按需 `{ tunnel: "tunnel" }` 触发静默校验或卡片点击登录，避免进入首页即被 MFA 打断 |

密码输入框默认勾选「下次点登录时自动使用保存的密码」（用户可取消）。仅当本次密码尝试经真实业务核验返回 `authenticated` 且用户保留勾选时，宿主才会持久化该密码；包升级或上次尝试未成功时会重新展示输入框。脚本始终调用前台 `mode: "manual"` 入口。

## 1. 声明账号与登录入口

`accounts` 为可选数组（无需账号可省略）。当包声明了 `account.session` 能力（或使用 `@elecon/sdk` 的 `defineAccount` 自动合成）时，宿主自动将每个账号的登录、状态与可选登出绑定至 `account.session`（参数 `{ account: "<id>", operation: "login" | "status" | "logout" }`），并按能力 `requiredSessions` / `accountId` 自动推导关联能力列表；省略 `name` 与 `instructions` 时优先读取 `locales` 中 `"account.<id>.name"` / `"account.<id>.instructions"`，再回退宿主内置模板：

```json
{
  "sdkVersion": 1,
  "browser": true,
  "capabilities": [
    { "id": "grades.list" },
    { "id": "account.session" }
  ],
  "accounts": [
    {
      "id": "campus",
      "name": "学校统一认证账号",
      "instructions": "使用学校统一身份认证登录；触发验证码或多因素验证时请在官方网页完成。",
      "authentication": {
        "namespace": "school.primary",
        "interactiveWeb": true
      }
    }
  ]
}
```

- 「设置 → 脚本所需账号」固定绑定到该安装包及其已批准 `digest`；纯网页登录账号可省略 `authentication`，保留 `"browser": true` 及认证/业务 `origins`。
- 若账号包含多服务派生关系，推荐在 `@elecon/sdk` 中使用 `defineAccount` + `defineSession` 声明 `sessions`（见 [账号与具名会话](account-sessions.md)），无需手写 `account.session` 胶水路由。

## 2. 编写密码与网页回退登录流程

以下为协议骨架（`authenticateAndVerify`、`visibleWebLoginAndVerify`、`checkSessionWithoutInteraction` 由学校脚本按源站协议自行实现）：

```js
export const capabilities = {
  async "account.session"(ctx, params = {}) {
    if (params.account !== "campus") {
      throw Object.assign(new Error("input_invalid_request"), { code: "input_invalid_request" });
    }
    if (params.operation === "status") {
      // 只读核验：无本地凭据返回 signedOut，明确失效返回 expired，网络异常返回 unknown；禁止任何交互。
      return checkSessionWithoutInteraction(ctx);
    }
    if (params.operation !== "login") {
      throw Object.assign(new Error("input_invalid_request"), { code: "input_invalid_request" });
    }

    let attempt;
    try {
      attempt = await elecon.accounts.password("campus", { mode: "manual" });
    } catch (error) {
      if (error?.code === "account_interactive_fallback") {
        return visibleWebLoginAndVerify(ctx);
      }
      throw error;
    }
    if (attempt === null) return { status: "unknown" };

    let result;
    try {
      result = await authenticateAndVerify(ctx, attempt.username, attempt.password);
    } catch (error) {
      await elecon.accounts.completePassword("campus", {
        attemptId: attempt.attemptId,
        outcome: "unknown"
      });
      throw error;
    }
    await elecon.accounts.completePassword("campus", {
      attemptId: attempt.attemptId,
      outcome: result.outcome
    });
    return result.state;
  }
};
```

原生密码弹窗不向 UI 层暴露既有密码明文，仅在本次授权调用中向脚本返回一次性 `{ attemptId, username, password }`：

| `completePassword` 的 `outcome` | 判定依据 | 是否更新已保存密码 |
|---|---|---|
| `authenticated` | 源站业务接口核验通过 | 用户勾选保存且持久层写入成功后更新 |
| `interactionRequired` | 需人工完成验证码、滑块或 MFA | 否 |
| `credentialsRejected` | 源站明确拒绝账号或密码 | 否 |
| `accountDisabled` | 源站明确报告账号冻结/停用 | 否 |
| `unknown` | 网络超时或缺乏明确结论 | 否 |

当用户在密码框点击「使用学校网页登录」时，`elecon.accounts.password` 抛出 `code: "account_interactive_fallback"`，脚本可直接转入 `elecon.browser.interact` 可见网页流程（生产参考见 `elecon-adapters` 仓西电包的 `school-scripts/xidian/src/{password_login,http_login,webview_login}.js`）。

## 3. 账号状态与结构化事件

`account.session` 返回如下标准结构（`checkedAt` 为 UTC RFC3339 时间戳，严禁把 Token 或 Cookie 放入返回字段）：

```json
{ "status": "authenticated", "accountId": "demo-account", "checkedAt": "2026-11-30T01:00:00Z" }
```

- `status` 取值：`authenticated`（本次源站核验有效）、`signedOut`（本地无凭据或已退出）、`expired`（源站明确返回会话失效）、`unknown`（网络异常或证据不足）。
- 业务调用中观测到账号状态变化时，可向宿主上报最多 8 条结构化账号事件（不会吞掉当前异常）：

```js
await elecon.accounts.report("campus", { status: "expired", reason: "primaryExpired" });
```

合法 `status / reason` 组合为：`authenticated / verified`、`signedOut / signedOut`、`unknown / networkUnknown`，以及 `expired` 搭配 `primaryExpired`、`interactionRequired`、`credentialsRejected`、`accountDisabled` 或 `recoveryBlocked`。子业务票据过期时应优先用有效母会话静默换票，不要直接误报主账号过期；认证恢复后也绝不自动重放写操作。

## 4. 受保护凭据库（`H / S` 两档持久存储）

推荐使用绑定命名空间的 `elecon.credentials.open(namespace)`（亦兼容 `ctx.credentials.get/set/delete/list`）：

```js
const authStore = elecon.credentials.open("school.primary");

async function saveVerifiedSession(session) {
  await authStore.setJSON(
    "session",
    { accessToken: session.accessToken, refreshToken: session.refreshToken },
    {
      type: "token",
      scope: ["https://campus.example.edu/api"],
      expiresAt: session.expiresAt // Unix 毫秒；未知时传 null
    }
  );
}

async function readAccessToken() {
  const record = await authStore.entry("session");
  if (!record || record.expired) {
    throw Object.assign(new Error("authentication_required"), { code: "authentication_required" });
  }
  const parsed = JSON.parse(record.value);
  return parsed.accessToken;
}
```

| `credentials.open(ns)` 方法 | 说明 |
|---|---|
| `get(key)` / `getJSON(key)` | 返回字符串或解析后的 JSON 值，未命中返回 `null`（注意：已到 `expiresAt` 的记录仍可读取以便刷新，需检查元数据时用 `entry`） |
| `entry(key)` | 返回完整 `CredentialRecord`（含 `value`、`expired`、`expiresAt`、`type`、`scope`）或 `null` |
| `set(key, value, options?)` / `setJSON(key, data, options?)` | 写入字符串或 JSON；更新时省略 `type`/`scope`/`expiresAt` 保留原元数据，传 `expiresAt: null` 清除过期时间 |
| `delete(key)` | 删除该 `namespace/key` 记录 |
| `flush()` | 立即等待底层 `H / S` 持久存储落盘（失败抛 `credential_persist_failed`），用于不可逆外部写操作前持久化幂等键 |

存储与隔离边界：
- **持久档位**：客户端仅设 `H`（硬件密钥包装 DEK 的单文件信封 `credentials/store.enc`）与 `S`（软件持久存储 `credentials/store.json`）两档；无硬件密钥库时默认落入 `S` 档并做非阻断提示，整个 `credentials/` 目录严格排除在系统备份之外。
- **提交时机**：常规 `set` / `delete` 在能力返回前统一刷盘（即使业务输出校验失败，已合法轮换的票据也会保留，不回滚为已作废旧票据）。
- **命名空间边界**：Profile 与 `schoolId` 是硬隔离边界；同校内的 `namespace` 仅是寻址命名空间而非最小权限沙箱，同校受信基础包与增强包可按约定地址或声明式会话依赖图共享认证态。非凭据的用户偏好请存入 `elecon.storage.open`（见 [数据与缓存](data.md)）。

## 5. 采集与筛选浏览器 Cookie

WebView Cookie Jar 与后台 `fetch` 互不自动同步。登录完成后应按业务页面与 API URL 采集完整 Cookie 属性快照，避免按名称扁平去重：

```js
const targets = [];
for (const url of [
  "https://campus.example.edu/notices",
  "https://campus.example.edu/api/notices"
]) {
  targets.push({ url, cookies: await elecon.browser.cookies(url) });
}
await elecon.credentials.open("campus.session").setJSON(
  "browser-cookies",
  { version: 1, targets },
  { type: "cookie", scope: targets.map((item) => item.url) }
);
```

恢复到 WebView 时使用 `elecon.browser.setCookies(url, cookies)`；构造后台 `fetch` 的 `Cookie` 请求头时须按目标 `origin`、`domain`、`path`、`Secure` 与有效期筛选（可直接参考 [浏览器模板](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/browser/src/index.js) 与 [HTTP 模板](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/http/src/index.js)）。

## 6. 校园网纯 JS 应用隧道与直连探测

- **纯 JS 应用隧道（`defineTunnel` / `manifest.tunnels[]`）**：在 `@elecon/sdk` 中使用 `defineTunnel({ id, endpoints, session?, sessionCredential?, tls?, connect })` 声明隧道数据面（[隧道账号模板](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/tunnel-account/src/index.js)）。隧道登录认证完全复用标准 `account.session`（密码框、MFA 或不关窗 `ctx.browser.interact({ onCheck, doneLabel, extractStorage })`），把状态存入普通 `ctx.credentials`；数据面在独立 24 MiB QuickJS Worker 中运行，由单阶段 `async connect(ctx)` 返回 `{ resolve, dial, onResume?, stop? }`，通过 `ctx.socket.openTls(...)`、`ctx.state.getJSON()`/`setJSON()` 与 `ctx.errors`（自动映射 `app_tunnel_*`）按白名单端点建立转发。能力或普通业务账号通过 `tunnel`（同包 `defineTunnel(...)` 句柄或跨包 `{ packageId, tunnelId }` 引用）绑定目标隧道，普通 WebView 不经过应用隧道。
- **校园网可达性直连优先（`directProbeOrigin` / `tunnelMode: "onDemand"`）**：绑定了 `tunnel` 的能力可通过 `tunnelMode: "onDemand"` 默认走直连（脚本先用短超时 `fetch(url, { tunnel: "direct", timeoutMs })` 探测校园网或外部系统 VPN，不可达时再显式 `fetch(url, { tunnel: "tunnel" })` 惰性激活隧道；未登录时静默回落卡片点击登录，避免进首页被 MFA 打断），或声明已列入 `network.origins` 的 HTTPS `directProbeOrigin`由宿主先发无凭据 `HEAD` 探测再回退隧道。注意：声明了具名会话数组 `sessions` 的账号不得在账号级配置 `directProbeOrigin`（可在具体 `capabilities[]` 上声明）。
- **自定义 TLS 锚定策略（`defineAdapter({ tls })` / `tunnels[].tls`）**：对于使用校园私有 CA 或证书过期的源站/隧道节点，可声明 `pinnedCaAssets`（随包打包 PEM 文件）、`pinnedSha256`（64 位十六进制指纹）以及在显式锚定前提下的 `allowExpired: true`；宿主始终校验域名匹配且绝不提供裸关闭证书校验，安装审查弹窗会醒目披露该策略。
