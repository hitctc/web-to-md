# Web To MD

Chrome extension for converting article pages into Markdown, with optional AI polishing.

## 功能
- 提取当前文章页为 Markdown
- 支持微信公众号、小红书、知乎和通用文章页
- 支持复制和下载 `.md`
- 支持可选 AI 润色，当前接入 `Kimi`、`MiniMax`、`DeepSeek`

## 开发
```bash
pnpm install
pnpm typecheck
pnpm build
```

## Chrome 安装
1. 执行 `pnpm build`
2. 打开 Chrome 扩展管理页
3. 选择“加载已解压的扩展程序”
4. 指向项目生成的 `dist/` 目录

## 说明
- `popup` 入口用于当前页提取和 Markdown 预览
- `options` 入口用于模型与 Markdown 配置
- `background` 入口负责 AI 请求编排
- 真实站点抽取和真实 provider 调用仍建议在 unpacked extension 里手工冒烟一次
