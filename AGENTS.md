# AGENTS 协作文档

> 本文档用于帮助自动化助手快速理解 `web-to-md` 当前阶段的目标与边界；后续迁移时请同步更新。

## 当前阶段
- 这是一个从 `bookmarks-tab-cards` scaffold 迁移而来的新仓库。
- **Task 1 基线导入与卫生清理** 已完成。
- **Task 2 扩展壳替换** 已完成，当前仓库已经切到 `popup + options + background` 的扩展形态。
- 当前采用的是 `activeTab + scripting` 的按需注入方向，而不是静态全站 `content_scripts`。
- 下一阶段会继续进入共享类型/设置、正文抽取、Markdown 生成和 AI 流程接入。
- 在后续 Task 中不要把旧的 bookmark/newtab 业务重新接回运行主链路；它们现在只是一层待迁移的 scaffold 残留。

## 项目速览
- 技术栈：Vue 3 + TypeScript + Vite + Pinia + Vue Router + Ant Design Vue + Tailwind CSS + VueUse。
- 运行/构建：`pnpm install`、`pnpm typecheck`、`pnpm build`、`pnpm dev`、`pnpm build:watch`。
- 扩展形态：Chrome Extension MV3，当前主入口已经是 `popup`，并保留 `options` 与 `background` 外壳。

## 变更原则
- 只改当前任务要求的内容，不顺手开始 Task 2。
- 保持改动小且可 review，优先局部修补。
- 不要触碰 `docs/superpowers/`，那里是单独的规划上下文。
- 新增或修改行为前先确认会不会影响后续迁移边界。

## 当前协作提示
- 如果你正在做迁移实现，默认基于当前的 `popup + options + background` 壳继续推进。
- 如果任务涉及正文提取，请优先保持 `activeTab + scripting` 的按需注入方向，不要重新回到静态全站注入。
- 如果任务涉及设置与存储，优先把旧 bookmark 域配置逐步替换掉，而不是继续复用旧语义。

## 验证建议
- 基线清理后，先跑最小验证：`pnpm typecheck`。
- 如果清理涉及构建配置或入口文件，再补 `pnpm build`。
- 如果改动涉及 popup、options、background 或注入链路，优先再做一轮 unpacked extension 手工验证。
