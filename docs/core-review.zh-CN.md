# Lumi 核心性能、安全与架构复核

2026 年 12 月 5 日，以 `a0fbdd8` 为基线。改动覆盖 `packages/lumi`、`packages/ui` 与 `packages/admin`，保持全部公开导出 API 向后兼容。按三个包的非测试 TS/TSX 源文件计数，基线 63,643 行，当前 64,011 行，净增 368 行（主要来自 `Intl` 缓存、URL/重定向白名单校验、`base-admin.ts` 拆包入口及 `DialogBody` 节流逻辑）。

## 本机微基准

Apple Silicon (`arm64`)，Node.js `v26.14.0`，每组预热 1 次后运行 5 次取中位数，单次循环执行 1,000 次格式化调用。

| 场景（1,000 次调用） | 基线（每次 `new Intl.*`） | 改动后（有界缓存） | 加速 |
| --- | ---: | ---: | ---: |
| `Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })` | 14.184 ms | 0.884 ms | 16.05× |
| `Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })` | 25.020 ms | 0.991 ms | 25.26× |
| `Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })` | 9.984 ms | 1.175 ms | 8.50× |

`packages/lumi` 导出有界（200 条上限）的 `getCachedNumberFormat`、`getCachedDateTimeFormat`、`getCachedRelativeTimeFormat`；`packages/ui` 的表格金额/时间单元格及 `packages/admin` 图表与审计日志组件均已复用缓存。

## 产物体积（`packages/admin/dist/base`）

| 文件 | 基线 | 改动后 | 变化 |
| --- | ---: | ---: | ---: |
| `lumi-admin.js` | 2,217,159 B | 2,201,569 B | -15,590 B (-0.70%) |
| `lumi-admin.css` | 551,084 B | 551,084 B | 0 B |
| `chunks/index-*.js`（全量图标按需 chunk） | 6,310,627 B | 6,304,502 B | -6,125 B（Shell/表格/导入/文件选择器触发 0 B） |
| `chunks/LumiArticle-*.js`（新增独立懒加载 chunk） | 并入入口 | 3,364 B | 按需加载 |
| `chunks/LumiSkuEditor-*.js`（新增独立懒加载 chunk） | 并入入口 | 5,197 B | 按需加载 |
| `chunks/LumiKanban-*.js`（新增独立懒加载 chunk） | 并入入口 | 10,071 B | 按需加载 |
| `chunks/LumiScheduleCalendar-*.js` + `scheduleModel-*.js` | 并入入口 | 8,783 B | 按需加载 |

- **消除 6.3 MB 图标 chunk 误触发**：将 `bubble-chat`、`cancel-01`、`file-02`、`file`、`globe-02`、`play`、`folder-open`、`folder-01`、`folder-library`、`translate`、`drag-drop-vertical` 共 11 个高频图标别名纳入 `packages/ui/src/icons.tsx` 的同步 `ICONS` 表，Shell、表格选择栏、`LumiImportDialog` 与 `FilePicker` 不再触发全量 `@hugeicons/core-free-icons` 动态加载。
- **消除静态+动态双重导入**：为 `base.tsx` 新增 `react/base-admin.ts` 入口，将 `LumiArticle`、`LumiSkuEditor`、`LumiKanban`、`LumiScheduleCalendar` 包装为懒加载组件，同时保留 `packages/admin/src/index.ts` 的全部静态导出不变，Rollup 不再将其合并回主入口。

## 缺陷修复与性能优化

