export type SupportedSite = 'wechat' | 'xiaohongshu' | 'zhihu' | 'generic';

export interface SiteExtractionScope {
  site: SupportedSite;
  pageType: 'article' | 'answer' | 'note' | 'generic' | 'unsupported';
  adapterSupported: boolean;
  genericFallbackAllowed: boolean;
  unsupportedReason?: string;
}

// 把站点识别收口在内容侧，后续 popup/background 不需要自己判断 hostname。
export function detectSite(url: string): SupportedSite {
  const host = new URL(url).hostname;

  if (host.endsWith('mp.weixin.qq.com')) return 'wechat';
  if (host.endsWith('xiaohongshu.com')) return 'xiaohongshu';
  if (host.endsWith('zhihu.com')) return 'zhihu';

  return 'generic';
}

// 站点识别只负责 hostname，页面范围控制在这里，避免 adapter 误跑到不支持的页面类型。
export function detectSiteScope(url: string): SiteExtractionScope {
  const parsedUrl = new URL(url);
  const site = detectSite(url);
  const { hostname, pathname } = parsedUrl;

  if (site === 'wechat') {
    const isArticlePage = pathname === '/s' || pathname.startsWith('/s/');

    return isArticlePage
      ? {
          site,
          pageType: 'article',
          adapterSupported: true,
          genericFallbackAllowed: true,
        }
      : {
          site,
          pageType: 'unsupported',
          adapterSupported: false,
          genericFallbackAllowed: false,
          unsupportedReason: 'wechat-non-article-page',
        };
  }

  if (site === 'xiaohongshu') {
    const isNotePage =
      pathname.startsWith('/explore/') || pathname.startsWith('/discovery/item/');

    return isNotePage
      ? {
          site,
          pageType: 'note',
          adapterSupported: true,
          genericFallbackAllowed: true,
        }
      : {
          site,
          pageType: 'unsupported',
          adapterSupported: false,
          genericFallbackAllowed: false,
          unsupportedReason: 'xiaohongshu-non-note-page',
        };
  }

  if (site === 'zhihu') {
    const isArticlePage =
      hostname === 'zhuanlan.zhihu.com' && /^\/p\/[^/]+/.test(pathname);
    const isSingleAnswerPage = /^\/question\/\d+\/answer\/\d+/.test(pathname);

    if (isArticlePage) {
      return {
        site,
        pageType: 'article',
        adapterSupported: true,
        genericFallbackAllowed: true,
      };
    }

    if (isSingleAnswerPage) {
      return {
        site,
        pageType: 'answer',
        adapterSupported: true,
        genericFallbackAllowed: true,
      };
    }

    return {
      site,
      pageType: 'unsupported',
      adapterSupported: false,
      genericFallbackAllowed: false,
      unsupportedReason: 'zhihu-non-article-page',
    };
  }

  return {
    site,
    pageType: 'generic',
    adapterSupported: true,
    genericFallbackAllowed: false,
  };
}
