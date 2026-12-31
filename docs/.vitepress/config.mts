import { defineConfig } from "vitepress";

export default defineConfig({
  base: process.env.VITEPRESS_BASE || "/",
  lang: "zh-CN",
  title: "Elecon Docs",
  description: "Elecon 脚本 SDK、v1.0 能力契约与学校适配器开发文档",
  cleanUrls: true,
  lastUpdated: false,
  ignoreDeadLinks: false,
  head: [["meta", { name: "theme-color", content: "#2456a6" }]],
  themeConfig: {
    search: { provider: "local" },
    nav: [
      { text: "指南", link: "/guide/" },
      { text: "能力参考", link: "/reference/capabilities" },
      { text: "CLI 速查", link: "/reference/cli" },
      { text: "沙箱靶场", link: "https://sandbox.elecon.app" },
      { text: "适配器仓", link: "https://github.com/ncc-devlab/elecon-adapters" },
      { text: "官网", link: "https://elecon.app" },
    ],
    sidebar: [
      {
        text: "入门",
        collapsed: false,
        items: [
          { text: "文档导航", link: "/guide/" },
          { text: "快速开始", link: "/guide/quick-start" },
          { text: "学校包开发指南", link: "/guide/adapters-development" },
          { text: "用户动线与触发矩阵", link: "/guide/user-journey" },
        ],
      },
      {
        text: "核心开发",
        collapsed: false,
        items: [
          { text: "SDK 与宿主接口", link: "/guide/sdk-and-host" },
          { text: "能力选项与设置项", link: "/guide/capability-options" },
          { text: "登录与凭据", link: "/guide/accounts" },
          { text: "账号与具名会话", link: "/guide/account-sessions" },
          { text: "数据与缓存", link: "/guide/data" },
          { text: "WebView、HTML 与本地页", link: "/guide/browser" },
          { text: "卡片模板目录", link: "/guide/cards" },
          { text: "交互与前台输入", link: "/guide/interactions" },
        ],
      },
      {
        text: "工程与安全",
        collapsed: false,
        items: [
          { text: "源码包签名与依赖", link: "/guide/package-signing" },
          { text: "调试、验证与交付", link: "/guide/debugging" },
          { text: "安全模型与权限边界", link: "/guide/security" },
        ],
      },
      {
        text: "自动生成参考",
        collapsed: false,
        items: [
          { text: "40 项能力契约", link: "/reference/capabilities" },
          { text: "宿主错误码", link: "/reference/host-errors" },
          { text: "@elecon/cli 速查", link: "/reference/cli" },
        ],
      },
    ],
    socialLinks: [{ icon: "github", link: "https://github.com/ncc-devlab/elecon-oss" }],
    footer: {
      message: "Code MIT · Docs CC BY-NC-SA 4.0 · Elecon Brand Reserved",
    },
  },
});
