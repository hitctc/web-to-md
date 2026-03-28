import type { ArticlePayload } from '@/types/article';

import {
  buildArticleFromContainer,
  getMetaContent,
  getTextContent,
  queryAll,
  scoreArticlePayload,
  uniqueElements,
} from './dom-utils';

const GENERIC_CONTAINER_SELECTORS = [
  'article',
  'main article',
  '[role="main"] article',
  '.article-content',
  '.post-content',
  '.entry-content',
  '.rich-text',
  '.markdown-body',
  'main',
  '[role="main"]',
  '.content',
];

// 通用抽取统一走结构化 block 构建，尽量减少 `<p>` 快捷路径带来的噪音和信息丢失。
export function extractGenericArticle(documentRef: Document, url: string): ArticlePayload | null {
  const title =
    getTextContent(documentRef.querySelector('h1')) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;

  if (!title) return null;

  const siteName = new URL(url).hostname;
  const candidateRoots = uniqueElements([
    ...queryAll(documentRef, GENERIC_CONTAINER_SELECTORS),
    documentRef.body,
  ]);
  let bestMatch: { article: ArticlePayload; score: number } | null = null;

  for (const root of candidateRoots) {
    const article = buildArticleFromContainer(root, {
      title,
      siteName,
      sourceUrl: url,
    });

    if (!article) continue;

    const score = scoreArticlePayload(article, root);

    if (!bestMatch || score > bestMatch.score) {
      bestMatch = { article, score };
    }
  }

  return bestMatch?.article ?? null;
}
