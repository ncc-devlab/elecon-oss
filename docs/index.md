---
layout: home

hero:
  name: Elecon Docs
  text: 面向校园服务的开放脚本契约与开发文档
  tagline: elecon-script/1 · sdkVersion = 1 · schemaVersion = "1.0"
  actions:
    - theme: brand
      text: 快速开始
      link: /guide/quick-start
    - theme: alt
      text: 40 项能力参考
      link: /reference/capabilities
    - theme: alt
      text: 官方适配器仓
      link: https://github.com/ncc-devlab/elecon-adapters

features:
  - title: 声明式安全与隐私双域
    details: 最小权限声明、精确出网白名单、Ed25519 签名验证与本地 HAR 脱敏工具，让学校协议适配透明可控。
  - title: 免真机沙箱靶场与预览
    details: 联动 sandbox.elecon.app 与 npx elecon preview --live，在浏览器中即时验证 HTML 解析、CAS 双会话与写操作幂等性。
  - title: AI 原生契约与 llms.txt
    details: 全部能力 Schema 与错误码单一事实源导出，内置 /llms.txt 与 /llms-full.txt 供开发助手直接检索。
  - title: 纯 JS 跨端运行边界
    details: 基于 QuickJS 与内置 elecon:html / elecon:net / elecon:crypto，一套适配器源码稳定运行于 Android、iOS 与桌面端。
---
