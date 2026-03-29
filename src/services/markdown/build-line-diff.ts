import type { MarkdownDiffLine } from '@/types/markdown-lab';

export interface MarkdownLineDiffResult {
  beforeRows: MarkdownDiffLine[];
  afterRows: MarkdownDiffLine[];
}

// 行级 diff 只按换行切分，空文本直接视为零行，避免渲染层收到一条空字符串假行。
function splitMarkdownLines(markdown: string): string[] {
  return markdown ? markdown.split(/\r?\n/) : [];
}

// 这里用 LCS 找共同子序列，目的是尽量减少“整段之后全被误判成变更”的噪音。
function buildLcsMatrix(beforeLines: string[], afterLines: string[]): Uint32Array[] {
  const matrix = Array.from(
    { length: beforeLines.length + 1 },
    () => new Uint32Array(afterLines.length + 1),
  );

  for (let beforeIndex = beforeLines.length - 1; beforeIndex >= 0; beforeIndex -= 1) {
    for (let afterIndex = afterLines.length - 1; afterIndex >= 0; afterIndex -= 1) {
      matrix[beforeIndex][afterIndex] =
        beforeLines[beforeIndex] === afterLines[afterIndex]
          ? matrix[beforeIndex + 1][afterIndex + 1] + 1
          : Math.max(matrix[beforeIndex + 1][afterIndex], matrix[beforeIndex][afterIndex + 1]);
    }
  }

  return matrix;
}

// diff 结果最终只需要告诉左右两侧每一行是否有变化，不做复杂的 hunk/gutter 布局。
export function buildLineDiff(before: string, after: string): MarkdownLineDiffResult {
  const beforeLines = splitMarkdownLines(before);
  const afterLines = splitMarkdownLines(after);
  const lcsMatrix = buildLcsMatrix(beforeLines, afterLines);
  const beforeRows: MarkdownDiffLine[] = [];
  const afterRows: MarkdownDiffLine[] = [];
  let beforeIndex = 0;
  let afterIndex = 0;

  while (beforeIndex < beforeLines.length && afterIndex < afterLines.length) {
    if (beforeLines[beforeIndex] === afterLines[afterIndex]) {
      beforeRows.push({ text: beforeLines[beforeIndex], changed: false });
      afterRows.push({ text: afterLines[afterIndex], changed: false });
      beforeIndex += 1;
      afterIndex += 1;
      continue;
    }

    if (lcsMatrix[beforeIndex + 1][afterIndex] >= lcsMatrix[beforeIndex][afterIndex + 1]) {
      beforeRows.push({ text: beforeLines[beforeIndex], changed: true });
      afterRows.push({ text: '', changed: true });
      beforeIndex += 1;
      continue;
    }

    beforeRows.push({ text: '', changed: true });
    afterRows.push({ text: afterLines[afterIndex], changed: true });
    afterIndex += 1;
  }

  while (beforeIndex < beforeLines.length) {
    beforeRows.push({ text: beforeLines[beforeIndex], changed: true });
    afterRows.push({ text: '', changed: true });
    beforeIndex += 1;
  }

  while (afterIndex < afterLines.length) {
    beforeRows.push({ text: '', changed: true });
    afterRows.push({ text: afterLines[afterIndex], changed: true });
    afterIndex += 1;
  }

  return { beforeRows, afterRows };
}
