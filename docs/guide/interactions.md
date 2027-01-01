# 交互、查询表单与前台输入

[返回目录](index.md) · 相关：[用户动线与触发逻辑](user-journey.md)、[卡片模板目录](cards.md)、[SDK 与宿主接口](sdk-and-host.md)

页面展示与业务提交严格分离：打开页面或恢复缓存绝不重跑上次中断的 JS，也绝不自动触发任何写操作。

## 交互方式选型

| 需求场景 | 声明与调用方式 |
|---|---|
| 成绩 / 空教室的学校自定义筛选表单 | 同包声明 `query.controls`（`1.0`），脚本返回动态控件定义，宿主渲染原生表单并提交 `{ filters }` |
| 前台临时补充非密码配置项（如校区选择） | `elecon.ui.requestInput` |
| 账号密码输入与保存密码 | 声明 `accounts` 并调用 `elecon.accounts.password`（见 [登录与凭据](accounts.md)） |
| 空调开关与温控指令 | 原生空调按钮调用 `climate.command`（脚本内按需短轮询只读状态核实后，宿主单次调用 `climate.status` 刷新缓存） |
| 扫码、现场拍照、选图与定位 | 声明 `scanner` / `deviceInputs` 并在前台调用 `elecon.ui.scanQRCode` 等端口 |
| 高度定制的包内交互表单（如签到） | 声明 `pages[].template = "package"` 包内零出网 HTML 页，通过 `window.eleconPage` 受控交互（见 [WebView 与包内本地页面](browser.md#_4-包内零出网本地页面-template-package)） |

注意：manifest 不存在 `actions` 或 `onClick` 字段，打包器会直接拒绝未知动作声明。

## 1. 单次脚本调用的生命周期

1. 宿主在入队前捕获参数深拷贝与精确来源（`packageId` + `digest`），取得运行权后再复核当前 Profile、学校、来源有效性与取消状态。
2. 新建 QuickJS 实例注入全局 `elecon` 与标准 Web API，加载入口模块并调用目标处理器，等待返回的 `Promise` 结算（未纳入返回 `Promise` 的悬空异步工作不具备后台存活保证）。
3. 常规无交互只读调用墙钟预算约 `35s`，具备前台交互能力的调用墙钟预算最长 `120s`（其中 `elecon.browser.interact` 的有界网页等待独立计时）。应用退后台会取消普通在途调用与排队消费者；前台输入被用户关闭时通常返回 `null`，切勿将用户取消伪造为空业务列表。

## 2. 脚本动态查询表单（`query.controls`）

依据 ，宿主提供固定原生控件组件，由脚本按本校实际筛选维度动态声明字段实例（当前支持目标 `target` 为 `"grades.list"` 与 `"classroom.available"`，完整 Schema 见 [query.controls.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/query.controls.schema.json)，类型示例见 [query-forms.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/examples/query-forms.ts)）：

```json
{
  "target": "classroom.available",
  "title": "教室筛选",
  "submitLabel": "查询",
  "controls": [
    { "id": "minimumSeats", "kind": "number", "label": "教学座位数至少", "integer": true, "minimum": 1 },
    { "id": "maximumFloor", "kind": "number", "label": "最高楼层", "integer": true, "minimum": 1 },
    { "id": "accessible", "kind": "boolean", "label": "需要无障碍设施" }
  ]
}
```

用户点击提交按钮后，宿主以 `{ "filters": { "minimumSeats": 40, "maximumFloor": 3, "accessible": true } }` 调用同包目标能力。脚本必须校验 `filters` 的字段类型与组合，不得将源站缺失属性的记录误判为满足筛选条件。

| `kind` | 提交值类型 | 约束字段 |
|---|---|---|
| `text` | `string` | `maxLength`（`1..512`，默认 `512`） |
| `number` | 有限 `number` | `minimum`、`maximum`、`integer: true`（`0` 为合法值） |
| `boolean` | `boolean` | `false` 为合法值，与未填省略区分 |
| `select` | `string` | 必填 `options: [{ value, label }]`（最多 200 项） |
| `multiSelect` | 唯一 `string[]` | 必填 `options`，最多选择 32 项 |
| `date` | `"YYYY-MM-DD"` | 合法公历日期 |
| `timeRange` | `{ start, end }`（`"HH:mm"`） | 必填 IANA `timeZone`，且同日 `start < end` |

级联依赖、延迟补充与草稿缓存：
- **级联依赖（`dependsOn`）**：下游控件可声明 `dependsOn: ["campus"]`（最多 31 个无环上游字段）。当用户修改上游值时，宿主清空递归下游草稿并传入 `{ target, current, changed }` 重新拉取表单定义；上游未选时可返回 `disabled: true`、`disabledReason` 与 `options: []`。
- **可选叶子字段延迟加载（`deferred: true`）**：需要额外请求远端目录的非必填叶子字段可先返回 `deferred: true`（不含 `initialValue`），使主表单立即展示；当上游条件就绪且用户展开可选区时，宿主单独发起 `{ target, current, load: ["roomTypes"] }` 请求，脚本返回去掉 `deferred` 并填好 `options` 的定义，宿主仅局部替换所请求字段而不覆盖用户正在编辑的其他草稿。
- **元数据与草稿持久化**：表单定义与草稿按「Profile + 学校 + 包 `digest` + 语言 + 目标能力」存入 `state.sqlite`（定义缓存上限 15 分钟；离页保留编辑草稿，取消恢复已生效筛选，账号重新登录前持久清空同校表单缓存）。生产实现参考 `elecon-adapters` 仓的 `school-scripts/xidian/src/query_controls.js`。

## 3. 临时原生输入表单（`elecon.ui.requestInput`）

当用户进入前台配置流程需补充短期文本、密码或单选参数时，可调用 `elecon.ui.requestInput`（每张表单 `1..8` 个字段，`select` 最多 20 项，单次调用最多顺序弹出 8 次，用户取消返回 `null`）：

```js
async function requestCampus() {
  const answer = await elecon.ui.requestInput({
    title: "补充查询信息",
    message: "请选择本次查询校区。",
    fields: [
      {
        id: "campus",
        label: "校区",
        type: "select",
        options: [{ label: "示例校区", value: "demo-campus" }]
      }
    ]
  });
  if (answer === null) return null;
  if (answer.campus !== "demo-campus") {
    throw Object.assign(new Error("input_invalid_request"), { code: "input_invalid_request" });
  }
  return answer.campus;
}
```

若非交互只读调用因缺少首次配置无法执行，请抛出 `elecon.errors.configRequired()`（或附带 `{ setting }` 指向具体包设置项），宿主会将该卡片标记为待配置并在批量静默刷新中跳过，直至用户完成配置。

## 4. 空调控制按钮（`climate.command`）

遵循显式单次触发原则：用户点击原生控制按钮 → 调用一次同包 `climate.command`（若远端物联网云存在状态回传延迟，由脚本在同一调用内执行有界只读状态回读核实，只重复只读查询、绝不重发控制命令）→ 页面随后独立调用一次 `climate.status` 刷新实测状态与本地缓存。在途期间按钮防重入，不乐观篡改设备状态；网络超时或源站未确认时必须返回或保留 `unknown`，严禁自动重试：

```js
export const capabilities = {
  async "climate.command"(ctx, params) {
    const device = await requireBoundDevice(ctx, params.deviceId);
    validateDeviceSettings(device, params.command, params.settings);
    // 仅发送一次控制请求；返回 accepted / rejected / applied / unknown
    return sendSchoolCommandOnce(ctx, device, params.command, params.settings);
  }
};
```

参考实现见 `elecon-adapters` 仓西电包的 `school-scripts/xidian/src/climate.js` 与客户端原生水电空调页面。

## 5. 扫码、拍照、选图、定位与消息发送

按需在 `defineAdapter({ permissions })`（底层 manifest）中显式声明前台设备输入权限（，编译器会静态核对未声明的调用）：

```ts
export default defineAdapter({
  // ...
  permissions: {
    scanner: true,
    deviceInputs: ["camera", "image", "location", "file"],
  },
});
```

```js
const qr = await elecon.ui.scanQRCode();           // { text, format: "qrCode" } | null
const photo = await elecon.ui.capturePhoto();      // 剥离路径与 EXIF 的 PNG ScriptImage | null
const picked = await elecon.ui.pickImage();        // 剥离路径与 EXIF 的 PNG ScriptImage | null
const pos = await elecon.ui.getCurrentPosition();  // WGS84 经纬度、精度米与 UTC 时间 | null
```

- 按活动实际要求逐项请求并处理 `null`（用户取消），切勿无条件连续弹出全部权限；扫码仅返回文本内容，严禁直接请求二维码中的不可信 URL。完整示例见 [前台签到模板](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/attendance/README.md)。
- **签到地点与设备输入**：位置字段不限于 `getCurrentPosition()` 的 WGS84 观测；脚本也可以使用用户在包内页面或设置中填写/选择的常用地点（标签、地址、坐标及坐标系/来源说明），并按源站字段转换后提交。宿主不因手填、保存或模拟定位以及用户自定义设备码而设置额外拦截门槛；界面可标明来源，但不作为拒绝条件。常用地点与签到设备码保存在包声明的持久数据集，由 `window.eleconPage.storage` 与 `settings.fields` 共享编辑。人脸/活体仍需原生 SDK；`capturePhoto()`/`pickImage()` 的单张图片不能替代官方活体证明。
- **消息发送（`messages.send`）**：由聊天页发送按钮显式触发，传入 `{ accountId, conversationId, conversationKind, clientId, text }`；仅当获得服务端确认 `messageId` 时才返回已发送状态，超时未知态严禁自动重发。
