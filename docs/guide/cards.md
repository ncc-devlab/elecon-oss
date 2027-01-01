# 卡片模板目录与领域页面

[返回目录](index.md) · 前置：[快速开始](quick-start.md)

## 1. 卡片与能力声明规则

每张首页卡片由原生模板类型 `type`、能力声明 `capabilities` 与标准契约输出组成。当前所有领域能力的 `schemaVersion` 统一为 `"1.0"`：

```json
{
  "sdkVersion": 1,
  "capabilities": [
    { "id": "grades.list" }
  ],
  "cards": [
    { "type": "grades", "defaultVariant": "regular" }
  ]
}
```

- 每个包最多声明 `12` 张卡片默认尺寸建议（省略 `cards` 时宿主按已声明能力自动派生对应领域卡片），查询、详情、缓存与登录按业务领域绑定到生效来源包及已批准 `digest`。
- 同一包内声明多张同 `type` 卡片不会产生不同的脚本处理器或默认请求参数（`cards` 不含 `params` 字段）。
- **尺寸档位**：`notice`、`schedule`、`grades`、`library` 的 `defaultVariant` 支持 `compact`（图标入口）/ `regular`（半宽摘要）/ `expanded`（全宽摘要）；其余卡片类型默认仅接受 `regular`。用户在客户端看板中手动调整的尺寸与排序优先。

| `cards[].type` | 同包必需能力（均 `1.0`） | 同包可选协同能力（均 `1.0`） |
|---|---|---|
| `notice` | `notice.list` | `notice.detail` |
| `schedule` | `schedule.week` | `term.list`、`calendar.academic`、`query.prefetch` |
| `grades` | `grades.list` | `term.list`、`gpa.summary`、`query.controls`、`query.prefetch` |
| `library` | `library.loans` | `library.search`（声明后图书馆二级页自动开启馆藏书目检索） |
| `card` | `card.balance` | `card.transactions`、`card.qr`（`pages[].template = "card"` 接受三者任意之一） |
| `exam` | `exam.list` | `term.list`、`query.prefetch` |
| `classroom` | `classroom.buildings`、`classroom.available` | `query.controls`、`classroom.prefetch` |
| `energy` | `energy.meters`、`energy.usage` | 表具选择与时间窗口 |
| `climate` | `climate.devices`、`climate.status` | `climate.command`（显式空调控制） |
| `directory` | `directory.phones` | 本地免脚本筛选（`search: "local"`，默认）或脚本联网分页检索（`search: "script"`）与系统拨号 |
| `faculty` | `faculty.search` | `faculty.reviews`、`faculty.review.submit` |
| `generic` | `generic.section` | 语义键值字段与简表 |

### 非卡片类的独立原生功能能力

