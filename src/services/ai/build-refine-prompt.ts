import type { RefineMode } from '@/types/settings';

// 固定模式和说明统一收口在这里，避免 popup/background/provider 各自维护一份 prompt 文案。
export function buildRefinePrompt(mode: RefineMode, markdown: string): string {
  const instructions = {
    clean: '清洗无关提示、整理标题层级、保留原文事实，不要凭空补充内容。',
    summary: '输出精简总结版本，保留关键信息，适合快速阅读。',
    publish: '整理为适合发布到 Obsidian、GitHub 或博客草稿的 Markdown。',
    faithful: '尽量忠实原文，只做 Markdown 规范化和轻度清洗。',
  }[mode];

  return `${instructions}\n\n以下是待处理的 Markdown：\n\n${markdown}`;
}
