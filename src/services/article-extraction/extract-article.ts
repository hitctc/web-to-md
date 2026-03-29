import type { ArticlePayload } from '@/types/article';

import { extractCnblogsArticle } from './cnblogs-extractor';
import { extractCsdnArticle } from './csdn-extractor';
import { detectSiteScope, type SupportedSite } from './detect-site';
import { extractGenericArticle } from './generic-extractor';
import { extractJuejinArticle } from './juejin-extractor';
import { extractSegmentFaultArticle } from './segmentfault-extractor';
import { extractWechatArticle } from './wechat-extractor';
import { extractXiaohongshuArticle } from './xiaohongshu-extractor';
import { extractZhihuArticle } from './zhihu-extractor';

type ArticleExtractor = (documentRef: Document, url: string) => ArticlePayload | null;

export type ArticleExtractionResult =
  | { status: 'success'; site: SupportedSite; article: ArticlePayload }
  | { status: 'unsupported'; site: SupportedSite; reason: string }
  | { status: 'empty'; site: SupportedSite; reason: string };

const EXTRACTOR_MAP: Record<SupportedSite, ArticleExtractor> = {
  juejin: extractJuejinArticle,
  cnblogs: extractCnblogsArticle,
  segmentfault: extractSegmentFaultArticle,
  csdn: extractCsdnArticle,
  wechat: extractWechatArticle,
  xiaohongshu: extractXiaohongshuArticle,
  zhihu: extractZhihuArticle,
  generic: extractGenericArticle,
};

// 内容侧统一在这里决定 adapter、fallback 和 unsupported 语义，注入端不需要知道细节。
export function extractArticle(documentRef: Document, url: string): ArticleExtractionResult {
  const scope = detectSiteScope(url);

  if (!scope.adapterSupported) {
    return {
      status: 'unsupported',
      site: scope.site,
      reason: scope.unsupportedReason ?? 'unsupported-page',
    };
  }

  const extractor = EXTRACTOR_MAP[scope.site];
  const article = extractor(documentRef, url);

  if (article) {
    return {
      status: 'success',
      site: scope.site,
      article,
    };
  }

  if (scope.genericFallbackAllowed) {
    const genericArticle = extractGenericArticle(documentRef, url);

    if (genericArticle) {
      return {
        status: 'success',
        site: scope.site,
        article: genericArticle,
      };
    }
  }

  return {
    status: 'empty',
    site: scope.site,
    reason: 'no-readable-content',
  };
}
