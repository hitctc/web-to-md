# AGENTS 协作文档

> 本文档用于帮助自动化助手快速理解 `web-to-md` 当前仓库的边界和协作方式。

## 项目概览
- 这是一个 Chrome Extension MV3 项目，目标是把当前文章页转换成 Markdown，并支持可选 AI 润色。
- 当前主入口是 `popup + options + background`，不是旧的 bookmark/newtab 业务。
- 当前正文提取采用 `activeTab + scripting` 的按需注入方向。

## 入口与链路
- `popup`: `src/main.ts`
- `options`: `src/options-main.ts`
- `background`: `src/background/index.ts`
- 核心链路：页面提取 -> 统一文章结构 -> Markdown 渲染 -> 可选 AI 润色

## 模块边界
- `src/services/article-extraction` 负责站点识别、正文抽取和通用兜底。
- `src/services/markdown` 负责 Markdown 组装、文件名和下载 helper。
- `src/services/ai/providers` 负责 Kimi / MiniMax / DeepSeek 的请求适配。
- `popup` 和 `options` 只负责交互和状态，不直接写 DOM 抽取或 provider 网络请求。

## 协作原则
- 保持改动小且可 review，优先局部修补。
- 不要触碰 `docs/superpowers/`。
- 不要把旧的 bookmark/newtab 业务重新接回运行主链路。
- 如果改动会影响页面提取、设置或 AI 调用，先确认边界再动手。

## 验证建议
- 常规优先级：`pnpm typecheck`，`pnpm build`。
- 如果改动涉及 popup、options、background 或注入链路，再补一轮 unpacked extension 手工验证。
