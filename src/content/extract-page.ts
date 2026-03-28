import { extractArticle } from '@/services/article-extraction/extract-article';
import type { ArticlePayload } from '@/types/article';

export const WEB_TO_MD_EXTRACT_BRIDGE_KEY = '__WEB_TO_MD_EXTRACT__';

export interface WebToMdExtractBridge {
  extractPage: () => ArticlePayload | null;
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
): ArticlePayload | null {
  return extractArticle(documentRef, sourceUrl);
}

// 提前挂一个轻量 bridge，后续注入链路只需要触发这里，不必再读 DOM 细节。
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  window[WEB_TO_MD_EXTRACT_BRIDGE_KEY] = {
    extractPage: () => extractPage(document, window.location.href),
  };
}
