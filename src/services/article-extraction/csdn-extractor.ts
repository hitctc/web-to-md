import type { ArticlePayload } from '@/types/article';

import {
  buildArticleFromContainer,
  getMetaContent,
  getTextContent,
  queryFirst,
} from './dom-utils';

const CSDN_ARTICLE_ROOT_SELECTORS = [
  '#article_content > #content_views',
  '.article_content > #content_views',
  '#content_views',
] as const;
const CSDN_TITLE_SELECTORS = ['h1.title-article', '.title-article', 'h1'] as const;
const CSDN_PUBLISHED_AT_SELECTORS = [
  '.article-info-box time',
  '.article-info-box .time',
  '.bar-content time',
] as const;
const CSDN_NOISE_SELECTORS = [
  '.article-header-box',
  '.blog-tags-box',
  '.blog-extension-box',
  '.directory-boxshadow-dialog',
  '.more-toolbox-new',
  '.more-toolbar',
  '.recommend-right',
  '.recommend-right_aside',
  '.blog_container_aside',
  '.recommend-box',
  '#toolBarBox',
  '#pcCommentBox',
  '#rightAside',
  '#toolbarBox',
  '#csdn-toolbar',
  '.toolbar-inside',
  '.toolbar-container',
  '.toolbar-container-left',
  '.toolbar-menus',
  '.left-toolbox',
  '.toolbox-middle',
  '.toolbox-list',
  '.blog-footer-bottom',
  '#copyright-box',
  '#csdn-copyright-footer',
  '.report-box',
  '#commentSideBoxshadow',
  '.comment-side-box-shadow',
  '.comment-rewarddialog-box',
  '#st_confirmBox',
  'img[src*="i-operation.csdnimg.cn"]',
  'img[src*="img-home.csdnimg.cn"]',
  'img[src*="profile-avatar.csdnimg.cn"]',
  'img[src*="csdnimg.cn/release/blogv2/dist/pc/img"]',
  'img[src*="g.csdnimg.cn/side-toolbar"]',
  'img[src*="g.csdnimg.cn/extension-box"]',
] as const;

// CSDN 页面壳子很重，直接整页抽取会把菜单、弹层、页脚和评论一起卷进来。
// 这里改成只克隆正文根节点，再在克隆上做最小清洗。
export function extractCsdnArticle(documentRef: Document, url: string): ArticlePayload | null {
  const parsedUrl = new URL(url);
  const isCsdnArticlePage =
    (parsedUrl.hostname === 'blog.csdn.net' || parsedUrl.hostname.endsWith('.blog.csdn.net')) &&
    /\/article\/details\/\d+/.test(parsedUrl.pathname);

  if (!isCsdnArticlePage) {
    return null;
  }

  const title =
    getTextContent(queryFirst(documentRef, [...CSDN_TITLE_SELECTORS])) ||
    getMetaContent(documentRef, 'meta[property="og:title"]') ||
    documentRef.title;
  const publishedAt =
    getMetaContent(documentRef, 'meta[property="article:published_time"]') ||
    getTextContent(queryFirst(documentRef, [...CSDN_PUBLISHED_AT_SELECTORS]));
  const root = queryFirst(documentRef, [...CSDN_ARTICLE_ROOT_SELECTORS]);

  if (!root || !title) {
    return null;
  }

  const scopedRoot = root.cloneNode(true) as Element;

  // 这里只清洗正文根内部偶发注入的运营节点，不再碰整页容器。
  for (const selector of CSDN_NOISE_SELECTORS) {
    scopedRoot.querySelectorAll(selector).forEach((node) => node.remove());
  }

  return buildArticleFromContainer(scopedRoot, {
    title,
    publishedAt,
    siteName: 'CSDN',
    sourceUrl: url,
  });
}
