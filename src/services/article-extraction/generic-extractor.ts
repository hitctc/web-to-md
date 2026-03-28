import type { ArticlePayload } from '@/types/article';

import { buildArticleFromContainer, getTextContent, queryAll } from './dom-utils';

// 先走最保守的通用抽取策略，站点 adapter 失效时至少还能拿到标题和段落。
export function extractGenericArticle(documentRef: Document, url: string): ArticlePayload | null {
  const articleRoot =
    documentRef.querySelector('article') ??
    documentRef.querySelector('main') ??
    documentRef.body;
  const title = getTextContent(documentRef.querySelector('h1')) || documentRef.title;
  const paragraphs = queryAll(articleRoot, ['p'])
    .map((node) => getTextContent(node))
    .filter(Boolean);

  if (!title) return null;

  if (paragraphs.length > 0) {
    return {
      title,
      siteName: new URL(url).hostname,
      sourceUrl: url,
      excerpt: paragraphs[0],
      blocks: paragraphs.map((text) => ({ type: 'paragraph', text })),
    };
  }

  return buildArticleFromContainer(articleRoot, {
    title,
    siteName: new URL(url).hostname,
    sourceUrl: url,
  });
}