以下标准能力通过专属功能页、二级门户或个人中心承载，不作为 `cards[].type` 填写：
- **个人资料（`profile.me`，`1.0`）**：返回当前用户姓名、脱敏学号 `studentIdMasked`、院系、专业、年级、校区及身份类型（`undergraduate` / `graduate` / `faculty` / `staff` / `other` / `unknown`），详见 [profile.me.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/profile.me.schema.json)。
- **教师检索与评价（`faculty.search`、`faculty.reviews`、`faculty.review.submit`）**：详见 [学校包开发指南](adapters-development.md#_5-教师检索与评价接入)。
- **课程与群聊消息（`messages.*`）**：`messages.conversations` / `messages.list`、`messages.enrich`、`messages.history`、`messages.image`（按需为未撤回 `kind: "image"` 消息拉取 `≤ 1 MiB` 的 JPEG/PNG 原图，见 [messages.image.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/messages.image.schema.json)）、`messages.open`、`messages.send`、`messages.session`。
- **包内零出网本地页面（`pages[].template = "package"` + `page.action`）**：承载高度定制的本地交互页面（如考勤签到页，见 [WebView 与包内本地页面](browser.md#_4-包内零出网本地页面-template-package)）。

---

## 2. 各卡片模板合成示例与契约要点

以下示例均为无外部请求的最小合成处理器，使用 `@elecon/sdk` 的 `CapabilityFn<K>` 标注类型，并在 `elecon.package.ts` 的 `defineAdapter({ capabilities })` 中按能力键名挂载（可经动态 `import(...)` 按需分块）。

### 通知 `notice`

请求参数见 [params.notice.list.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.notice.list.schema.json)，输出见 [notice.list.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/notice.list.schema.json)：

```ts
import type { CapabilityFn } from "@elecon/sdk";

export const noticeList: CapabilityFn<"notice.list"> = async (_ctx, params = {}) => ({
  items: [
    {
      id: "demo-notice-1",
      title: "合成教学通知",
      category: "academic",
      source: "示例教务处",
      publishedAt: "2026-11-30T01:00:00Z",
      summary: "仅供开发预览。",
    },
  ],
  page: params.page ?? 1,
  hasNext: false,
});
```

返回稳定的校内通知 `id`。若列表接口不含正文，可额外实现 `notice.detail` 按同一来源获取全文；`hasNext` / `total` / `cursor` 仅在源站提供明确依据时填写。

### 课表 `schedule`

请求 `schedule.week`（如 `{"term":"demo-term","week":1}`），输出见 [schedule.week.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/schedule.week.schema.json)：

```ts
import type { CapabilityFn } from "@elecon/sdk";

export const scheduleWeek: CapabilityFn<"schedule.week"> = async (_ctx, params = {}) => ({
  term: params.term ?? "demo-term",
  week: params.week ?? 1,
  timeZone: "Asia/Shanghai",
  days: [
    {
      dayOfWeek: 1,
      slots: [
        {
          start: "08:00",
          end: "09:40",
          courseName: "合成课程",
          courseId: "demo-course",
          teacher: "示例教师",
          location: "示例教学楼",
        },
      ],
    },
  ],
});
```

- `dayOfWeek` 为 `1..7`。可选字段包括整学期多周详情 `termWeeks`、节次时间表 `timeSegments`、课间休息段 `breakSegments`、周预览 `weekPreviews` 以及允许独立按 `{ term, week }` 查询的候选周集合 `queryableWeeks`（前台课表详情在有明确 `queryableWeeks` 声明时，最多低优先预加载 6 个可见缺失周 / 12 HTTP hops）。

### 成绩 `grades`

请求 `grades.list`（如 `{"term":"demo-term"}`），输出见 [grades.list.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/grades.list.schema.json)：

```ts
import type { CapabilityFn } from "@elecon/sdk";

export const gradesList: CapabilityFn<"grades.list"> = async (_ctx, params = {}) => ({
  term: params.term ?? "demo-term",
  items: [
    {
      courseId: "demo-course",
      courseName: "合成课程",
      credit: 2,
      score: { kind: "numeric", value: 90, max: 100 },
      category: "required",
      status: "final",
    },
  ],
});
```

分数支持数值、等级、通过/不通过或未出分，严禁将未发布成绩填为 `0`；官方汇总绩点可通过 `gpa.summary` 提供，自定义筛选表单可通过 `controls` 挂钩（自动合成 `query.controls`）声明。

### 图书馆 `library`（个人借阅与馆藏检索）

`library.loans` 返回个人当前借阅（[library.loans.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/library.loans.schema.json)）；若同包同时声明 `library.search`（输入 [params.library.search.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.library.search.schema.json)、输出 [library.search.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/library.search.schema.json)），图书馆二级页会自动展示馆藏书目检索面板：

```ts
import type { CapabilityFn } from "@elecon/sdk";

export const libraryLoans: CapabilityFn<"library.loans"> = async () => ({
  items: [
    {
      bookId: "demo-loan-1",
      title: "合成借阅图书",
      borrowedAt: "2026-11-01T00:00:00Z",
      dueAt: "2026-11-30T23:59:59Z",
      renewCount: 0,
      renewable: false,
    },
  ],
});

export const librarySearch: CapabilityFn<"library.search"> = async (_ctx, params) => ({
  query: params.query.trim(),
  page: params.page ?? 1,
  size: params.size ?? 20,
  hasNext: false,
  items: [
    {
      bookId: "catalog-001",
      title: "合成馆藏书目",
      author: "示例作者",
      callNumber: "TP311/1",
    },
  ],
});
```

### 校园卡 `card`

余额与流水金额统一使用非负整数最小货币单位 `amountMinor`（例如 `12345` + `"CNY"` 表示 `123.45` 元），收支方向由 `direction` 表达（见 [card.balance.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/card.balance.schema.json)、[card.transactions.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/card.transactions.schema.json)）：

```ts
import type { CapabilityFn } from "@elecon/sdk";

export const cardBalance: CapabilityFn<"card.balance"> = async () => ({
  balance: { amountMinor: 12345, currency: "CNY" },
  status: "active",
});

export const cardTransactions: CapabilityFn<"card.transactions"> = async () => ({
  items: [
    {
      transactionId: "demo-tx-1",
      time: "2026-11-30T03:30:00Z",
      amountMinor: 1200,
      currency: "CNY",
      direction: "debit",
      merchant: "示例食堂",
    },
  ],
  hasNext: false,
});
```

`card.qr`（[card.qr.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/card.qr.schema.json)）返回不带 data URI 前缀的真实 PNG `imageBase64`（`≤ 256 KiB`、最大 `2048×2048`）、`issuedAt` 与 `expiresAt`。二维码禁止加入 `home` 或持久缓存，仅在用户前台打开校园卡页时直接展示，由原生 `CardQrPage` 根据 `expiresAt` 定时自动刷新续期，退后台、离页或切换身份立即清除。

### 考试 `exam`

请求 `exam.list`（如 `{"term":"demo-term"}`），未公布的考场、座位或时间直接省略，不得根据上课时间臆测考试安排（见 [exam.list.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/exam.list.schema.json)）。

### 空教室 `classroom` 与多日预取 `classroom.prefetch`

先由 `classroom.buildings` 返回楼栋列表，再由 `classroom.available` 查询指定楼栋与日期的教室全天**分节占用列表 `sections`**（见 [classroom.available.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/classroom.available.schema.json)）：

```ts
import type { CapabilityFn } from "@elecon/sdk";

export const classroomBuildings: CapabilityFn<"classroom.buildings"> = async () => ({
  items: [{ buildingId: "demo-building", building: "示例教学楼" }],
});

export const classroomAvailable: CapabilityFn<"classroom.available"> = async (_ctx, params = {}) => ({
  date: params.date ?? "2026-11-30",
  timeZone: "Asia/Shanghai",
  legend: [
    { state: "free", label: "空闲" },
    { state: "course", label: "上课" },
    { state: "exam", label: "考试" },
    { state: "borrowed", label: "在借" },
    { state: "occupied", label: "占用" },
    { state: "unknown", label: "未知" },
  ],
  items: [
    {
      buildingId: "demo-building",
      building: "示例教学楼",
      roomId: "demo-room",
      room: "A-101",
      status: "partial",
      occupied: true,
      sections: [
        { index: 1, occupied: false, state: "free", label: "第1节", timeStart: "08:30", timeEnd: "09:15" },
        { index: 2, occupied: true, state: "course", label: "第2节", timeStart: "09:20", timeEnd: "10:05", reason: "上课占用" },
      ],
    },
  ],
});
```

- **全天分节建模预设（不建模午休/晚间空窗期）**：`classroom.available` 预设接入学校的教学安排按离散教学节次（`sections`，`index: 1..N`，最多 `24` 节）组织，宿主直接按脚本返回的节次数渲染分节状态色条并按连续空闲节次数排序，不再使用连续墙钟时间轴（`intervals`）或节次窗口筛选，亦不将课间、午休或晚间非课程时间渲染为空窗期。
- **跨校通用的 6 状态分节语义与主题校准图例**：每个 `sections[]` 可通过 `state` 标注标准分节状态 `free`（空闲）、`course`（上课，含调补课）、`exam`（考试）、`borrowed`（在借）、`occupied`（占用，通用兜底）、`unknown`（未知），并可通过顶层可选 `legend` 标注状态短名与来源补充说明；所有颜色完全由宿主主题在明/暗/高对比模式下统一校准（脚本不传颜色值）。
- **节次时间与非标准排课映射约定**：强烈建议脚本在每个 `sections[]` 元素中同时填写学校当地墙钟 `timeStart` / `timeEnd`（`HH:mm`，配顶层 IANA `timeZone`）与可选占用依据 `reason`，以便宿主高亮当前进行中的节次及供系统 `AppFunctions` 回答按时段查空教室请求。若未来个别学校采用非传统大节/预约时段制，脚本应将其当日固定可预约/教学时段按时间顺序映射为 `1..N` 节次并填入对应 `label` 与 `timeStart` / `timeEnd`；若源站仅能给出整间教室的粗粒度空闲状态而无任何时段划分，则省略 `sections`，仅返回顶层 `status` 与 `occupied`。

#### 可选空教室多日预取计划（`classroom.prefetch`）

当用户在本地设置启用预取且同包声明了 `classroom.prefetch`（`1.0`）时，宿主以最近一次明确查询结果作为种子传入 `{ target: "classroom.available", seed: { params, date, timeZone }, todayDate, days }`（`days` 为 `1..3`），脚本验证楼栋与筛选条件可安全复用后，返回至多 3 项未来日历日的完整参数 `{ target: "classroom.available", queries: [{ date, params }] }`（若条件无法复用则返回空 `queries: []`，详见 [params.classroom.prefetch.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.classroom.prefetch.schema.json) 与 [classroom.prefetch.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/classroom.prefetch.schema.json)）。

### 水电 `energy`、空调 `climate`、电话黄页 `directory` 与通用卡片 `generic`

- **水电 `energy`**：`energy.meters` 发现表具，`energy.usage` 返回读数、区间用量与剩余量（严格区分电量 `kWh` 与金额，见 [energy.usage.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/energy.usage.schema.json)）。
- **空调 `climate`**：`climate.devices` 可离线返回当前身份已绑定的设备及支持的命令集，`climate.status` 查询实时开关与温度；显式控制按钮通过 `climate.command` 单次触发（见 [交互与前台输入](interactions.md#_4-空调控制按钮-climate-command)）。
- **电话黄页 `directory`**：`directory.phones` 返回校内公开服务电话、分类、校区及可选核验日期 `verifiedDate` / 单条 `sourceUrl`（省略时回退顶层目录 `sourceUrl`，见 [directory.phones.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/directory.phones.schema.json) 与 [params.directory.phones.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.directory.phones.schema.json)）。无参基线响应默认 `search: "local"`，宿主直接对缓存目录做零 JS 本地实时筛选（包含运行时已拉取全量目录的场景）；若基线响应声明 `search: "script"`，宿主搜索框自动切换为显式提交模式，将 `{ query, category, page, size }` 发送给脚本并支持分页与运行时动态切回 `"local"`，点击号码拉起系统拨号盘。
- **通用信息 `generic`**：`generic.section` 渲染纯文本语义键值与二维简表（见 [generic.section.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/generic.section.schema.json)），在尚无专属领域模型时兜底使用。

---

## 3. 首页自动查询与离线保留期

`home` 仅可填写当前包已声明且 `cacheable: true` 的只读能力（最多 `32` 项，`ttlSeconds` 为 `30..86400` 秒，`params` JSON `≤ 4096` UTF-8 字节）：

```json
{
  "home": [
    { "capability": "grades.list", "params": { "term": "demo-term" }, "ttlSeconds": 900, "preload": false }
  ]
}
```

- **禁止加入 `home` 的能力**（即 `cacheable: false`）：`account.session`、`card.qr`、`classroom.prefetch`、`climate.command`、`faculty.reviews`、`faculty.review.submit`、`messages.*`、`page.action`、`query.controls`、`query.prefetch`。
- **离线保留期**：`schedule.week`、`grades.list`、`exam.list` 的标准缓存最长保留 **180 天**，其余可缓存能力保留 **7 天**（同时受分区条数与字节配额约束）。刷新失败时宿主保留原快照与原始获取时间并标记过期态。

## 4. 门户页面绑定（`pages`）与底部导航栏

包可通过 `pages` 声明具名页面入口（`template` 支持 `notice`、`schedule`、`grades`、`card`、`library`、`exam`、`classroom`、`energy`、`climate`、`generic`、`directory`、`faculty`、`messages`、`package`；其中 `template: "package"` 须附带同包 `asset` HTML 路径），宿主按业务 `template` 自动关联同校领域视图并对同模板原生领域页去重（`cards` 仅接受 `type` 与 `defaultVariant`，不含 `id` 或 `pageId` 字段）；设置 `"tab": true` 可推荐进入底部导航栏（默认最多取前 3 个脚本 tab，用户可在「设置 → 底部导航栏」自由增删排序）：

```json
{
  "pages": [
    { "id": "wallet", "title": "校园一卡通", "template": "card", "tab": true }
  ],
  "cards": [
    { "type": "card", "defaultVariant": "regular" }
  ]
}
```

## 5. 本机自建课程、`.ics` 日历导出与提醒

课表详情页右上角菜单及周总览空白节次格（两步点击 `+` 防误触）支持新增、编辑与删除多周循环或单日个人自建课程：
- 个人课程按当前 Profile 与学校持久保存在 `state/state.sqlite` 的独立 `personal_courses` 表中（支持按节次与多选教学周循环，或单日自定义时段），展示时在读取期与学校周课表动态叠加合成，绝不篡改学校课表快照，升级或切换脚本版本也不会丢失个人课程。
- 点击导出可将当前周或已缓存的整学期有效课程导出为符合 [RFC 5545](https://www.rfc-editor.org/rfc/rfc5545.html) 的 `.ics` 文件（内置 `timezone` 库离线转换 IANA 时区，可选附加提前 `0..1440` 分钟的 `VALARM` 提醒供系统日历应用触发）。
