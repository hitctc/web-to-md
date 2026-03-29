export type SupportedSite =
  | 'wechat'
  | 'xiaohongshu'
  | 'zhihu'
  | 'csdn'
  | 'juejin'
  | 'cnblogs'
  | 'segmentfault'
  | 'generic';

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
  if (host === 'blog.csdn.net' || host.endsWith('.blog.csdn.net')) return 'csdn';
  if (host === 'juejin.cn') return 'juejin';
  if (host.endsWith('cnblogs.com')) return 'cnblogs';
  if (host === 'segmentfault.com') return 'segmentfault';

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

  if (site === 'csdn') {
    const isArticlePage = /\/article\/details\/\d+/.test(pathname);

    return isArticlePage
      ? {
          site,
          pageType: 'article',
          adapterSupported: true,
          genericFallbackAllowed: false,
        }
      : {
          site,
          pageType: 'unsupported',
          adapterSupported: false,
          genericFallbackAllowed: false,
          unsupportedReason: 'csdn-non-article-page',
        };
  }

  if (site === 'juejin') {
    const isArticlePage = /^\/post\/\d+/.test(pathname);

    return isArticlePage
      ? {
          site,
          pageType: 'article',
          adapterSupported: true,
          genericFallbackAllowed: false,
        }
      : {
          site,
          pageType: 'unsupported',
          adapterSupported: false,
          genericFallbackAllowed: false,
          unsupportedReason: 'juejin-non-article-page',
        };
  }

  if (site === 'cnblogs') {
    const isArticlePage = /^\/[^/]+\/p\/[^/]+(?:\.html)?$/.test(pathname);

    return isArticlePage
      ? {
          site,
          pageType: 'article',
          adapterSupported: true,
          genericFallbackAllowed: false,
        }
      : {
          site,
          pageType: 'unsupported',
          adapterSupported: false,
          genericFallbackAllowed: false,
          unsupportedReason: 'cnblogs-non-article-page',
        };
  }

  if (site === 'segmentfault') {
    const isArticlePage = /^\/a\/\d+/.test(pathname);
    const isQuestionPage = /^\/q\/\d+/.test(pathname);

    return isArticlePage || isQuestionPage
      ? {
          site,
          pageType: isQuestionPage ? 'answer' : 'article',
          adapterSupported: true,
          genericFallbackAllowed: false,
        }
      : {
          site,
          pageType: 'unsupported',
          adapterSupported: false,
          genericFallbackAllowed: false,
          unsupportedReason: 'segmentfault-non-article-page',
        };
  }

  return {
    site,
    pageType: 'generic',
    adapterSupported: true,
    genericFallbackAllowed: false,
  };
}
