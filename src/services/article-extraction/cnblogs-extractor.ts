import type { ArticlePayload } from '@/types/article';

import {
  buildArticleFromContainer,
  getMetaContent,
  getTextContent,
  queryFirst,
} from './dom-utils';

const CNBLOGS_ARTICLE_ROOT_SELECTORS = ['#cnblogs_post_body', '.postBody', '.blogpost-body'] as const;
const CNBLOGS_TITLE_SELECTORS = ['#cb_post_title_url', 'h1'] as const;
const CNBLOGS_NOISE_SELECTORS = [
  '#post_next_prev',
  '#comment_nav',
  '#comment_form',
  '#under_post_news',
  '#cnblogs_c1',
  '.postDesc',
] as const;

// 博客园正文根通常已经够干净，问题主要来自 generic 把侧栏和评论区一起选上。
// 这里直接只认正文根，不再给整页 fallback 机会。
export function extractCnblogsArticle(documentRef: Document, url: string): ArticlePayload | null {
  const parsedUrl = new URL(url);

  if (
    !parsedUrl.hostname.endsWith('cnblogs.com') ||
    !/^\/[^/]+\/p\/[^/]+(?:\.html)?$/.test(parsedUrl.pathname)
  ) {
    return null;
  }

  const title =
    getTextContent(queryFirst(documentRef, [...CNBLOGS_TITLE_SELECTORS])) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;
  const root = queryFirst(documentRef, [...CNBLOGS_ARTICLE_ROOT_SELECTORS]);

  if (!root || !title) {
    return null;
  }

  const scopedRoot = root.cloneNode(true) as Element;

  for (const selector of CNBLOGS_NOISE_SELECTORS) {
    scopedRoot.querySelectorAll(selector).forEach((node) => node.remove());
  }

  return buildArticleFromContainer(scopedRoot, {
    title,
    siteName: '博客园',
    sourceUrl: url,
  });
}
