# 源码包签名与依赖

[返回目录](index.md) · 相关：[快速开始](quick-start.md)、[签名清单 Schema](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/signed-script-package.schema.json)

学校脚本统一交付为 `*.eleconpkg` 签名包，当前唯一容器格式为 `elecon-script/1`，业务清单固定 `sdkVersion = 1`。Ed25519 公钥绑定发布者身份，三段整数 `version` 决定同发布者升级顺序，用户审查后批准具体内容摘要 `digest`。

## 包结构与签名规范

```text
school.eleconpkg
├── package.json           原始 UTF-8 签名清单载荷 P（ZIP Store 无压缩）
├── signature.ed25519      64 字节原始 Ed25519 签名（ZIP Store 无压缩）
└── blobs/<sha256>         按文件原文字节 SHA-256 命名的内容寻址条目（Store 或 raw DEFLATE）
```

`package.json`（载荷 `P`）包含：
- `format`: 固定为 `"elecon-script/1"`
- `publicKey`: `{ "algorithm": "ed25519", "value": "<32 字节公钥的标准 Base64>" }`
- `manifest`: 规范化键序的业务清单对象
- `entry`: 入口 ESM 模块的包内逻辑路径（例如 `"dist/adapter.mjs"` 或 `"index.js"`）
- `files`: 按 `path` 字典序严格递增排列的完整文件表 `{ path, size, sha256 }[]`（包含入口模块、子模块、包内本地页面 HTML 及全部静态资产）

安装审查页展示的**内容摘要 `D`** 为 `SHA-256(P)`（64 位小写十六进制）；**发布者指纹**为 32 字节原始公钥的 `SHA-256`。Ed25519 签名的精确 71 字节待签输入（带域隔离前缀）为：

```text
UTF8("elecon.script-package/1:ed25519:sha256") || 0x00 || SHA-256(P)
```

容量上限：
- `package.json` 最多 `1 MiB`，`files` 最多 `1,024` 个逻辑路径；
- `entry` 入口源码最多 `32 MiB` 合法非空 UTF-8（不含 `\0`）；
- 单个资产文件最多 `64 MiB`（若 `pages[]` 声明 `template: "package"`，其 `asset` 主 HTML 文件须为 `1 B .. 256 KiB` 且不得与 `entry` 同路径）；
- 全部逻辑路径原始大小总和与 `.eleconpkg` 归档总大小各限 `256 MiB`。

## 展开式落盘布局与路径规则

客户端导入时先在私有暂存区 `nobackup/[profiles/<id>/]trusted-packages/work/import-<rand>/` 完成 ZIP 解包、Ed25519 验签、manifest 校验与全文件 SHA-256 核验；用户批准 `digest` 后，零拷贝原子发布至 `installed/` 目录：

```text
nobackup/[profiles/<id>/]trusted-packages/
├── work/                                  # 导入暂存、发布过渡与待回收旧版本目录（冷启动自动清扫）
└── installed/
    ├── <packageId>@<digest>.meta          # 64B 签名 + package.json 原文（恢复时复核 SHA-256 == digest）
    └── <packageId>@<digest>/              # 与 files[] 1:1 对应的只读包根目录（完整 64 位 hex digest）
        ├── dist/adapter.mjs
        └── assets/...
```

为确保同一份签名包在 Android、iOS/macOS（大小写不敏感 APFS）、Linux 与 Windows（NTFS）展开完全一致且无路径逃逸，打包器与宿主共同强制以下逻辑路径规则：
1. 路径长度 `1..255` 字节，使用单 `/` 分隔，每段仅允许 ASCII `[A-Za-z0-9._-]+`；
2. 每段**禁止以 `.` 开头或结尾**（排除 `.`、`..`、隐藏文件及 Windows 尾随点截断）；
3. 每段首个 `.` 之前的主名（忽略大小写）**不得命中 Windows 保留设备名**（`CON`、`PRN`、`AUX`、`NUL`、`COM1`–`COM9`、`LPT1`–`LPT9`）；
4. 同一包内全部路径按 ASCII 小写折叠后必须唯一，且任一文件路径不得成为另一文件的父目录前缀；
5. 打包输入与宿主读取全程拒绝符号链接（symlink）。

物理 1:1 展开后，包内 ESM 入口可直接使用 `./`、`../` 相对 `import` 加载已签入 `files[]` 的其他 `.mjs`/`.js` 模块，包内本地页面（`template: "package"`）也可直接以相对路径引用同包静态子资源。

