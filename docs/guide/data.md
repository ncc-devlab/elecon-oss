# 数据与缓存

[返回目录](index.md) · 相关：[SDK 类型声明](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/types.d.ts)

宿主为每个 Profile 提供统一的 SQLite（WAL）存储所有者，按数据生命周期物理拆分为**持久状态库 `state.sqlite`** 与**可再生缓存库 `cache.sqlite`**，并与凭据库（`H / S`）严格隔离。

## 1. 标准查询缓存与私有数据集声明

课表、成绩、通知等可缓存标准能力返回契约 JSON 后由宿主按 [script-capabilities.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-capabilities.json) 中的默认 `defaultTtlSeconds` 与 `defaultPreload` 自动落库缓存（无需额外配置；仅当需要覆盖默认 TTL、预加载开关或默认请求参数时才在 `home` 或 `@elecon/sdk` 能力的 `cache: { ttlSeconds, preload, params }` 中声明），并通过 `datasets`（`defineDataset`）声明脚本私有数据集：

```json
{
  "sdkVersion": 1,
  "home": [
    { "capability": "schedule.week", "ttlSeconds": 300, "preload": false }
  ],
  "datasets": [
    {
      "id": "preferences",
      "kind": "storage",
      "version": 1,
      "ttlSeconds": null,
      "maxEntries": 32,
      "maxBytes": 65536
    },
    {
      "id": "directory-index",
      "kind": "cache",
      "version": 1,
      "ttlSeconds": 3600,
      "maxEntries": 64,
      "maxBytes": 262144
    }
  ]
}
```

容量与格式约束：
- 每个包最多声明 `16` 个数据集；每个数据集 `maxEntries` 为 `1..128`、`maxBytes` 为 `1 KiB..1 MiB`；`@elecon/sdk` 的 `defineDataset` 要求显式传入 `kind: "storage" | "cache"`（不设隐式默认值）：`kind: "cache"` 的 `ttlSeconds` 为 `30..86400` 秒，`kind: "storage"` 的 `ttlSeconds` 固定为 `null`。
- 单条记录值最多 `64 KiB`、JSON 嵌套深度最多 `32`（支持对象、数组、字符串、有限数值、布尔值与 `null`）；键名匹配 `1..128` 位 `[A-Za-z0-9._-]`；单次能力调用最多变更 `128` 个键。
- 只读能力可通过 `dataAccess: ["preferences"]` 声明实际访问的数据集列表（`[]` 表示不访问任何数据集，省略则保守锁定本包全部数据集），不相交的数据集调用可并发执行。

## 2. 脚本存储与缓存对象 API

使用语义明确的 `elecon.storage.open(id)` 与 `elecon.cache.open(id)`（或直接调用 `defineDataset` 返回句柄上统一的 `(ctx, ...)` 方法，如 `prefsDataset.get(ctx, key)` / `prefsDataset.set(ctx, key, value)`）：

```js
const prefs = elecon.storage.open("preferences");
await prefs.set("room", { building: "A", number: "101" });
const savedRoom = await prefs.get("room");

const directory = elecon.cache.open("directory-index");
const buildings = await directory.getOrLoad(
  "buildings",
  async () => {
    const response = await fetch("https://campus.example.edu/api/buildings");
    if (!response.ok) throw elecon.errors.unavailable();
    return await response.json();
  },
  { ttlSeconds: 300 }
);

// 动态缩短本次标准能力结果的缓存有效期（30 秒至 manifest 批准上限之间）
await elecon.query.cache.configure({ ttlSeconds: 60 });
```

| 维度 | `elecon.storage.open(id)`（`kind: "storage"`） | `elecon.cache.open(id)`（`kind: "cache"`） |
|---|---|---|
| 物理落盘位置 | `state/state.sqlite`（随系统备份白名单保留） | `nobackup/cache.sqlite`（排除系统备份，损坏自动重建） |
| 作用域与升级保留 | 绑定 `Profile + 学校身份 + packageId + dataset + version`（跨语言共享，同 `version` 升级包后继续保留） | 绑定 `Profile + 学校身份 + packageId + digest + 语言 + dataset + version`（包升级后旧 `digest` 自动回收） |
| 满额行为 | 达到条数或字节上限时抛 `data_limit` 拒绝写入，绝不静默淘汰用户配置 | `set` / `getOrLoad` 超限时按最早写入顺序自动淘汰本数据集旧条目 |
| 提交边界 | `set` / `delete` 随本次能力成功输出一并提交；`save(key, value)` / `remove(key)` **立即独立提交**（即使后续取消或报错也不回滚） | `set` / `delete` / `getOrLoad` 均在本次能力输出通过校验且身份未变时随结果原子提交 |

常用方法与错误码：
- `get(key)` 返回值或 `null`；`entry(key)` 返回 `{ key, value, fetchedAt, freshUntil }` 或 `null`（可区分显式存储的 JSON `null` 与未命中）；`list({ prefix?, afterKey?, limit? })` 按字典序分页返回最多 64 条有效记录。
- 同一调用内若已对某键调用暂存 `set`/`delete`，再对该键调用立即提交 `save`/`remove` 会抛 `data_conflict`。其他常见错误码：`data_not_declared`、`data_invalid_request`、`data_limit`、`data_unavailable`、`data_persist_failed`。完整类型示例见 [data.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/examples/data.ts) 与 [editable-storage.ts](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/examples/editable-storage.ts)。

