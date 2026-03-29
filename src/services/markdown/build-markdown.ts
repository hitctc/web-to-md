import type { ArticleBlock, ArticlePayload } from '@/types/article';
import type { MarkdownSettings } from '@/types/settings';

function escapeMarkdownLineStart(line: string): string {
  const trimmedLeading = line.match(/^\s*/)?.[0] ?? '';
  const content = line.slice(trimmedLeading.length);

  if (!content) return line;

  if (/^#{1,6}(\s|$)/.test(content)) {
    return `${trimmedLeading}\\${content}`;
  }

  if (/^>\s/.test(content)) {
    return `${trimmedLeading}\\${content}`;
  }

  if (/^\d+[.)]\s/.test(content)) {
    return `${trimmedLeading}${content.replace(/^(\d+)([.)])/, '$1\\$2')}`;
  }

  if (/^[*+-]\s/.test(content)) {
    return `${trimmedLeading}\\${content}`;
  }

  return line;
}

// 这里只做块级开头保护，避免正文被误解析成标题、列表或引用，不去实现完整 Markdown 转义器。
function escapeMarkdownText(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => escapeMarkdownLineStart(line))
    .join('\n');
}

// 图片 alt 只保留可读文本，遇到会截断标记的字符时做最小转义。
function escapeMarkdownImageAlt(alt: string): string {
  return alt.replace(/\r?\n/g, ' ').replace(/\\/g, '\\\\').replace(/\[/g, '\\[').replace(/\]/g, '\\]');
}

// URL 只做输出侧的最小清洗，保留原始地址语义，同时避免换行和尖括号破坏 Markdown。
function sanitizeMarkdownUrl(url: string): string {
  return url.trim().replace(/[\r\n]+/g, '').replace(/</g, '%3C').replace(/>/g, '%3E');
}

function getLongestBacktickRun(text: string): number {
  let longest = 0;
  let current = 0;

  for (const char of text) {
    if (char === '`') {
      current += 1;
      continue;
    }

    if (current > longest) {
      longest = current;
    }

    current = 0;
  }

  return Math.max(longest, current);
}

// 代码块围栏长度必须比代码里的最长反引号串更长，才能保证输出仍然是合法 Markdown。
function buildCodeFence(code: string): string {
  return '`'.repeat(Math.max(3, getLongestBacktickRun(code) + 1));
}

// 语言标识只保留单行文本，避免 className 或脏输入把 fence 头部弄坏。
function normalizeCodeLanguage(language: string | undefined): string | undefined {
  const normalized = language?.trim().replace(/[`]/g, '').replace(/[\r\n]+/g, ' ');

  return normalized ? normalized : undefined;
}

// 有些站点会把 li 文本本身渲成“1. 标题”这类内容，这里先去掉前缀，避免最终 Markdown 重复编号。
function stripOrderedListItemPrefix(text: string): string {
  return text.replace(/^\s*\d+\s*(?:\)(?!\d)|\.(?!\d)|、|．)\s*/, '');
}

// 标题文本如果已经带了“## ”这类前缀，这里先去掉，避免渲染后出现重复的标题标记。
function stripHeadingPrefix(text: string): string {
  return text.replace(/^\s*#{1,6}\s+/, '');
}

// 无序列表项有时会自带“- / * / + / •”这类项目符号，这里先去掉原始前缀，避免输出时重复补一个列表符号。
function stripUnorderedListItemPrefix(text: string): string {
  return text.replace(/^\s*(?:[*+-]\s+|[•●◦○▪‣·・]\s*)/, '');
}

// 任务列表前缀只做最小归一化，当前只把大写 [X] 收成 [x]，同时保留后续正文给原来的转义逻辑处理。
function normalizeTaskListItemPrefix(text: string): { checked: boolean; content: string } | null {
  const match = text.match(/^\[( |x|X)\]\s+(.*)$/s);

  if (!match) {
    return null;
  }

  return {
    checked: match[1].toLowerCase() === 'x',
    content: match[2],
  };
}

// 引用块文本有时已经含有“> ”前缀，这里按行做一次轻量清洗，避免最后重复包一层引用标记。
function stripQuotePrefix(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:>\s*)+/, ''))
    .join('\n');
}

// 单块渲染只负责把结构化文章块转成 Markdown，不关心 wrapper、文件名或下载。
export function renderBlock(block: ArticleBlock, settings: MarkdownSettings): string {
  switch (block.type) {
    case 'heading':
      return `${'#'.repeat(block.level)} ${stripHeadingPrefix(block.text)}`;
    case 'paragraph':
      return escapeMarkdownText(block.text);
    case 'ordered-list':
      return block.items
        .map(
          (item, index) =>
            `${index + 1}${settings.orderedListMarker === 'dot' ? '.' : ')'} ${escapeMarkdownText(stripOrderedListItemPrefix(item))}`,
        )
        .join('\n');
    case 'unordered-list':
      return block.items
        .map((item) => {
          const normalizedItem = stripUnorderedListItemPrefix(item);
          const taskListItem = normalizeTaskListItemPrefix(normalizedItem);

          if (taskListItem) {
            return `${settings.bulletListMarker} [${taskListItem.checked ? 'x' : ' '}] ${escapeMarkdownText(taskListItem.content)}`;
          }

          return `${settings.bulletListMarker} ${escapeMarkdownText(normalizedItem)}`;
        })
        .join('\n');
    case 'quote':
      return escapeMarkdownText(stripQuotePrefix(block.text))
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n');
    case 'code': {
      const fence = buildCodeFence(block.code);
      const language = normalizeCodeLanguage(block.language);

      return settings.includeCodeFenceLanguage && language
        ? `${fence}${language}\n${block.code}\n${fence}`
        : `${fence}\n${block.code}\n${fence}`;
    }
    case 'image': {
      const safeAlt = escapeMarkdownImageAlt(block.alt);
      const safeSrc = sanitizeMarkdownUrl(block.src);

      return safeSrc ? `![${safeAlt}](<${safeSrc}>)` : `![${safeAlt}]()`;
    }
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
