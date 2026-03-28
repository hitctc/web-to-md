export type ExtractPageResult = {
  ok: false;
  reason: 'not-implemented';
};

// 这里先只保留内容抽取模块的边界定义，真实 DOM 抽取逻辑会在后续任务补上。
export function extractPage(): ExtractPageResult {
  return {
    ok: false,
    reason: 'not-implemented',
  };
}
