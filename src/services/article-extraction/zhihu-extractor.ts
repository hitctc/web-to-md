import type { ArticlePayload } from '@/types/article';

import {
  buildArticleFromContainer,
  getAttributeValue,
  getMetaContent,
  getTextContent,
  queryFirst,
} from './dom-utils';

// 知乎文章和回答页结构不完全一样，这里统一走几套常见容器选择器。
export function extractZhihuArticle(documentRef: Document, url: string): ArticlePayload | null {
  const parsedUrl = new URL(url);
  const isArticlePage =
    parsedUrl.hostname === 'zhuanlan.zhihu.com' && /^\/p\/[^/]+/.test(parsedUrl.pathname);
  const isSingleAnswerPage = /^\/question\/\d+\/answer\/\d+/.test(parsedUrl.pathname);

  if (!isArticlePage && !isSingleAnswerPage) {
    return null;
  }

  const title =
    getTextContent(queryFirst(documentRef, ['h1.Post-Title', '.QuestionHeader-title', 'h1'])) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;
  const author =
    getTextContent(
      queryFirst(documentRef, [
        '.AuthorInfo-name',
        '.ContentItem-meta .UserLink-link',
        '.Post-Author .UserLink-link',
        'a[data-za-detail-view-id="3942"]',
      ]),
    ) || getMetaContent(documentRef, 'meta[name="author"]');
  const timeElement = queryFirst(documentRef, ['time', '.ContentItem-time', '.Post-Header .ContentItem-time']);
  const publishedAt =
    getMetaContent(documentRef, 'meta[itemprop="datePublished"]') ||
    getAttributeValue(timeElement, 'datetime') ||
    getTextContent(timeElement);
  const root = queryFirst(documentRef, [
    '.Post-RichTextContainer',
    '.RichContent-inner',
    '.Post-content article',
    '.AnswerItem .RichContent-inner',
    'article',
  ]);

  return buildArticleFromContainer(root, {
    title,
    author,
    publishedAt,
    siteName: '知乎',
    sourceUrl: url,
  });
}