## 3. 原生可编辑脚本设置项（`settings.fields`）

包可通过 `settings.fields` 将 `kind: "storage"` 数据集中的指定键暴露到客户端「设置」页的原生编辑器（最多 32 项短文本，默认单项 `≤ 1024` UTF-8 字节），脚本、包内本地页面（`window.eleconPage.storage`）与原生设置页共享同一条记录及乐观并发修订号：

```json
{
  "settings": {
    "fields": [
      {
        "id": "displayName",
        "dataset": "preferences",
        "key": "displayName",
        "kind": "text",
        "label": { "zh": "显示名称", "en": "Display name" },
        "description": { "zh": "在本包页面中显示。", "en": "Shown on this package's pages." },
        "maxBytes": 128
      }
    ]
  }
}
```

原生设置页保存空字符串会删除该键记录；脚本显式保存 JSON `null` 则保留键值为 `null`。

## 4. 存储分层、备份白名单与容错语义

依据 ，应用支持目录按安全与体积边界划分为三层：
1. **`credentials/`（严格排除备份）**：仅存放凭据库单文件 `store.enc`（`H` 档）或 `store.json`（`S` 档）。
2. **`state/`（显式系统备份白名单）**：仅包含 `state.sqlite`（承载个人自建课程独立表 `personal_courses`、查询表单草稿、消息归档表与账号头，以及脚本 `elecon.storage` 与设置项）、`profiles.json`、`session.json`、`trusted-scripts.json`、`theme_prefs.json`、`navigation/` 与 `home-layout/`。若 `state.sqlite` 损坏无法打开，宿主将其整组隔离重命名为 `state.sqlite.corrupt-<timestamp>`（最多保留最新 3 份快照）后再初始化新库；若遇到更高 `user_version`（`data_repository_version_unsupported`）或并发锁冲突（`data_repository_locked`），直接拒绝打开而绝不覆盖原文件。
3. **`nobackup/`（严格排除备份）**：存放 `cache.sqlite`（标准能力查询缓存、课表/空教室投影、`elecon.cache` 及补齐任务进度）、`trusted-packages/`（展开的脚本包目录）与会话期临时状态。`cache.sqlite` 损坏或版本不符时自动重建，不影响用户持久状态与凭据库。

配额与淘汰：
- 标准查询缓存按「批准来源 + 能力 + 语言」分区，每分区最多 `64` 条、`4 MiB`（单条 `≤ 512 KiB`），同能力内投机预取快照优先淘汰；离线最长保留期由能力策略决定（`schedule.week`、`grades.list`、`exam.list` 最长保留 **180 天**，其余可缓存能力保留 **7 天**）。
- 每个 Profile 另设 `64 MiB` 逻辑字节上限与 `4096` 条普通记录保护上限。包升级或卸载后，旧来源的标准快照、私有缓存与补齐任务自动异步回收（仅禁用包时保留当前数据）。

## 5. 有界只读预取计划

用户在设置中主动开启只读数据准备后，宿主按两类独立规划能力执行有界预取（绝不自动提交密码、触发网页交互或发起写操作）：

- **学期与周分片预取（`query.prefetch`，`1.0`）**：面向已声明可缓存的 `schedule.week`、`grades.list`、`exam.list`。宿主传入 `{ target, seed, maxQueries, cursor? }`，脚本返回稳定 `planId`、最多 `24` 项分片 `{ id, params, identity }` 及可选续片游标 `nextCursor`（详见 [params.query.prefetch.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/params.query.prefetch.schema.json) 与 [query.prefetch.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/query.prefetch.schema.json)）。前台与 Android 系统后台任务共享每 24 小时 `20` 次能力调用 / `80` 次 HTTP 请求预算；Android 后台任务另要求用户显式开启后台开关、已具备有效具名会话及 `H / S` 持久存储。
- **空教室多日预取（`classroom.prefetch`，`1.0`）**：面向已声明可缓存的 `classroom.available`，根据最近一次明确查询种子规划未来 1–3 日的完整查询参数（详见 [卡片模板目录](cards.md#可选空教室多日预取计划-classroom-prefetch) 与 [classroom.prefetch.schema.json](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/schema/classroom.prefetch.schema.json)）。

## 6. 导出已缓存标准数据（Android）

Android「设置 → 导出已缓存数据」允许用户将当前 Profile、学校及已批准来源的现有标准缓存快照导出为 `elecon.cached-data`（版本 `1`）JSON 文件（最多 64 条、`8 MiB`，纯本地读取不触发网络补齐；个人课表亦可独立导出 `.ics` 日历文件）。宿主在系统文档选择器返回后二次复核当前账号与来源有效性，导出内容不包含任何密码、Cookie、密钥或消息发送队列。
