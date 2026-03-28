import type { ArticleBlock, ArticlePayload } from '@/types/article';
import type { MarkdownSettings } from '@/types/settings';

// 单块渲染只负责把结构化文章块转成 Markdown，不关心 wrapper、文件名或下载。
export function renderBlock(block: ArticleBlock, settings: MarkdownSettings): string {
  switch (block.type) {
    case 'heading':
      return `${'#'.repeat(block.level)} ${block.text}`;
    case 'paragraph':
      return block.text;
    case 'ordered-list':
      return block.items
        .map((item, index) => `${index + 1}${settings.orderedListMarker === 'dot' ? '.' : ')'} ${item}`)
        .join('\n');
    case 'unordered-list':
      return block.items.map((item) => `${settings.bulletListMarker} ${item}`).join('\n');
    case 'quote':
      return `> ${block.text}`;
    case 'code':
      return settings.includeCodeFenceLanguage && block.language
        ? `\`\`\`${block.language}\n${block.code}\n\`\`\``
        : `\`\`\`\n${block.code}\n\`\`\``;
    case 'image':
      return `![${block.alt}](${block.src})`;
    case 'divider':
      return '---';
  }
}

// 文章 wrapper 统一在这里拼接，方便 popup/background 共享同一份 Markdown 输出格式。
export function buildMarkdown(article: ArticlePayload, settings: MarkdownSettings): string {
  const metaLines = [
    `- 来源：${article.siteName}`,
    article.author ? `- 作者：${article.author}` : '',
    article.publishedAt ? `- 发布时间：${article.publishedAt}` : '',
    `- 原文链接：${article.sourceUrl}`,
  ].filter(Boolean);

  return [
    `# ${article.title}`,
    metaLines.join('\n'),
    article.blocks.map((block) => renderBlock(block, settings)).join('\n\n'),
  ]
    .filter(Boolean)
    .join('\n\n');
}
