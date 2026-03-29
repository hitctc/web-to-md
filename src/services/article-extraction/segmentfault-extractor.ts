import type { ArticlePayload } from '@/types/article';

import {
  buildArticleFromContainer,
  getMetaContent,
  getTextContent,
  queryFirst,
} from './dom-utils';

const SEGMENTFAULT_ARTICLE_ROOT_SELECTORS = [
  'article .article-content',
  '.article-content',
  'article',
] as const;
const SEGMENTFAULT_QUESTION_ROOT_SELECTORS = [
  '.question',
  '.widget-question',
  '.post-offset',
  '#question',
] as const;
const SEGMENTFAULT_TITLE_SELECTORS = ['h1', '.h1'] as const;
const SEGMENTFAULT_NOISE_SELECTORS = [
  '.widget-register',
  '.recommend-article',
  '.widget-box',
  '#comment-box',
  '.comments',
  '.answers',
  '.answers-title',
  '.answer',
  '.post-topheader',
] as const;

// 思否文章页的正文容器相对稳定，菜单和推荐主要在正文外层。
// 直接从 article-content 提取，比 generic 更稳。
export function extractSegmentFaultArticle(
  documentRef: Document,
  url: string,
): ArticlePayload | null {
  const parsedUrl = new URL(url);
  const isArticlePage = /^\/a\/\d+/.test(parsedUrl.pathname);
  const isQuestionPage = /^\/q\/\d+/.test(parsedUrl.pathname);

  if (parsedUrl.hostname !== 'segmentfault.com' || (!isArticlePage && !isQuestionPage)) {
    return null;
  }

  const title =
    getTextContent(queryFirst(documentRef, [...SEGMENTFAULT_TITLE_SELECTORS])) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;
  const root = queryFirst(
    documentRef,
    isQuestionPage
      ? [...SEGMENTFAULT_QUESTION_ROOT_SELECTORS, ...SEGMENTFAULT_ARTICLE_ROOT_SELECTORS]
      : [...SEGMENTFAULT_ARTICLE_ROOT_SELECTORS],
  );

  if (!root || !title) {
    return null;
  }

  const scopedRoot = root.cloneNode(true) as Element;

  for (const selector of SEGMENTFAULT_NOISE_SELECTORS) {
    scopedRoot.querySelectorAll(selector).forEach((node) => node.remove());
  }

  return buildArticleFromContainer(scopedRoot, {
    title,
    siteName: '思否',
    sourceUrl: url,
  });
}
