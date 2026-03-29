import type { ArticlePayload } from '@/types/article';

import {
  buildArticleFromContainer,
  getMetaContent,
  getTextContent,
  queryFirst,
} from './dom-utils';

const JUEJIN_ARTICLE_ROOT_SELECTORS = [
  '#article-root > .article-viewer.markdown-body',
  '#article-root .article-viewer.markdown-body',
  '.article-viewer.markdown-body',
] as const;
const JUEJIN_TITLE_SELECTORS = ['h1.article-title', 'h1'] as const;
const JUEJIN_NOISE_SELECTORS = [
  '.article-catalog',
  '.catalog-block',
  '.catalog-body',
  '.catalog-title',
  '.article-end',
  '.article-suspended-panel',
  '.recommended-area',
  '.recommended-entry-list',
  '.entry-list-container',
] as const;

// 掘金真正的正文根和推荐区是分开的，问题主要来自 generic 扫整页。
// 这里直接锁死正文容器，只在容器内部做极小清理。
export function extractJuejinArticle(documentRef: Document, url: string): ArticlePayload | null {
  const parsedUrl = new URL(url);

  if (parsedUrl.hostname !== 'juejin.cn' || !/^\/post\/\d+/.test(parsedUrl.pathname)) {
    return null;
  }

  const title =
    getTextContent(queryFirst(documentRef, [...JUEJIN_TITLE_SELECTORS])) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;
  const root = queryFirst(documentRef, [...JUEJIN_ARTICLE_ROOT_SELECTORS]);

  if (!root || !title) {
    return null;
  }

  const scopedRoot = root.cloneNode(true) as Element;

  for (const selector of JUEJIN_NOISE_SELECTORS) {
    scopedRoot.querySelectorAll(selector).forEach((node) => node.remove());
  }

  return buildArticleFromContainer(scopedRoot, {
    title,
    siteName: '掘金',
    sourceUrl: url,
  });
}