## 随包交付只读资产与模型权重

通过 `--assets` 传入 JSON 映射文件（键为包内逻辑路径，值为相对于 `--root` 的源码文件路径），即可将词典、静态网页资源或模型权重随包签发。例如 `{"assets/labels.json": "data/labels.json"}`：

```js
const name = "assets/labels.json";
const { size, sha256 } = await elecon.assets.stat(name);
const bytes = await elecon.assets.readBytes(name); // 返回独立 Uint8Array，单次最多 1 MiB
const labels = await elecon.assets.readJSON(name); // 便捷读取并解析 JSON（亦有 readText(name)）
```

大文件使用 `elecon.assets.readBytes(path, { offset, length })` 分段按需读取：
- 单次读取最多 `1 MiB`，单次能力调用累计返回上限 `256 MiB`，每次 `stat` / `readBytes` 计入宿主调用预算；
- 权重数值编码（如小端 `float32`）、张量形状与推理逻辑由脚本用 `DataView` / `TypedArray` 自行解析，复杂计算在层间适度让出异步微任务即可保持良好取消响应。

完整示例见 [包内离线资产模板](https://github.com/ncc-devlab/elecon-oss/blob/main/templates/offline-assets/README.md)、[资产类型示例](https://github.com/ncc-devlab/elecon-oss/blob/main/contract/script-sdk/examples/assets.ts) 与 客户端 QuickJS 运行时验证。

## 生成密钥与签发命令

推荐将发布私钥统一存放在仓库之外（例如 `~/keys/elecon/`，目录权限 `0700`、私钥权限 `0600`），避免任何私钥文件进入项目目录。在仓库根目录可直接调用通用签名脚本 `scripts/sign-package.mjs`（默认 fail-closed，指定密钥不存在时拒绝静默生成随机密钥）：

```bash
# 1. 预生成密钥对与公开公钥 JSON（写入外部目录，0600 权限）
npx elecon sign keygen \
  --key ~/keys/elecon/demo.pem \
  --out ~/keys/elecon/demo.public.json

# 2. 按目录构建并签名现代 defineAdapter 项目
npx elecon sign build \
  --project ./school-scripts/my-school \
  --out-dir /tmp/my-school-dist \
  --key ~/keys/elecon/demo.pem

# 3. 签发单文件 manifest + source
npx elecon sign sign \
  --manifest docs/wiki/examples/hello/manifest.json \
  --source docs/wiki/examples/hello/index.js \
  --key ~/keys/elecon/demo.pem \
  --out /tmp/demo-1.0.0.eleconpkg

# 4. 查看私钥 PEM 或 OpenSSH ssh-ed25519 .pub 对应的标准公钥、指纹与 keyId
npx elecon sign pubkey ~/keys/elecon/demo.pem
npx elecon sign pubkey ~/.ssh/id_ed25519.pub

# 5. 核验包签名、公钥指纹、内容 digest 与文件清单
npx elecon sign inspect /tmp/demo-1.0.0.eleconpkg
```

- 也可通过环境变量 `ELECON_SCRIPT_KEY=<pem>` 指定密钥路径；底层 `npx elecon sign sign|prepare|assemble|keygen|inspect` 同样支持 `--root`、`--entry` 与 `--assets`。
- 日常开发也可使用 `npx elecon build --manifest ... --source ... --out ...`（优先使用 `ELECON_SCRIPT_KEY`，未指定时才在本地临时目录生成 `.elecon/keys/publisher.pem`）。
- **请妥善备份发布私钥**：`.elecon/keys/` 已列入 `.gitignore`，正式仓库严禁留存任何私钥文件。客户端在安装某 `packageId` 期间持久绑定其发布者公钥，原地升级不允许更换公钥或回滚版本（用户显式卸载后会释放该绑定，重新安装须再次审查批准）。源码包 Ed25519 签名与运行时业务接口 `elecon.signing`（P-256）完全独立。

### 可选：外部或硬件签名器离线签发

```bash
# 导出规范化载荷 P 与 71 字节待签消息 message.bin
npx elecon sign prepare \
  --manifest docs/wiki/examples/hello/manifest.json \
  --source docs/wiki/examples/hello/index.js \
  --public-key /tmp/demo.public-key.json \
  --out /tmp/demo.payload.json \
  --message /tmp/demo.message.bin

# 由外部签名器对 demo.message.bin 原始 71 字节执行标准 Ed25519（PureEdDSA，勿二次哈希或使用 Ed25519ph），
# 生成 64 字节裸签名 demo.signature.bin 后组装自验：
npx elecon sign assemble \
  --payload /tmp/demo.payload.json \
  --signature /tmp/demo.signature.bin \
  --root docs/wiki/examples/hello \
  --source docs/wiki/examples/hello/index.js \
  --out /tmp/demo-1.0.0.eleconpkg
```

## 版本升级与安装规则

| 操作 | 宿主校验规则 |
|---|---|
| 首次安装 | 绑定 `packageId → (schoolId, publicKey)`；前置依赖须已就绪；用户批准当前 `digest` |
| 常规升级 | 保持同一 `packageId`、`schoolId` 与 `publicKey`，`version` 严格递增（同版本同 `digest` 幂等，同版本异 `digest` 拒绝） |
| 卸载与重装 | 用户显式卸载后释放该 `packageId` 的发布者与版本绑定（启动时亦清理旧版遗留的孤立记录），重新导入按全新安装走完整审查流程；已安装扩展包的 `dependencies` 仍严格校验前置包公钥与版本区间 |
| Debug `upsert` | 仅在 Debug 构建生效，允许同版本替换源码迭代，但仍强制验签、核对已绑定公钥、学校与前置依赖 |

## 跨包前置依赖与具名会话引用

扩展包可在 manifest 顶层声明同校前置依赖（最多 16 项，禁止自依赖、重复或循环）：

```json
{
  "sdkVersion": 1,
  "dependencies": [
    {
      "packageId": "school.base",
      "publicKey": {
        "algorithm": "ed25519",
        "value": "<提供方 32 字节 Ed25519 公钥的标准 Base64>"
      },
      "minVersion": "1.0.0",
      "maxVersionExclusive": "2.0.0"
    }
  ]
}
```

前置包必须属于同一 `schoolId`、已启用、公钥匹配且满足 `minVersion <= version < maxVersionExclusive`。若前置包被禁用、卸载或升级到区间外版本，依赖包保留安装记录与启用开关，但宿主会阻止其执行并提示前置不可用，不会静默回退或越权登录。

在 `accounts[].sessions[].acquisition.requires` 中跨包派生会话时，直接引用已声明在 `dependencies` 中的 `packageId`（**不携带 `digest` 字段**）：

```json
{
  "packageId": "school.base",
  "accountId": "ids",
  "sessionId": "sso"
}
```

宿主按 `dependencies` 中的公钥与版本区间解析当前已批准安装的前置包，并在单次执行期内锁定其精确 `digest`；基础包在兼容版本区间内升级时，增强包无需仅为跟随新摘要而重新打包发布。注意：`dependencies` 不提供跨包 JS 模块 `import`，同校凭据寻址规则仍见 [登录与凭据](accounts.md)。

## 官方基础包与第三方扩展包的独立签名密钥

官方仓库与官方适配器仓仅签发并维护官方基础包；第三方或社区扩展包均在独立外部仓库通过 npm 安装的 `@elecon/cli` 以各自独立 Ed25519 私钥签发：

- **官方基础包（`elecon-adapters` 仓）**：由官方独立包发布私钥在受保护环境中签发，客户端内置官方包双公钥信任锚：
  - 日常主公钥指纹：`902753c394593ed65ee8bbea7d25e0cb603713e72b979b9b3dfce38ff08d7162`（`keyId: 902753c394593ed6`）；
  - 外置硬件恢复公钥指纹：`c6a7683b62998e714c30f829c433e7f2203788f5a4733c6512b04371005c350f`（`keyId: c6a7683b62998e71`）；
- **第三方 / 社区扩展包**：由各自作者使用独立私钥（严禁复用官方基础包密钥）通过通用签名脚本或 `@elecon/cli`（`npx elecon build --key <pem>`）构建签发，并通过 `dependencies` 锁定对应学段官方基础包的发布者公钥与兼容版本区间 `[1.0.0, 2.0.0)`，脱离官方目录自行流转并由用户在客户端本地导入审查。

```bash
# 在官方适配器仓使用通用签名脚本构建西电官方基础包（可指定任意外部密钥路径）
npm run sign -- --target xidian --key <path/to/publisher.pem>
```

在 CI 无私钥环境中，构建器自动校验已提交 `.eleconpkg` 签名与重建载荷一致。用户按「先安装对应学段基础包 → 再按需导入第三方/社区扩展包」的顺序导入即可。
