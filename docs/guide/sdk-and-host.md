# SDK 与宿主接口

[返回目录](index.md) · 相关：[数据与缓存](data.md)、[登录与凭据](accounts.md)、[交互与前台输入](interactions.md)

当前宿主面向 `sdkVersion = 1` 单基线提供统一的 QuickJS ES 模块运行环境。精确类型签名以 [types.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/types.d.ts)、[globals.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/globals.d.ts)、[stdlib.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/stdlib.d.ts) 与 [package-page.d.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/package-page.d.ts) 为准。

### 选择目标 SDK

在 `defineAdapter` 中写明整数 `sdkVersion: 1`。省略时保持 SDK 1，升级 CLI 不会自动调高目标。旧工具链创建的项目可以继续构建。签名清单只含目标，禁止添加 `minSupportSDK`、`minHostVersion` 或按能力标注版本。

`npx elecon sdk-ref --json` 和 `npx elecon schema --list --json` 给出工具链支持的闭区间。也可以从 `@elecon/sdk` 导入 `minSupportSDK` 与 `sdkVersion`。这些值反映构建时的工具链，用户设备上的实际范围见「设置 → 关于」。

| 情况 | 处理 |
|---|---|
| 目标高于宿主上限 | 提示更新 Elecon 或选择兼容的旧版脚本 |
| 目标低于宿主下限 | 暂停该包，寻找目标受支持的脚本更新 |
| 目标在范围内 | 继续检查签名、全部能力与依赖。未知能力会阻止整包运行 |
| 官方目录不可用或新版目标过高 | 已安装且兼容的版本继续运行。新版不会自动覆盖旧包 |

## 1. 全局运行环境与标准 Web API

