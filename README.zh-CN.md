<p align="center">
  <img src="./.github/assets/readme/hero-zh.svg" alt="Lumi — JSON 驱动的 React 后台框架，为 AI 开发而生" width="100%" />
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@duxweb/lumi"><img src="https://img.shields.io/npm/v/%40duxweb%2Flumi?color=18181b" alt="npm 版本" /></a>
  <a href="https://github.com/duxweb/lumi/actions/workflows/ci.yml"><img src="https://github.com/duxweb/lumi/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-18181b" alt="MIT 许可证" /></a>
</p>

<p align="center">
  <a href="https://duxweb.github.io/lumi/">官网</a> ·
  <a href="https://duxweb.github.io/lumi/guide/">使用文档</a> ·
  <a href="https://duxweb.github.io/lumi/demo/">在线演示</a> ·
  <a href="https://duxweb.github.io/lumi/playground/">Playground</a>
</p>

<p align="center"><a href="./README.md">English</a> · <strong>简体中文</strong></p>

---

## 真实运行预览

<a href="https://duxweb.github.io/lumi/demo/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./.github/assets/readme/dashboard-zh-CN-dark.png" />
    <img src="./.github/assets/readme/dashboard-zh-CN-light.png" alt="Lumi Admin 运营概览（明暗双主题）：导航菜单、指标卡片、趋势图与订单状态" width="100%" />
  </picture>
</a>

<p align="center">真实运行的 Lumi Admin，采用统一的明暗表面层级。<a href="https://duxweb.github.io/lumi/demo/">打开在线演示</a>即可体验，无需登录，演示数据保存在浏览器中。</p>

---

## Lumi 是什么 & 核心机制

