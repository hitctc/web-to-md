import type { ArticlePayload } from '@/types/article';

import {
  buildArticleFromContainer,
  getTextContent,
  queryFirst,
} from './dom-utils';

// 微信公众号正文区和作者信息位置相对稳定，优先走专用 adapter 提高命中率。
export function extractWechatArticle(documentRef: Document, url: string): ArticlePayload | null {
  const parsedUrl = new URL(url);

  if (parsedUrl.hostname !== 'mp.weixin.qq.com' || (parsedUrl.pathname !== '/s' && !parsedUrl.pathname.startsWith('/s/'))) {
    return null;
  }

  const title = getTextContent(documentRef.querySelector('#activity-name')) || documentRef.title;
  const author = getTextContent(documentRef.querySelector('#js_name'));
  const publishedAt = getTextContent(queryFirst(documentRef, ['#publish_time', '.publish_time']));
  const root = documentRef.querySelector('#js_content');

  return buildArticleFromContainer(root, {
    title,
    author,
    publishedAt,
    siteName: '微信公众号',
    sourceUrl: url,
  });
}
