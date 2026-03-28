import type { ArticlePayload } from '@/types/article';

import { detectSite, type SupportedSite } from './detect-site';
import { extractGenericArticle } from './generic-extractor';
import { extractWechatArticle } from './wechat-extractor';
import { extractXiaohongshuArticle } from './xiaohongshu-extractor';
import { extractZhihuArticle } from './zhihu-extractor';

type ArticleExtractor = (documentRef: Document, url: string) => ArticlePayload | null;

const EXTRACTOR_MAP: Record<SupportedSite, ArticleExtractor> = {
  wechat: extractWechatArticle,
  xiaohongshu: extractXiaohongshuArticle,
  zhihu: extractZhihuArticle,
  generic: extractGenericArticle,
};

// 内容侧只暴露一个统一入口，未来注入端不需要知道具体站点 adapter 细节。
export function extractArticle(documentRef: Document, url: string): ArticlePayload | null {
  const site = detectSite(url);
  const extractor = EXTRACTOR_MAP[site];

  return extractor(documentRef, url) ?? extractGenericArticle(documentRef, url);
}
