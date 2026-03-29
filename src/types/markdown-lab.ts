import type { RefineMode } from '@/types/settings';

// 外部 Markdown 工具区只保留最小快照，方便设置页刷新后继续对比上一次输入和结果。
export interface ExternalMarkdownLabSnapshot {
  sourceMarkdown: string;
  cleanedMarkdown: string;
  refinedMarkdown: string;
  refinedStale: boolean;
  hasCleaned: boolean;
  selectedMode: RefineMode;
  showDiff: boolean;
}

// popup 跳转到设置页时，只桥接当前页已经提取好的基础 Markdown，不在这层附带 AI 结果。
export interface AiWorkbenchBridgePayload {
  title: string;
  siteName: string;
  markdown: string;
  capturedAt: number;
}

// 行级 diff 只关心当前这一行有没有变化，展示层再决定怎么高亮。
export interface MarkdownDiffLine {
  text: string;
  changed: boolean;
}