每次脚本调用均在独立新建的 QuickJS 引擎实例中加载入口模块：
- **宿主上下文**：全局 `elecon` 与能力处理器首参 `ctx` 指向同一调用上下文（`elecon.credentials`、`elecon.accounts`、`elecon.storage`、`elecon.cache`、`elecon.query`、`elecon.ui`、`elecon.browser`、`elecon.websocket`、`elecon.signing`、`elecon.tlsNotary`、`elecon.assets`、`elecon.budget`、`elecon.i18n`、`elecon.errors`，且 `ctx.fetch === globalThis.fetch`）；具体端口是否可用由包 manifest 声明与当前前后台入口共同决定。纯 JS 隧道数据面通过 `defineTunnel({ id, endpoints, connect })` 导出，运行在独立的 24 MiB Worker 上下文中，接收 `ctx.state`（`get`/`set`/`getJSON`/`setJSON`）、`ctx.errors`、`fetch`（统一 Web Fetch 语义，直连）、`socket.openTls`、`now` 与脱敏 `log`。
- **宿主内置虚拟标准库（`elecon:*`）**：随客户端随包提供、不计入学校脚本包体积，通过标准 ES `import` 按需加载：
  - `elecon:html`：纯内存 HTML / CSS 选择器与结构化提取库（推荐高层 `loadHtml`、`htmlToText`、链式 `one`/`all`/`has`/`find`/`findAll`/`children`/`next`/`prev`/`closest`、`form()`/`forms()`、`table()`、`readableText()`，同时兼容低层 `parseDocument`、`selectAll`、`domutils` 等），无需拉起 WebView（详见 [WebView 与 HTML 解析](browser.md#_1-后台静态-html-解析-elecon-html)）。
  - `elecon:net`：RFC 语义 Cookie Jar、URL 规范化、表单编码与带重定向/跨域头裁剪的 HTTP 客户端（`createCookieJar`、`createHttpClient(options?)`（默认直接走全局 `fetch`，完整透传 `{ tunnel, timeoutMs, signal }`）、`parseUrl`、`resolveUrl`、`encodeForm` 等）。
  - `elecon:crypto`：基于业界审计的 `@noble/hashes` + `@noble/ciphers`（MIT，零依赖）构建的标准摘要、MAC、KDF、AES 加解密、CSPRNG `randomBytes(length)` 与 Base64/Hex 编解码原语（详见下方 [内置 `elecon:crypto` 标准加密库](#内置-elecon-crypto-标准加密库)）。
- **禁止顶层副作用**：模块顶层仅用于定义函数与不可变常量，禁止在模块顶层发起登录、存储修改或外部写请求。

```ts
import { defineAdapter, errors } from "@elecon/sdk";

const CAMPUS = "https://campus.example.edu";

export default defineAdapter({
  sdkVersion: 1,
  id: "school-campus-demo",
  version: "1.0.0",
  schoolId: "campus_demo",
  name: "示例大学",
  origins: [CAMPUS],
  capabilities: {
    "notice.list": async () => {
      const url = new URL("/api/notices", CAMPUS);
      url.searchParams.set("page", "1");
      const response = await fetch(url, {
        headers: new Headers({ Accept: "application/json" }),
        timeoutMs: 8000,
      });
      if (response.status >= 500) throw errors.unavailable();
      if (!response.ok) throw errors.business("notice_http_failed", "通知服务暂不可用");
      const data = await response.json();
      return { items: data.items };
    },
  },
});
```

| 标准全局对象 | 支持能力 | 边界与限制 |
|---|---|---|
| `URL` / `URLSearchParams` | 相对路径解析、规范化、查询参数增删改查与迭代、`application/x-www-form-urlencoded` 请求体（由 `flutter_qjs_next` 内置 `JsWebModule.url` 与原生 C UTF-8 编解码提供） | 构造 `URL` 仅做字符串解析，实际出网仍由宿主按 `network.origins` 逐跳校验 |
| `Headers` | 构造、大小写不敏感读写、迭代、`getSetCookie()` | `Response.headers` 只读；宿主允许读写 `Cookie` 头，不套用浏览器 CORS 裁剪 |
| `Request` / `fetch`（与 `ctx.fetch` 同一实现） | 接收字符串、`URL` 或 `Request`；支持 `method`、`headers`、`body`（字符串、`URLSearchParams`、`ArrayBuffer`、TypedArray 视图，上限 `1 MiB`）、`redirect`（`follow` / `manual` / `error`）、`signal`，以及 Elecon 扩展 `{ tunnel?: "default" | "direct" | "tunnel", timeoutMs?: number /* 500..30000 */ }` | 无自动 Cookie Jar；拒绝 `CONNECT` / `TRACE` / `TRACK`；`GET` / `HEAD` 不带请求体；不支持 `Blob`、`FormData` 或流式请求体 |
| `Response` | `status`、`ok`、`url`、`headers`、`type`、`bodyUsed`、`text()`、`json()`、`bytes()`、`arrayBuffer()`、`clone()`、`Response.json()` | 全量缓冲；非空正文只可消费一次（需多次读取请先 `clone()`）；`text()` / `json()` 按 UTF-8 解码，非 UTF-8 响应读 `await response.bytes()` 自行解码 |
| `AbortController` / `AbortSignal` | `abort(reason?)`、`aborted`、`reason`、`throwIfAborted()`、`onabort`、`addEventListener` / `removeEventListener`、`AbortSignal.abort()` | 不提供 `AbortSignal.timeout()` / `any()` 或 `DOMException`（单请求超时请直接传 `{ timeoutMs }`）；取消仅终止本地等待并丢弃迟到响应，**不保证撤回已发往源站的网络请求** |

### 统一 `fetch`、自定义 TLS 与实时连接

> **选型结论**：全局 `fetch` 与 `ctx.fetch` 是**同一个函数引用**（`ctx.fetch === globalThis.fetch`），完整兼容标准 Web Fetch 与 `{ tunnel, timeoutMs }` 扩展，无需在两套 HTTP 接口间切换。

| 接口 | 说明 |
|---|---|
| 统一 `fetch(input, init)` / `ctx.fetch(input, init)` | 支持 `URL` / `Request` / `Headers` / `URLSearchParams` / `AbortSignal` / `response.clone()`，并原生接受 `{ tunnel: "default" | "direct" | "tunnel", timeoutMs: 500..30000 }` 用于校园网直连探测与按需隧道切换 |
| 声明式自定义 TLS（`defineAdapter({ tls })` / `network.tls[]`） | 面向使用校园私有 CA、叶证书固定或偶发过期证书的 HTTPS 源，强制锚定同包 PEM 资产 `pinnedCaAssets` 或叶 DER `pinnedSha256`（可在此前提下声明 `allowExpired: true`），严禁 `insecureSkipVerify`；安装审查页会显式高危提示，且绝不影响 TLSNotary |
| `ctx.websocket` | 需在包配置独立声明 `wss://` 源（HTTP `origins` 不授予 WebSocket 权限），单次前台调用最多建立 1 条 TLS 连接、最长 30 秒，禁止自动重连 |

### 内置 `elecon:crypto` 标准加密库

面向高校统一认证（CAS/IDS）、电费、教务、学习通等常见线协议签名与对称加解密，宿主直接内置 `elecon:crypto` 虚拟模块（底层锁定 `@noble/hashes` + `@noble/ciphers`，MIT 许可、纯 ESM、零 Node/DOM 依赖；`elecon build` 会自动将其标为 external，不增加 `.eleconpkg` 体积）：

| 分类 | 导出接口 | 说明 |
|---|---|---|
| 哈希摘要 | `sha256` / `sha384` / `sha512` / `sha1` / `md5` 及 `*Hex` 便捷函数 | 均同时接受 `string`（自动 UTF-8）与 `Uint8Array` / `ArrayBuffer` / 字节数组，且保留 `.create()` 流式接口，可直接传入 `hmac`/`pbkdf2`/`hkdf` |
| MAC 与 KDF | `hmac`、`hmacSha256(Hex)`、`hmacSha1(Hex)`、`hmacSha512(Hex)`、`pbkdf2`、`hkdf` | 与 OpenSSL / RFC 标准逐字节一致 |
| 对称 AES（128/192/256） | `aesCbcEncrypt/Decrypt`、`aesEcbEncrypt/Decrypt`、`aesCtrEncrypt/Decrypt`、`aesCfbEncrypt/Decrypt`、`aesGcmEncrypt/Decrypt` | 依密钥字节长度（16/24/32）自动选择 AES-128/192/256；CBC/ECB 默认启用 PKCS#7 填充（可传 `{ disablePadding: true }`）；亦直接透出 `@noble/ciphers/aes` 原生工厂 `cbc` / `ecb` / `ctr` / `cfb` / `gcm` |
| 随机字节与编码工具 | `randomBytes(length)`、`base64Encode` / `base64Decode`、`base64UrlEncode` / `base64UrlDecode`、`bytesToHex` / `hexToBytes`、`utf8ToBytes` / `bytesToUtf8`、`toBytes`、`concatBytes`、`equalBytes` | `randomBytes` 使用宿主密码学安全随机源（CSPRNG）；`base64Decode` / `base64UrlDecode` 严格校验字符集与填充，非法输入抛出 `Error("invalid_base64")` / `Error("invalid_base64url")`；`equalBytes` 为常量时间比较 |

```ts
import {
  aesCbcEncrypt,
  aesEcbEncrypt,
  base64Encode,
  hmacSha256Hex,
  md5Hex,
  sha256Hex,
} from "elecon:crypto";

// 例 1：CAS / 电费常见 AES-128-CBC + PKCS7 + Base64 编码
const cipherB64 = base64Encode(aesCbcEncrypt(payload, saltKey, iv));

// 例 2：学习通 / 教务旧接口 MD5 + AES-128-ECB
const digest = md5Hex(accountId);
const deviceCode = base64Encode(aesEcbEncrypt(digest, wireKey));

// 例 3：请求签名（HMAC-SHA256 / SHA-256）
const signature = hmacSha256Hex(apiSecret, canonicalQuery);
const bodyHash = sha256Hex(requestBody);
```

> **安全边界提示**：
> - `elecon:crypto` 仅用于适配学校服务端要求的协议编码/摘要（例如 CAS 表单加密、`MD5` 参数签名）。**禁止**用 `MD5`/`SHA-1` 或脚本自建对称加密替代宿主 `elecon.credentials` 凭据库保护，**禁止**将 `elecon:crypto` 当作独立服务身份签名替代 `elecon.signing`（P-256 硬件/软件受保护私钥）。
> - 在 Node 离线单测中使用 `elecon:crypto` / `elecon:net` / `elecon:html` 时，传入 `--import @elecon/cli/register-stdlib` 即可解析为与宿主一致的内置标准库。
> - 若个别学校需要 `elecon:crypto` 之外的特殊算法（如国密 SM2/SM4、非标准 RSA 填充），仍可在脚本项目内引入许可证兼容的纯 ESM 无依赖库由 `elecon build` 随包打包。

## 2. 请求/响应复制与取消示例

全局 `Request` 与 `Response` 具有标准 `bodyUsed` 消费状态；`fetch(request)` 会消费传入 `Request` 的正文，需在本地检查请求载荷或重复解析响应时应在读取前调用 `clone()`：

```js
async function inspectResponse() {
  const response = Response.json({ items: [] });
  const copy = response.clone();
  const data = await response.json();
  const rawText = await copy.text();
  return { count: data.items.length, rawText };
}
```

多个并发只读请求可共享同一个 `AbortController`；预取消的 `signal` 不会进入宿主网络层：

```js
async function fetchWithCancel(signal) {
  const response = await fetch("https://campus.example.edu/api/notices", { signal });
  return await response.json();
}
```

默认取消原因的 `name` 为 `"AbortError"`；若传入自定义 `abort(reason)`，请对比 `controller.signal.aborted` 与 `controller.signal.reason`。写操作发出后若发生取消或超时，远端状态未知，严禁自动重发。

## 3. 包内只读资产（`elecon.assets`）

随 `elecon-script/1` 签入 `files[]` 的词典、静态表或模型权重，可在运行期通过包内逻辑路径按需读取：
- `await elecon.assets.stat(path)`：返回 `{ size, sha256 }`。
- `await elecon.assets.readBytes(path, { offset, length })`：返回独立 `Uint8Array`，单次最多 `1 MiB`，单次调用累计返回上限 `256 MiB`，每次调用占用 1 次宿主桥接预算。
- `await elecon.assets.readText(path, { offset?, length? })` / `await elecon.assets.readJSON(path)`：便捷 UTF-8 文本与 JSON 读取辅助（底层复用 `readBytes`，受相同 `1 MiB` 单次上限约束）。

完整打包映射与权重读取示例见 [源码包签名与依赖](package-signing.md#随包交付只读资产与模型权重)。

## 4. 有界并发、凭据锁与调用预算

宿主按学校与资源声明调度并发：
- **引擎与连接池上限**：同一宿主最多并行运行 `4` 个 QuickJS 调用（静默首页预加载最多占 `1` 个）、全局最多 `16` 个在途 HTTP 请求、同 origin 最多 `6` 个、单次脚本调用内最多 `4` 个并发 HTTP 请求。直连传输默认遵循系统 HTTP/SOCKS 代理环境变量/系统代理设置，并在身份切换或会话撤销时隔离连接池。
- **自动推导与声明式凭据并发锁**：宿主默认自动从能力声明的 `requiredSessions` 传递闭包推导本次调用所需的 `namespace/key` 凭据并发锁；无会话依赖的纯公开能力声明 `credentials: []`（`@elecon/sdk` 自动生成），需访问会话外额外凭据时仅补充 `credentials: ["service.extra/key"]`。地址不相交的调用可并行执行，相同地址跨包串行（运行期越界读写或调用 `credentials.list()` 会立即报 `credential_scope_mismatch`）。账号登录、写命令及省略凭据约束的原始能力保持学校范围独占。
- **剩余请求预算查询**：`await elecon.budget.remaining()` 返回 `{ requests: number }`，综合反映单次调用桥接上限（常规 20–40 次 / 40 HTTP hops）、页面目录与补全共享预算（80 hops）及同来源 60 秒滚动窗口上限（160 hops）。该返回值不预扣配额，脚本在并发拉取可选详情或头像前应据此自行裁剪批次。

聊天列表增量补全：聊天页可仅实现 `messages.conversations`（`1.0`），并可选实现 `messages.enrich`（`1.0`），接收 `accountId`、`items`（1–8 个会话标识）及可选 `fields`（`title`、`avatarImages`、`hasContent`、`lastMessageAt` 子集），在共享预算内先补文字再补头像（示例见 [message-enrichment.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/examples/message-enrichment.ts)）。

## 5. 独立服务签名（`elecon.signing`）与凭据落盘屏障

面向教师评价投稿等需要与学校主凭据隔离的服务身份场景，宿主提供受保护 P-256 签名端口与持久化屏障：
- `await elecon.signing.publicKey(key, { namespace, binding })`：生成或读取绑定到 `{ namespace, key, binding }` 的 P-256 密钥对并返回公钥 JWK（返回前确保已持久化；`binding` 最多 1024 字符，应包含已在线核验的主体标识与目标服务 origin，改变 `binding` 会替换旧密钥）。
- `await elecon.signing.sign(key, message, { namespace, binding })`：对最多 `8192` 字节的 UTF-8 消息生成 SHA-256 / IEEE P1363 格式的 64 字节无填充 `base64url` 签名。签名挑战须先核验受众与时效，且勿将学校密码、Cookie 或 `binding` 原文发往公共服务。
- `await elecon.credentials.flush()`：在发起不可逆外部提交前，先保存幂等请求记录并调用 `flush()` 强制等待底层 `H / S` 凭据库落盘；若落盘失败则立即中止提交。注意：同校 `namespace` 仍是寻址空间而非包间最小权限沙箱。

## 6. 包内多语言与选校展示分组

脚本可通过 `manifest.localization` 内置多语言字典：

```json
{
  "school": {
    "id": "demo-university",
    "name": "示例大学",
    "type": { "id": "undergraduate", "name": "本科生" }
  },
  "localization": {
    "defaultLocale": "zh",
    "messages": {
      "zh": { "query.title": "查询条件", "hello": "你好，{name}" },
      "en": { "query.title": "Query options", "hello": "Hello, {name}" }
    }
  }
}
```

- `ctx.locale` 为宿主当前请求语言，`ctx.i18n.locale` 为包字典按「精确匹配 → 语言+文字系统 → 基础语言 → `defaultLocale`」解析出的实际语言，`ctx.i18n.t(key, params)` 执行纯文本 `{name}` 占位替换（不支持 ICU 或 HTML）。切换系统/应用语言会取消在途旧调用并按请求语言隔离标准缓存。
- 可选 `manifest.school` 用于选校列表按大学与培养类型（如本科生/研究生）聚合展示；权限、凭据与缓存隔离边界仍严格以顶层 `schoolId` 为准。

## 7. 结构化错误与取消模型（`elecon.errors`）

宿主按**客户端恢复动作**将脚本可抛错误与用户取消收敛为统一语义构造器与宿主异常识别函数（无需记忆零散魔法字符串）：

| API | 适用场景 | 宿主 UI 与会话恢复行为 |
|---|---|---|
| `elecon.errors.authRequired({ account?, session? })` | 未登录、票据失效或业务端要求重认证（可直接传入 `defineSession` / `defineAccount` 返回对象） | 只读非独占能力若指定了 `exchange` 派生子会话，宿主自动重跑一次母会话换票并重试；否则精准弹出对应账号/会话登录引导（写操作绝不自动重放） |
| `elecon.errors.configRequired({ setting? })` | 缺少校区、学号、设备码等前置配置 | 渲染「前往设置」引导并在批量静默预加载中自动跳过 |
| `elecon.errors.unavailable({ retryAfter? })` | 学校服务器 `5xx`、教务停机维护或上游超时 | 保留已有缓存快照，非阻断提示「学校服务暂时不可用，请稍后重试」 |
| `elecon.errors.invalidResponse(reason?)` | 学校页面改版、HTML/JSON 结构与预期不符 | 保留已有缓存快照，提示「学校接口返回格式异常」并记录诊断码 |
| `elecon.errors.invalidInput(reason?)` | 调用参数不符合本校规则或页面动作未知 | 归类为 `input_invalid_request` |
| `elecon.errors.timeout(reason?)` / `authTimeout(reason?)` | 脚本自定义轮询/请求超时（`script_timeout`）或网页认证超时（`authentication_timeout`） | 归类为超时并保留旧快照，不误判为崩溃 |
| `elecon.errors.business(localCode, message?)` | 学校明确业务规则拒绝（如评教未完成、不在选课开放时段） | 归类为 `script_business_error`（附带 `<packageId>:<localCode>`）；优先展示包 `locales` 中的 `"error.<localCode>"` 多语言文案，未提供时回退自动清理控制字符、截断（`≤ 160` 字符）与凭据防泄漏脱敏后的纯文本 `message` |
| `elecon.errors.cancelled({ reason? })` | 用户在表单弹窗、扫码、拍照/选图/定位或受控网页中主动关闭取消（交互 API 返回 `null` 或 `status: "closed"`） | 归类为 `input_cancelled`，交由宿主统一取消分类处理，替代各包手写取消错误码映射 |
| `elecon.errors.isHostError(err)` / `isCancelled(err)` / `isTimeout(err)` | 在 `try / catch` 中识别宿主拒绝、取消（`AbortError` / `*_cancelled`，含 `tlsn_cancelled` 与 `app_tunnel_cancelled`）与超时（`*_timeout`） | 命中宿主受控异常或取消时**必须原样 `throw err` 重新抛出**，严禁吞掉或改写为 `authRequired` |

**双模式业务错误示例**：
- **极简内联文案（适合单语种快速适配）**：
  ```ts
  throw elecon.errors.business("evaluation_pending", "请先在教务系统完成本学期评教后再查询成绩");
  ```
- **多语言字典优先（适合多语种学校包）**：在 `locales/zh.json` 与 `locales/en.json` 中定义 `"error.evaluation_pending"` 后，脚本直接调用：
  ```ts
  throw elecon.errors.business("evaluation_pending");
  ```

任何未经 `elecon.errors.*` 包装的意外 JS 异常（如 `TypeError`）会被宿主自动拦截并隔离为 `adapter_failed`，原始消息与堆栈仅在脱敏后写入本地调试日志，不会直接暴露给终端用户。完整调试排查见 [调试与交付](debugging.md#_3-错误分类与脱敏日志)。
