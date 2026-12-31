# 用户动线与触发逻辑

[返回目录](index.md) · [学校包开发指南](adapters-development.md) · [交互与前台输入](interactions.md)

页面展示、安装授权与实际脚本调用遵循独立的门控边界：**页面可以仅渲染本地快照；每次真正拉起 QuickJS 执行脚本前，宿主都会重新复核当前 Profile、学校身份、批准包 `digest`、权限范围与取消状态。**

## 1. 主交互与查询动线

```mermaid
flowchart TD
    Start["打开应用或原生快捷入口"] --> Profile["恢复当前 Profile 与 H/S 持久存储"]
    Profile --> Ready{"持久层就绪且已选学校与启用包?"}
    Ready -->|否| Setup["显式恢复存储 / 选择学校 / 审查并批准安装 .eleconpkg"]
    Setup --> Profile
    Ready -->|是| Home["渲染首页与已绑定页面入口"]
    Home --> Display["恢复本地可用快照（保留原始获取时间）"]
    Home --> Preload{"存在 preload=true 的首页只读能力?"}
    Preload -->|是| Read["按固定来源发起无交互只读查询"]
    Preload -->|否| Wait["等待用户操作"]
    Display --> Open["用户进入二级功能页"]
    Open --> Kind{"页面类型"}
    Kind -->|标准可缓存查询页| Cache{"当前参数已有本地快照?"}
    Cache -->|有| Show["立即展示本地快照"]
    Show --> TTL{"已过 TTL 且允许前台静默刷新?"}
    TTL -->|是| Silent["发起无交互只读刷新"]
    TTL -->|否| Wait
    Cache -->|无| Rule{"该页允许首次进入自动只读加载?"}
    Rule -->|是| Read
    Rule -->|否或缺前置条件| Wait
    Kind -->|教师详情且声明评价阅读| Reviews["按搜索来源读取当前教师评价"]
    Kind -->|签到页或写操作入口| Wait
    Wait --> Edit["用户编辑筛选条件或表单草稿"]
    Edit --> Metadata["按需调用 query.controls 加载级联/延迟选项（不提交业务）"]
    Metadata --> Click{"用户点击动作"}
    Click -->|查询 / 刷新 / 翻页| Read
    Click -->|登录账号| Login["进入声明账号的显式登录流"]
    Click -->|签到 / 投稿 / 空调控制 / 发消息| Command["捕获参数快照并执行单次主动请求"]
    Read --> Gate["宿主复核 Profile、学校、来源 digest、预算与前后台状态"]
    Silent --> Gate
    Reviews --> Gate
    Command --> Gate
    Gate --> Run["后台新建 QuickJS 执行学校处理器"]
    Run --> Valid{"调用未取消且展示身份未变?"}
    Valid -->|是| Publish["校验契约 Schema，按能力策略提交数据并更新 UI"]
    Valid -->|否| Stop["丢弃迟到结果；写操作结果未知时锁定提示，绝不自动重发"]
    Login --> Wait
```

## 2. 动作触发与禁止边界矩阵

| 用户事件或系统时机 | 允许触发的行为 | 明确禁止的行为 |
|---|---|---|
| 导入或升级 `.eleconpkg` | 暂存验签、全文件 SHA-256 核验、审查权限后原子展开并绑定公钥/`digest` | 安装期执行任何脚本源码；未批准新 `digest` 自动继承执行权 |
| 渲染首页或调整看板卡片 | 读取本地缓存快照；符合 `home` 声明时发起只读预加载 | 弹登录框、扫码、拍照、发送控制命令、消息发送或评价投稿 |
| 打开普通二级查询页 | 恢复同身份同来源快照；按页面规则发起首次只读加载或过期静默刷新 | 进入页面即执行任何写命令或跨包回退到未绑定来源 |
| 编辑筛选条件表单 | 调用同包 `query.controls` 获取级联/延迟字段选项并保存本地草稿 | 用户点击提交按钮前提前触发目标领域查询 |
| 点击账号登录 / 退出 | 先持久清空同校业务与表单缓存，再执行对应账号/会话登录或退出 | 登录成功后自动补发此前的签到、投稿、控制或聊天发送请求 |
| 包内本地页面触发动作提交 | 用户手势触发 `window.eleconPage.invoke` 调用同包 `page.action`，按需采集输入并单次提交 | 首页预加载写操作、超时后自动重放提交 |
| 打开教师详情 / 翻页 / 投稿 | 同搜索来源调用 `faculty.reviews`；点击提交调用 `faculty.review.submit`（同内容重试复用幂等键） | 将 `pending` 视作 `published`；评价持久进入首页缓存；`unknown` 自动重发 |
| 点击空调控制 / 消息发送 | 单次调用 `climate.command`（脚本内有限只读核实后宿主单次刷新 `climate.status`）或 `messages.send`，凭明确状态核验更新展示 | 重发控制命令；仅凭 HTTP 200 假定设备已生效或消息已落库 |
| 应用从后台切回前台 | 普通页保留同展示身份的已渲染数据与草稿，按 TTL 重新评估是否新建只读刷新 | 续跑后台取消前的旧 Promise、自动重发写命令、自动重刷教师评价 |
| 校园卡二维码前台自动续期 | 原生 `CardQrPage` 在仍处于前台时依据 `expiresAt` 定时新建 QuickJS 调用 `card.qr` | 离页或退后台后继续刷新、将二维码落盘缓存或夹带写操作 |
| 用户开启前台 / Android 后台只读预取 | 在 `H / S` 持久存储、当前 Profile 与有效具名会话就绪时，按 `query.prefetch` / `classroom.prefetch` 执行有界只读计划 | 静默自动提交保存密码、弹出网页验证码/MFA 或夹带任何写操作 |

