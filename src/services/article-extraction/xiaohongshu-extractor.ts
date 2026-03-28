import type { ArticlePayload } from '@/types/article';

import {
  buildArticleFromContainer,
  getAttributeValue,
  getMetaContent,
  getTextContent,
  queryFirst,
} from './dom-utils';

// 小红书页面结构改动比较频繁，这里用多组 selector 做标题和正文区兜底。
export function extractXiaohongshuArticle(
  documentRef: Document,
  url: string,
): ArticlePayload | null {
  const { pathname } = new URL(url);

  if (!pathname.startsWith('/explore/') && !pathname.startsWith('/discovery/item/')) {
    return null;
  }

  const title =
    getTextContent(queryFirst(documentRef, ['h1', '.note-title', '#detail-title'])) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;
  const author =
    getTextContent(
      queryFirst(documentRef, [
        '.author-wrapper .username',
        '.author-name',
        '.user-name',
        'a[href*="/user/profile/"]',
      ]),
    ) || getMetaContent(documentRef, 'meta[name="author"]');
  const timeElement = queryFirst(documentRef, ['time', '.publish-time', '.date']);
  const publishedAt = getAttributeValue(timeElement, 'datetime') || getTextContent(timeElement);
  const root = queryFirst(documentRef, [
    '#detail-desc .note-text',
    '#detail-desc',
    '.note-content',
    '.content',
    'article',
  ]);

  return buildArticleFromContainer(root, {
    title,
    author,
    publishedAt,
    siteName: '小红书',
    sourceUrl: url,
  });
}