- **Markdown URL 消毒**（`packages/ui/src/components/agent/markdown.tsx`）：`safeHref` 与 `safeImageSrc` 全局剥离 `[\u0000-\u001F]` 控制字符，拒绝 `//...` 与反斜杠协议相对路径，统一通过 `new URL(clean, 'https://lumi.invalid')` 校验协议与来源。
- **登录重定向与权限闪烁**（`packages/admin/src/react/createAdmin.tsx`）：`safeRedirectTarget` 仅接受以 `/` 开头且非 `//`、非 `/\`、不含控制字符的站内相对路径，防止开放重定向与 `SecurityError`；`useAccess` 在路由目标或 `accessProvider` 切换时同步回到 `'checking'`，消除旧权限状态闪烁。
- **批量导入队列与卸载清理**（`packages/admin/src/react/pages/LumiImportDialog.tsx`）：以 `queuesRef` 镜像队列状态，`addItems`/`addFiles` 在调用 `setQueues` 前纯计算新增与拒绝计数（修复 React 18+ 批处理下返回 0 或漏提示的问题）；卸载时通过 `useEffect(() => () => stopQueue(), [stopQueue])` 中止全部在途控制器；`runItems` 改用 `targetSet`；复用 `@duxweb/lumi-ui` 的 `matchesAccept` 与 `formatFileSize`。
- **流与缓存边界**（`packages/lumi/src/core/agent/stream.ts`、`packages/lumi/src/loader.ts`）：`parseAgentStream` 在进入读循环前检查 `signal?.aborted` 并立即释放；`createJsonLoader` 增加 `maxEntries`（默认 200）容量上限与过期 ETag 宽限期（默认 30 分钟）回收。
- **并发编辑与渲染热路径**：
  - `packages/ui/src/components/display.tsx`：`useCellSave` 引入单调递增 token 防止旧保存覆盖新保存态；提升 `EMPTY_KEYS` 常量，提前 memo 化 `columnById` 并用 `Set` 消除 `O(C²)` 列查找。
  - `packages/ui/src/components/overlays.tsx`：`DialogBody` 将 `querySelectorAll('*')` 替换为精确可聚焦选择器，采用前缘+尾缘 `requestAnimationFrame` 节流，并在初始自动聚焦稳定后关闭属性监听。
  - `packages/ui/src/components/tree.tsx` / `tree-utils.ts`：`useMemo` 缓存 `indexTree(items)`，`onDragOver` 对未变化的 `(dragKey, key, zone)` 直接短路。
  - `packages/ui/src/components/agent/markdown.tsx` / `content.tsx`：`useMemo` 缓存 `parseBlocks` 与 `purifier.sanitize`，`LumiMarkdown` 包裹 `React.memo`，消除 `closingMark` 中 `O(N²)` 的 `source.slice`。
  - `packages/admin/src/react/pages/skuMatrix.ts`：包含 `:`、`|` 或 `[` 前缀时改用 `JSON.stringify` 元组键避免冲突，继承查找由 `O(N×M×A)` 扫描改为按共享属性子集分组的 `Map` 查找。
  - `packages/admin/src/react/components/ShellContext.tsx` / `packages/ui/src/components/file-picker.tsx`：memo 化 `workspaceOptions`、`activeDirectories`、`tabItems`，消除 `folderTreeItems` 的 `O(N²)` 数组展开拷贝。

## 验证范围

- 类型检查：`packages/lumi`、`packages/ui`、`packages/admin` 全部通过 `tsc --noEmit`。
- 构建验证：`packages/lumi`、`packages/ui`（含 `tailwindcss`）、`packages/admin`（含 `tailwindcss` 与 `vite build -c vite.base.config.ts`）全部构建通过。
- 单元测试：新增 3 个回归测试文件（`packages/lumi/test/native/regressions.test.ts`、`packages/ui/test/regressions.test.tsx`、`packages/admin/test/regressions.test.tsx`）；`packages/lumi/test` 全量、相关 UI 与 Admin 回归/焦点/树/SKU 用例共 41 个测试文件、367 项测试全部通过。
- 基线已知环境差异：Node.js v26.14.0 下 `packages/admin/test/shell.test.tsx` 等 15 个原有测试文件存在 `localStorage`/`AbortSignal` 与 jsdom 的基线不兼容问题，`packages/ui/test/adapter.test.tsx:640` 在 `zh-CN` 宿主环境下存在基线语言差异，`scripts/verify-ui-upstream.mjs` 在基线即存在 `src/internal/shadcn/badge.tsx` 哈希不一致（本次未改动任何 `src/internal/shadcn/*` 文件）。

## 架构深度重构

围绕 base 产物去重、重型可选组件按需拆分与 Shell 上下文隔离完成三项结构性改造，全部公开导出保持 100% 向后兼容：

| 产物（`packages/admin/dist/base`） | 重构前 Raw | 重构后 Raw | Raw 变化 | 重构前 Gzip | 重构后 Gzip | Gzip 变化 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `lumi-admin.js` | 2,201,569 B | 2,134,308 B | -67,261 B (-3.06%) | 658,878 B | 636,741 B | -22,137 B (-3.36%) |
| `lumi-admin.css` | 551,084 B | 541,023 B | -10,061 B (-1.83%) | 81,929 B | 79,393 B | -2,536 B (-3.10%) |
| `chunks/designer-*.js`（新增懒加载 chunk） | 并入入口 | 67,285 B | 按需加载 | 并入入口 | 22,119 B | 按需加载 |

- **单通道统一 Tailwind CSS 编译（`packages/admin/src/base-style.css`）**：将 `packages/admin/src/style.css` 的原始规则抽离至 `src/admin-core.css`，新增 `src/base-style.css` 统一导入 `packages/ui/src/style.css` 与 `./admin-core.css` 并在单次 Tailwind v4 编译中同时扫描 `ui` 与 `admin` 源码；`lumi-admin.css` 中的 `@layer theme`、`@layer properties`、`@layer base`、`@layer utilities` 均收敛为 1 份，同时保留独立的 `packages/ui/dist/style.css` 与 `packages/admin/dist/style.css` 构建产物。
- **消除 `base.tsx` 的 `import * as ui` 重型依赖膨胀**：新增 `@duxweb/lumi-ui/base-ui` 与 `@duxweb/lumi-ui/designer` 子路径导出，从主入口剔除依赖 `@dnd-kit/*` 的 `LumiDesigner` 与 `LumiSortableList`（保留轻量的 `designer/registry` 同步导出），在 `packages/admin/src/base.tsx` 中以懒加载包装器挂回 `window.LumiAdmin.runtime.ui`，实现 67.3 KB（22.1 KB gzip）的独立按需拆分。
- **`ShellContext` 拆分与侧栏搜索渲染隔离**：将快速变化的侧栏搜索状态拆分至独立 `ShellSearchProvider` / `ShellSearchContext`（导出 `useShellSearch`），稳定外壳状态归入 `ShellChromeContext`（导出 `useShellChrome`），`useShell()` 通过 `useMemo` 合并保持向后兼容；同时将 `ShellParts.tsx` 与双栏/单栏 Shell 静态外壳消费方切换至 `useShellChrome()` 并以 `ShellFilteredMenuGroups` 隔离菜单过滤，新增 `packages/admin/test/shell-search-isolation.test.tsx` 验证输入侧栏搜索时静态 Shell 外壳零重渲染。
- **验证结果**：`packages/lumi`、`packages/ui`、`packages/admin` 全部通过 `tsc --noEmit` 与完整构建（`tsdown` + `tailwindcss` + `vite build -c vite.base.config.ts`）；42 个测试文件、362 项测试全部通过。

## 大文件模块化与全量测试/上游校验收口

- **样式模块化（`packages/admin/src/admin-core.css`）**：将 5,111 行单文件拆分为 `packages/admin/src/styles/` 下的 6 个职责单一模块——`shell.css`（349 行）、`pages.css`（3,019 行）、`charts.css`（1,164 行）、`agent.css`（137 行）、`dialogs.css`（230 行）、`responsive.css`（195 行），`admin-core.css` 精简为 17 行入口，保持级联顺序不变；`dist/style.css`（164.7 KB raw / 24.9 KB gzip）与 `dist/base-style.css`（530.4 KB raw / 76.5 KB gzip）均零回归编译通过。
- **Shell 组件拆分（`packages/admin/src/react/components/ShellParts.tsx`）**：将 1,456 行单文件拆分为 `packages/admin/src/react/components/shell/` 下的 6 个子模块——`primitives.tsx`（191 行）、`ShellSearch.tsx`（191 行）、`ShellAccountMenu.tsx`（346 行）、`ShellNav.tsx`（241 行）、`ShellTabs.tsx`（166 行）、`ShellChrome.tsx`（354 行），`ShellParts.tsx` 缩减为 36 行聚合重导出，全部公开导出保持 100% 兼容。
- **Admin 工厂拆分（`packages/admin/src/react/createAdmin.tsx`）**：将 1,412 行单文件提取出 `packages/admin/src/react/admin/` 下的 4 个内聚模块——`routing.tsx`（236 行）、`boundaries.tsx`（193 行）、`authRoutes.tsx`（153 行）、`providers.tsx`（161 行），`createAdmin.tsx` 精简至 813 行，全部公开导出保持不变。
- **全量测试与上游清单修复**：
  - `test/setup.ts`：补齐 Node v26 + jsdom 下缺失的 `Storage.prototype` 内存实现（支持 `vi.spyOn(Storage.prototype, ...)`）以及 undici `Request` 对 jsdom `AbortSignal` 的 WebIDL 兼容包装。
  - `packages/admin/src/react/components/ShellContext.tsx`：恢复 `useShell().navigation` 属性顺序与公开契约一致；`packages/admin/test/shell.test.tsx` 递归解析 `src/style.css` 的 `@import` 链路。
  - `packages/ui/test/adapter.test.tsx`：显式固定 `'en-US'` 区域设置，消除宿主 OS locale 导致的断言波动。
  - `apps/site/src/docs/reference/prop-docs.ts`：补充 `Switch.variant` 参数文档。
  - `packages/ui/upstream-manifest.json` & `scripts/verify-ui-upstream.mjs`：同步已提交的 Lumi 样式定制（`badge`、`button`、`checkbox`、`empty`、`field`、`kbd`、`label`、`table`）的 `localSha256`，使上游校验 32/32 全量通过。
- **最终全量验证**：
  - 类型检查：`packages/{lumi,ui,admin}` `tsc --noEmit` 全部通过。
  - 完整构建：`packages/lumi`、`packages/ui`（`tsdown` + `tailwindcss`）、`packages/admin`（`tsdown` + `build:css` + `vite build -c vite.base.config.ts`）全部通过；`lumi-admin.js` 2,085.1 KB raw / 620.3 KB gzip（31 个 chunks），`lumi-admin.css` 528.3 KB raw / 76.5 KB gzip。
  - 全量单元测试：`vitest run` **145/145 测试文件、1,199/1,199 测试用例 100% 通过**。
  - 上游校验：`node scripts/verify-ui-upstream.mjs` 退出码 0（32 fixed owned sources passed）。