**Lumi** 是直接构建于原生 [json-render](https://json-render.dev) 之上的 React 后台前端框架。后端通过 JSON/HTTP 下发页面、菜单与数据，Lumi 提供组件库、应用服务与完整的 Admin 外壳；开发者与 AI 编码 Agent 共用同一套 Zod 组件 Catalog 与校验规则。

你可以直接引入 **预构建 Admin 基座**（`dist/base/`），零前端构建即可下发 JSON 页面；也可以按层引入 npm 包到自己的 React 项目。

### 核心能力

- **原生 `json-render` 协议。** 直接沿用上游 Spec、Catalog、Registry 与 StateStore，不做二次协议转译；统一的 `LumiUI` + `LumiAdmin` Zod Catalog 同时驱动运行时校验与无 React 依赖的 `/catalog` 服务端/CLI 工具链。
- **4.8 MB 精简预构建基座。** `dist/base/` 体积从 **10.7 MB → 4.8 MB**：图标合集从 **6.0 MB → 134 KB**，`LumiMarkdown`、`LumiImportDialog`、`LumiDesigner`、`LumiKanban`、`LumiScheduleCalendar`、`LumiSkuEditor`、`LumiArticle` 等重型模块全面按需懒加载并内置可重试分块错误边界。
- **高性能作用域权限与外壳隔离。** `WeakMap` 缓存 `$can` 权限判定，配合作用域化 `useSpecAccess` 消除深层 JSON Spec 重复计算；`useShellChrome` 将静态外壳与侧栏搜索输入隔离，避免无效重渲染。
- **AI UI Bridge 与 Agent 工具链。** 内置 `ui_snapshot` 页面快照、Portal 浮层控制、精确 `id` 定位、表格 `rowId` 行操作触发、堆叠式 `registerState` 与 `lumi:data-mutated` 自动刷新；配套 `lumi-check` CLI 供编码 Agent 查询目录与离线校验。
- **克制统一的界面工艺。** 统一的明暗表面色阶（`--lumi-surface-workspace`）、48px 对齐外壳顶栏、`LumiSelect` 多语言空态/加载态、`LumiCascader` 空态与失效值清理、`LumiEmpty`、带离开拦截的路由抽屉与表单，以及可选 VChart 图表。

---

## 架构与渲染管线

<p align="center">
  <img src="./.github/assets/readme/pipeline.svg" alt="Lumi 运行时与 AI 编排管线：从 JSON Spec 到 Zod Catalog、Admin 运行时与 AI UI Bridge" width="100%" />
</p>

---

## 快速开始

### 方式一：直接使用预构建 Admin 基座（免构建）

在后端 HTML 模板中引入两行资源，无需安装 Node.js 或前端打包工具：

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@duxweb/lumi-admin@0.1.0/dist/base/lumi-admin.css"
/>
<div id="app"></div>
<script
  type="module"
  src="https://cdn.jsdelivr.net/npm/@duxweb/lumi-admin@0.1.0/dist/base/lumi-admin.js"
  data-config="/config.json"
></script>
```

> 国内访问 jsDelivr 较慢时，将两处 `https://cdn.jsdelivr.net/npm/` 替换为 [Zstatic](https://s4.zstatic.net) 的 `https://s4.zstatic.net/npm/`。内网或离线环境可下载包并自托管 `dist/base/`，见[部署指南](https://duxweb.github.io/lumi/guide/deployment/)。

`config.json` 配置后端地址与 `manifest.json`，Manifest 定义菜单与路由，每个路由加载 JSON 页面 Spec 或原生 ES 扩展模块。详见[完整入门指南](https://duxweb.github.io/lumi/guide/getting-started/)、[数据接口约定](https://duxweb.github.io/lumi/guide/backend/)与[基座示例](./examples/base-admin/)。

### 方式二：创建 React 项目

准备 Node.js 22.12+ 与 pnpm：

```sh
pnpm create @duxweb/lumi my-app --pm pnpm
cd my-app
pnpm dev
```

脚手架默认包含 Lumi 服务、Lumi UI、原生 Spec、共享 Catalog 与 Lumi AI skill；需要完整后台外壳时安装 `@duxweb/lumi-admin`。

### 一份最小 JSON 页面 Spec

保存为 `page.json`，卡片从原生状态读取标题，点击按钮触发 `setState`：

```json
{
  "state": { "title": "你好，Lumi" },
  "root": "home",
  "elements": {
    "home": {
      "type": "Card",
      "props": { "title": { "$state": "/title" } },
      "children": ["button"]
    },
    "button": {
      "type": "Button",
      "props": { "label": "更新标题" },
      "on": {
        "press": {
          "action": "setState",
          "params": { "statePath": "/title", "value": "标题已通过 JSON 更新" }
        }
      },
      "children": []
    }
  }
}
```

### 使用 `lumi-check` 与 AI 协作开发

先查组件目录，再查看组件属性的 JSON Schema，最后使用与运行时完全一致的 Catalog 校验页面：

```sh
pnpm dlx @duxweb/lumi-check catalog
pnpm dlx @duxweb/lumi-check describe Card
pnpm dlx @duxweb/lumi-check page.json
```

自定义组件与动作可传入 `--catalog ./catalog.mjs`。脚手架内置 [Lumi skill](./packages/create/ai/SKILL.md) 供编码 Agent 直接调用。

---

## 包与分层

| 包 | 职责 | 核心导出 |
| --- | --- | --- |
| [`@duxweb/lumi`](https://www.npmjs.com/package/@duxweb/lumi) | 应用服务、Hooks 与 Provider、Spec 加载器、`$can` 缓存与校验 | `LumiProvider`, `LumiSpecPage`, `useSpecAccess`, `/catalog` |
| [`@duxweb/lumi-ui`](https://www.npmjs.com/package/@duxweb/lumi-ui) | 自研 React 组件、原生 UI Registry、编译 CSS、懒加载 Markdown 与图表 | `uiRegistry`, `LumiSelect`, `LumiEmpty`, `/catalog`, `/charts` |
| [`@duxweb/lumi-admin`](https://www.npmjs.com/package/@duxweb/lumi-admin) | 后台外壳、路由、页面范式、AI UI Bridge 与 4.8 MB 预构建基座 | `createAdmin`, `mountAdmin`, `adminCatalog`, `dist/base/` |
| [`@duxweb/lumi-check`](https://www.npmjs.com/package/@duxweb/lumi-check) | 无 React 依赖的 Catalog 查询与 Spec 校验 CLI / 库 | `lumi-check`, `getCatalog`, `describeComponent` |
| [`@duxweb/create-lumi`](https://www.npmjs.com/package/@duxweb/create-lumi) | React 项目脚手架，内置共享 Catalog 与 Lumi AI skill | `pnpm create @duxweb/lumi` |

> 各包的 `/catalog` 子路径完全框架无关，可在未安装 React 的 Node.js 环境中用于 CLI 工具和服务端校验。

---

## 文档与资源

| 入口 | 内容 |
| --- | --- |
| [使用文档](https://duxweb.github.io/lumi/guide/) | 安装、后端接口、项目配置与部署 |
| [组件目录](https://duxweb.github.io/lumi/components/) | 属性、事件、插槽与可交互组件预览 |
| [Playground](https://duxweb.github.io/lumi/playground/) | 编辑、校验、渲染与分享原生 JSON Spec |
| [在线演示](https://duxweb.github.io/lumi/demo/) | 完整后台，数据保存在浏览器中 |
| [示例项目](./examples/) | 预构建基座（`base-admin`）、编译宿主（`foundation-admin`）与 React 示例 |
| [性能与架构复核](./docs/core-review.zh-CN.md) | 本机基准、产物体积优化与安全复核记录 |

### AI Agent Skill

一键安装 Lumi Skill（支持 Claude Code、Cursor、Codex、Antigravity 等）：

```sh
npx skills add duxweb/lumi --skill lumi
```

### 本地 Monorepo 开发

需要 Node.js 22.12+ 与 pnpm 9.15.4：

```sh
git clone https://github.com/duxweb/lumi.git
cd lumi
pnpm install
pnpm site:dev
```

本地站点地址为 `http://127.0.0.1:5179`。包职责、端到端测试与发布检查见[贡献指南](./CONTRIBUTING.md)和[架构方案](./plan/README.md)。

## 许可证

[MIT](./LICENSE) · DuxWeb
