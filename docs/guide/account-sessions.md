# 账号与具名会话

[返回目录](index.md) · 相关：[登录与凭据](accounts.md)、[源码包签名与依赖](package-signing.md)

具名会话模型（DAG）将**面向用户的账号卡片**、**具体后端服务会话**与**底层凭据存储地址**解耦：学校脚本负责协议换票、验证码交互与源站主体核验；宿主负责依赖拓扑排序、锁规划、跨包版本绑定、退出阻断与换号级联撤销。

## 1. 声明具名会话与能力前置

当任一账号声明非空 `sessions` 数组（每账号最多 8 个具名会话）时，包必须同时声明 `account.session`（使用 `@elecon/sdk` 的 `defineAdapter({ accounts })` + `defineSession` 时由编译器自动合成，并自动把 `status` / `login` / 可选 `logout` 转发至根会话 `sessions[0]`），宿主自动绑定该账号的登录与状态检查入口；声明了 `sessions` 的账号不可同时设置账号级 `directProbeOrigin`。

- `sessions[0]` 是「设置 → 脚本所需账号」默认的登录与状态检查入口；当具体业务因其他具名会话缺失而引导登录时，宿主精确打开对应具名会话，不会静默替换为首会话。
- 业务能力通过 `requiredSessions: [{ "accountId": "school", "sessionId": "ids" }]` 声明本包所需的目标会话。

```json
{
  "id": "ids",
  "credentials": ["school.auth/ids"],
  "verifyHandler": "verifyIds",
  "acquisition": {
    "id": "official-web",
    "kind": "userInput",
    "handler": "acquireIds"
  }
}
```

入口模块在 `export const handlers = { verifyIds, acquireIds, ... }` 中导出对应异步函数，接收标准 `ctx` 并返回 `account.session` 结构：
- `verifyHandler`：无交互只读核验。仅当源站接口明确确认当前票据有效时才可返回 `{ status: "authenticated", accountId: "<源站稳定主体ID>" }`；仅凭本地存在 Cookie、缓存学号或 HTTP 302 跳转不得返回 `authenticated`。
- `acquisition`：根会话使用 `kind: "userInput"`（允许在显式登录流程中请求密码或打开 `browser.interact`）；获取处理器返回后，宿主仍会运行独立验证以确认服务端会话与主体标识。

## 2. 同包与跨包派生会话（`kind: "exchange"`）

依赖上游母会话换取子服务票据的会话使用 `kind: "exchange"`，并在 `acquisition.requires` 中列出 1–8 个无环上游节点：
- **同包依赖**：`{ "accountId": "school", "sessionId": "ids" }`。
- **跨包依赖**：`{ "packageId": "school.base", "accountId": "school", "sessionId": "ids" }`（不填写 `digest`；目标 `packageId` 必须已在顶层 `dependencies` 中绑定公钥与兼容版本区间，见 [源码包签名与依赖](package-signing.md#跨包前置依赖与具名会话引用)）。

`sessions[].credentials` 必须完整列出该会话获取与核验处理器会读写的全部 `namespace/key` 地址（最多 32 项）。宿主在入队前一次性展开完整依赖图并原子获取全部相关凭据与数据集运行权，避免持有子会话锁等待母会话导致死锁。

## 3. 静默准备、状态观察与身份生命周期

- **静默换票 vs 显式登录**：普通业务查询触发的会话准备仅允许无交互复用或运行 `exchange` 换票处理器（严禁弹窗、读取/自动重提密码、打开浏览器或扫码）。若根会话缺失或失效，宿主精确返回缺失根账号的登录引导；前置根账号登录完成后会提示继续连接目标业务，不会自动重放原业务写操作。
- **只读状态检查（`status`）**：账号页的状态检查仅调用 `verifyHandler` 核验现有票据，不会触发 `acquisition` 换票；`signedOut`、`expired`、`unknown` 如实区分展示。
- **轮换、换号与退出阻断**：同一 `accountId` 正常续期保留当前数据代际；若核验发现源站主体切换为另一用户或根账号退出，宿主立即级联撤销整个下游依赖闭包及同校业务缓存。用户单独退出某个派生子账号时，根账号保持有效，但宿主会持久记录子账号退出阻断，直至用户显式重新连接该子账号。
- **隧道会话前置**：若具名会话所在账号声明 `tunnelId`（同包或经 `tunnelPackageId` 跨包引用），宿主自动将目标隧道声明的 `(accountId, sessionId)` 纳入依赖图一并判环与准备。业务会话退出或认证失败仅撤销该业务会话，不会连带断开共享的校园网隧道会话；当纯 JS 隧道数据面返回 `app_tunnel_authentication_required` 时，宿主自动失效对应隧道会话并关闭旧 Worker 池，引导用户重新登录。

> **仓内实践参考**：西电基础包（`xidian`）声明 IDS 根会话；学习通增强包（`xidian-chaoxing`）通过跨包 `dependencies` 引用基础包 IDS 会话，派生出超星 `web` 会话与环信 `im` 会话（`im` 过期仅触发下次聊天重换 `im` 票据，不影响 IDS 或超星课表/通知会话）。纯 JS 隧道账号示例见 [tunnel-account](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/tunnel-account/src/index.js)。