## 3. 会话核验与人工网页验证动线

```mermaid
flowchart TD
    Request["业务查询或显式动作声明 requiredSessions"] --> Verify["展开同包/跨包会话依赖图并核验"]
    Verify --> Available{"目标会话有效或可无交互 exchange 换票?"}
    Available -->|是| Business["继续执行当前业务调用"]
    Available -->|否| Need["精确返回缺失的根账号或目标具名会话入口"]
    Need --> User["用户主动点击登录"]
    User --> Clear["递增数据代际并持久清理同校业务与表单缓存"]
    Clear --> Clean{"缓存清理落盘成功?"}
    Clean -->|否| End["中止登录并提示存储错误"]
    Clean -->|是| Account["运行声明的账号/会话获取处理器"]
    Account --> Method{"认证路径"}
    Method -->|原生密码框| Password["获取当次密码尝试并提交源站"]
    Method -->|官方网页登录 / 验证码 / MFA| Web["elecon.browser.interact"]
    Web --> UserWeb["限定主文档 origin 注入与只读 until 轮询；用户操作页面"]
    UserWeb --> Outcome{"网页交互结束状态"}
    Outcome -->|completed 或允许核验的 closed| Destroy["销毁 WebView 并返回待核验材料"]
    Outcome -->|timedOut 或取消| End
    Destroy --> Server["向目标服务端独立核验会话有效性与主体 ID"]
    Password --> Server
    Server --> Success{"核验结论"}
    Success -->|仅完成上游根账号| Prerequisite["保存根凭据，提示继续连接目标子账号"]
    Success -->|目标会话已核验通过| Save["持久化凭据与认证元数据"]
    Success -->|核验失败| End
    Save --> Back["返回原功能页，由用户决定下一步查询或操作"]
    Prerequisite --> Back
```

## 4. 前后台切换与展示身份失效

```mermaid
flowchart TD
    Visible["功能页处于前台"] --> Event{"生命周期或身份事件"}
    Event -->|应用切入后台| Cancel["取消普通在途调用、排队请求与前台预约（browser.interact 保留至原期限）"]
    Cancel --> Keep["普通查询页保留当前已验证视图与筛选草稿"]
    Keep --> Resume["应用回到前台"]
    Resume --> Same{"展示身份（Profile/学校/身份代际/来源/语言）未变?"}
    Same -->|否| Revoke["立即清空旧视图并丢弃迟到结果"]
    Same -->|是| Policy{"页面数据策略"}
    Policy -->|标准可缓存只读页| Fresh{"本地快照是否已过 TTL?"}
    Fresh -->|否| Keep
    Fresh -->|是且允许自动刷新| Refresh["发起新的无交互只读调用"]
    Refresh --> Result{"刷新结果"}
    Result -->|成功| New["更新视图与新获取时间"]
    Result -->|失败| Old["保留原快照与原时间，展示过期/需登录提示"]
    Policy -->|教师评价与投稿草稿| Retain["保留当前列表与草稿，不自动重拉或重提"]
    Policy -->|签到 / 二维码 / 消息 / 网页| Special["执行各自专属保活、清除或重连规则"]
    Event -->|切换 Profile / 换号 / 升级或卸载包| Revoke
    Event -->|进程冷启动| Cold["从 H/S 凭据库与 state.sqlite/cache.sqlite 恢复静态状态"]
```
