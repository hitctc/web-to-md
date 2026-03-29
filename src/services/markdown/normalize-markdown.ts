import type { MarkdownSettings } from '@/types/settings';

const UNORDERED_LIST_PREFIX = /^(?:[*+-]\s+|[•●◦○▪‣·・]\s*)/;
const TASK_LIST_PREFIX = /^\[( |x|X)\]\s+(.*)$/s;
const ORDERED_LIST_PREFIX = /^\s*\d+\s*(?:\)(?!\d)|\.(?!\d)|、|．)\s*/;

// 外部 Markdown 清理按行处理，同时跳过 fenced code block，避免把示例代码误改成列表或标题。
export function normalizeMarkdown(markdown: string, settings: MarkdownSettings): string {
  const lines = markdown.split(/\r?\n/);
  const normalizedLines: string[] = [];
  let activeFence: string | null = null;

  for (const line of lines) {
    const fenceToken = readFenceToken(line);

    if (activeFence) {
      normalizedLines.push(line);
      if (fenceToken && fenceToken[0] === activeFence[0] && fenceToken.length >= activeFence.length) {
        activeFence = null;
      }
      continue;
    }

    if (fenceToken) {
      activeFence = fenceToken;
      normalizedLines.push(line);
      continue;
    }

    normalizedLines.push(normalizeMarkdownLine(line, settings));
  }

  return normalizedLines.join('\n');
}

// fenced code block 只看一行起始的 ``` 或 ~~~，足够覆盖这次工具区的主要输入场景。
function readFenceToken(line: string): string | null {
  return line.match(/^\s*(`{3,}|~{3,})/)?.[1] ?? null;
}

// 行级清理按“标题 -> 引用 -> 有序列表 -> 无序/任务列表”的顺序收口，避免规则互相踩踏。
function normalizeMarkdownLine(line: string, settings: MarkdownSettings): string {
  const headingLine = normalizeHeadingLine(line);
  if (headingLine !== line) return headingLine;

  const quoteLine = normalizeQuoteLine(line);
  if (quoteLine !== line) return quoteLine;

  const orderedListLine = normalizeOrderedListLine(line, settings);
  if (orderedListLine !== line) return orderedListLine;

  return normalizeUnorderedListLine(line, settings);
}

// 标题清理只修正开头重复的 # 和缺失空格的写法，不改正文里的井号。
function normalizeHeadingLine(line: string): string {
  const match = line.match(/^(\s*)(#{1,6})(.*)$/);
  if (!match) return line;

  const [, indent, marker, rest] = match;
  const content = stripHeadingPrefix(rest.trimStart()).trimEnd();
  if (!content) return `${indent}${marker}`;

  return `${indent}${marker} ${content}`;
}

// 引用行只统一前缀间距和层级写法，保留原来的嵌套深度，不把多级引用拍平成一级。
function normalizeQuoteLine(line: string): string {
  const match = line.match(/^(\s*)((?:>\s*)+)(.*)$/);
  if (!match) return line;

  const [, indent, markerGroup, rest] = match;
  const depth = markerGroup.match(/>/g)?.length ?? 1;
  const content = rest.trimStart();
  const normalizedPrefix = `${indent}${'> '.repeat(depth)}`.trimEnd();

  return content ? `${normalizedPrefix} ${content}` : normalizedPrefix;
}

// 有序列表统一改成设置页选中的编号风格，同时去掉正文里又重复带了一次编号的脏前缀。
function normalizeOrderedListLine(line: string, settings: MarkdownSettings): string {
  const match = line.match(/^(\s*)(\d+)\s*(?:\)(?!\d)|\.(?!\d)|、|．)\s+(.*)$/s);
  if (!match) return line;

  const [, indent, number, rawContent] = match;
  const marker = settings.orderedListMarker === 'dot' ? '.' : ')';
  const content = stripOrderedListItemPrefix(rawContent).trimEnd();

  return `${indent}${number}${marker} ${content}`;
}

// 无序列表统一改成设置页选中的项目符号，同时兼容外部来源常见的 bullet 字符和重复前缀。
function normalizeUnorderedListLine(line: string, settings: MarkdownSettings): string {
  const match = line.match(/^(\s*)(?:[*+-]\s+|[•●◦○▪‣·・]\s*)(.*)$/s);
  if (!match) return line;

  const [, indent, rawContent] = match;
  const content = stripRepeatedUnorderedListPrefixes(rawContent).trimEnd();
  const taskListItem = normalizeTaskListItemPrefix(content);

  if (taskListItem) {
    return `${indent}${settings.bulletListMarker} [${taskListItem.checked ? 'x' : ' '}] ${taskListItem.content.trimEnd()}`;
  }

  return `${indent}${settings.bulletListMarker} ${content}`;
}

// 任务列表只做最小规范化：保留勾选结构，并把大写 [X] 统一成 [x]。
function normalizeTaskListItemPrefix(text: string): { checked: boolean; content: string } | null {
  const match = text.match(TASK_LIST_PREFIX);
  if (!match) return null;

  return {
    checked: match[1].toLowerCase() === 'x',
    content: match[2],
  };
}

// 有些外部标题会长成“## ## 标题”，这里按相同思路先去掉多余标题前缀。
function stripHeadingPrefix(text: string): string {
  return text.replace(/^\s*#{1,6}\s+/, '');
}

// 有些列表正文会自带“1. ”这类前缀，这里先去掉，避免统一格式后又重复带一次编号。
function stripOrderedListItemPrefix(text: string): string {
  return text.replace(ORDERED_LIST_PREFIX, '');
}

// 有些来源会把项目符号重复包一层成“- • 内容”，这里循环清掉，直到剩下真正正文。
function stripRepeatedUnorderedListPrefixes(text: string): string {
  let normalized = text;

  while (UNORDERED_LIST_PREFIX.test(normalized)) {
    normalized = normalized.replace(UNORDERED_LIST_PREFIX, '');
  }

  return normalized;
}
