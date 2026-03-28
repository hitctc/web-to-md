import type { MarkdownFileNameTemplate } from '@/types/settings';

// 文件名只做最小规则化处理，避免把原始标题里的保留字符带进下载路径。
export function buildMarkdownFileName(title: string, template: MarkdownFileNameTemplate): string {
  const safeTitle = title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'untitled';
  const datePrefix = new Date().toISOString().slice(0, 10);

  return template === 'date-title' ? `${datePrefix}-${safeTitle}.md` : `${safeTitle}.md`;
}
