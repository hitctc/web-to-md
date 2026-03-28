import {
  extractArticle,
  type ArticleExtractionResult,
} from '@/services/article-extraction/extract-article';
import { detectSite, type SupportedSite } from '@/services/article-extraction/detect-site';
import type { ArticlePayload } from '@/types/article';

export const WEB_TO_MD_EXTRACT_BRIDGE_KEY = '__WEB_TO_MD_EXTRACT__';

export type ExtractPageResult =
  | { ok: true; site: SupportedSite; article: ArticlePayload }
  | { ok: false; site: SupportedSite; reason: 'unsupported' | 'empty' | 'error'; message: string };

export interface WebToMdExtractBridge {
  extractPage: () => ExtractPageResult;
}

declare global {
  interface Window {
    __WEB_TO_MD_EXTRACT__?: WebToMdExtractBridge;
  }
}

// 这里维持内容侧最小边界，只负责把当前页面转换成统一文章结构。
export function extractPage(
  documentRef: Document = document,
  sourceUrl: string = documentRef.location?.href ?? window.location.href,
): ExtractPageResult {
  try {
    return mapExtractionResult(extractArticle(documentRef, sourceUrl));
  } catch (error) {
    return {
      ok: false,
      site: detectSite(sourceUrl),
      reason: 'error',
      message: getErrorMessage(error),
    };
  }
}

// 提前挂一个轻量 bridge，后续注入链路只需要触发这里，不必再读 DOM 细节。
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window[WEB_TO_MD_EXTRACT_BRIDGE_KEY] = {
    extractPage: () => extractPage(document, window.location.href),
  };
}

// 注入侧只关心能否成功以及失败原因，这里把内部状态压成轻量结果。
function mapExtractionResult(result: ArticleExtractionResult): ExtractPageResult {
  if (result.status === 'success') {
    return {
      ok: true,
      site: result.site,
      article: result.article,
    };
  }

  return {
    ok: false,
    site: result.site,
    reason: result.status,
    message: result.reason,
  };
}

// 内容脚本错误只回传轻量字符串，避免后续桥接时传递不可序列化对象。
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;

  return 'unknown-extraction-error';
}
