# elecon-oss

Elecon 官方开源框架层：承载公开能力契约与 TypeScript 类型声明、适配器脚手架模板、内置标准库（`elecon:html` / `elecon:net` / `elecon:crypto`）与开发者 Wiki。

从 [Releases](https://github.com/ncc-devlab/elecon-oss/releases/latest) 下载电枢客户端和 SHA-256 校验文件。[按平台选择安装包](https://elecon.app/#download)。GitHub 自动生成的 Source code 压缩包仅包含本仓库的公开框架。

- **文档主站（Cloudflare）**：<https://docs.elecon.app>
- **文档镜像（GitHub Pages）**：<https://ncc-devlab.github.io/elecon-oss/>
- **GitHub Wiki**：<https://github.com/ncc-devlab/elecon-oss/wiki>
- **AI 上下文索引**：<https://docs.elecon.app/llms.txt> · <https://docs.elecon.app/llms-full.txt>
- **模拟高校靶场**：<https://sandbox.elecon.app>
- **官方开源适配器仓**：<https://github.com/ncc-devlab/elecon-adapters>
- **npm 包**：`@elecon/sdk@1.0.0-rc` · `@elecon/cli@1.0.0-rc`

## 目录结构

| 目录 | 说明 |
|---|---|
| `contract/` | `elecon-script/1` 包清单 Schema、43 项能力策略与 JSON Schema、宿主错误码及 `@elecon/sdk` TypeScript 声明与示例 |
| `templates/` | 官方适配器起步模板（`standard-js` / `http` / `browser` / `localized` / `attendance` / `offline-assets` / `tunnel-account`） |
| `stdlib/` | 内置 `elecon:html` / `elecon:net` / `elecon:crypto` 标准库源码、测试与第三方许可证说明 |
| `docs/` | VitePress 开发者 Wiki 与自动生成的参考文档（含 `llms.txt` 与 `_headers` 安全头） |

## 本地预览文档站

```bash
npm ci
npm run docs:dev            # 开发热重载
npm run docs:build          # 根路径构建（/）
npm run docs:build:gh-pages # GitHub Pages 子路径构建（/elecon-oss/）
```

## 开源协议与品牌说明

- **代码、契约与模板**：[MIT License](./LICENSE)
- **文档（`docs/`）**：[CC BY-NC-SA 4.0](./LICENSE-DOCS)
- **品牌保留**：`Elecon` 名称、Logo 及 `elecon.app` 官方标识不随开源许可授权。

> 本仓库与 <https://docs.elecon.app> 均由上游私有主仓 CI 自动发布（当前导出基线：`df8484e87f73` · SDK `1.0.0-rc`），本仓库不持有任何部署密钥。如需提交 SDK / 文档 Issue 或参与讨论，欢迎在本仓提 Issue；具体学校适配器 PR 请前往 [ncc-devlab/elecon-adapters](https://github.com/ncc-devlab/elecon-adapters)。
