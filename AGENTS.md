# AGENTS 协作文档

> 本文档用于帮助自动化助手快速理解 `web-to-md` 当前阶段的目标与边界；后续迁移时请同步更新。

## 当前阶段
- 这是一个从 `bookmarks-tab-cards` scaffold 迁移而来的新仓库。
- 当前只处于 **Task 1 基线导入与卫生清理**。
- 现阶段目标是保留可运行的 scaffold，同时为后续把新标签页书签流替换成 popup 文章抽取流程做准备。
- 不要在这里提前改 manifest、router、业务流或数据模型；这些属于后续 Task。

## 项目速览
- 技术栈：Vue 3 + TypeScript + Vite + Pinia + Vue Router + Ant Design Vue + Tailwind CSS + VueUse。
- 运行/构建：`pnpm install`、`pnpm typecheck`、`pnpm build`、`pnpm dev`、`pnpm build:watch`。
- 扩展形态：Chrome Extension MV3 scaffold，当前仍保留旧的 bookmark/newtab 入口，后续会迁移为 popup/article extraction。

## 变更原则
- 只改当前任务要求的内容，不顺手开始 Task 2。
- 保持改动小且可 review，优先局部修补。
- 不要触碰 `docs/superpowers/`，那里是单独的规划上下文。
- 新增或修改行为前先确认会不会影响后续迁移边界。

## 当前协作提示
- 如果你正在做 scaffold 导入后的清理，优先处理明显的遗留文件、忽略规则和说明文档。
- 如果你正在做迁移实现，请先确认 Task 1 已经收口，再继续往 Task 2 推进。

## 验证建议
- 基线清理后，先跑最小验证：`pnpm typecheck`。
- 如果清理涉及构建配置或入口文件，再补 `pnpm build`。
