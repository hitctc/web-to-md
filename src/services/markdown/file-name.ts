import type { MarkdownFileNameTemplate } from '@/types/settings';

function formatLocalDatePrefix(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

// 文件名只做最小规则化处理，避免把原始标题里的保留字符带进下载路径。
export function buildMarkdownFileName(title: string, template: MarkdownFileNameTemplate): string {
  const safeTitle = title.replace(/[\\/:*?"<>|]/g, '-').trim() || 'untitled';
  const datePrefix = formatLocalDatePrefix();

  return template === 'date-title' ? `${datePrefix}-${safeTitle}.md` : `${safeTitle}.md`;
}
