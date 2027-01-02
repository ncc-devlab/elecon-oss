# 快速开始 · 校园通知

选一种起点。想看卡片效果，直接用浏览器。想编写和验证学校插件，从空目录创建项目。两条路线都可以用合成数据完成，无需学校账号或发布密钥。

## 在浏览器里试一张卡片

1. 打开[插件工作台](https://elecon.app/play/)，选择「校园通知」。
2. 在 `src/index.ts` 里把第一条标题改为「图书馆周六开放」，把下方参数改为 `{"size":1}`。
3. 点「运行」。预览应只显示这条通知。切换到「数据」看 `items` 数组，再到「日志」看参数与输出校验。
4. 把 `size` 改成 `0` 再运行。查看参数校验错误，然后点「重置」恢复示例。

工作台只演示 `notice.list` 和 `generic.section`。它不连接学校，也不读取客户端凭据。请只粘贴合成数据。「导出工程」下载的是源码 ZIP，解压后按工作台提示安装依赖。自己修改的代码请及时导出。

## 在本地创建插件

准备 Node.js 20 或更高版本和 npm。本手册使用 `1.0.0-rc` 工具链。确认 SDK 和 CLI 的该版本均已发布后，在**新建的空目录**中按顺序执行下列命令。已有项目请沿用它的锁文件和工具版本。

```bash
npm init -y
npm install --save-dev --save-exact @elecon/cli@1.0.0-rc @elecon/sdk@1.0.0-rc
npx elecon init --dir ./my-school --id school-demo --school-id demo --school-name "示例大学" --yes
```

保持当前工作目录。打开 `my-school`，从以下三个文件读起。

| 文件 | 先看什么 |
| --- | --- |
| `elecon.package.ts` | 学校、身份、允许访问的来源，以及 `notice.list` 指向的函数 |
| `src/notices.ts` | 将学校响应转换为 `{ items: [...] }` 的实现 |
| `tests/adapter.test.mjs` | 模拟学校响应，验证正常空列表和服务暂不可用 |

## 用离线测试确认结果

```bash
npx elecon schema notice.list --example --json
npx elecon verify ./my-school --json
```

第一条命令给出参数、返回值和示例。第二条会编译插件并运行测试。检查顶层 `ok` 是否为 `true`，再确认 `gates.tests.skipped` 为 `false`。脚手架的成功用例返回空列表，与浏览器示例的三条通知不同。

如果找不到项目，请回到包含 `my-school` 的目录。若提示版本不匹配，执行 `npx elecon doctor ./my-school --json` 核对 CLI 与 SDK 的版本和契约指纹。

## 接下来做什么

- **接入学校**　阅读[学校包开发指南](adapters-development.md)，先用离线响应验证解析，再明确必要的网络来源。
- **请 AI 协作**　把[协作指南](agent-workflow.md)里的任务模板和脱敏示例交给助手。
- **查看卡片或排错**　查阅[卡片模板](cards.md)和[调试指南](debugging.md)。需要安装时再阅读[签名与升级](package-signing.md)，由发布者处理签发。
