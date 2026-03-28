export type SupportedSite = 'wechat' | 'xiaohongshu' | 'zhihu' | 'generic';

// 把站点识别收口在内容侧，后续 popup/background 不需要自己判断 hostname。
export function detectSite(url: string): SupportedSite {
  const host = new URL(url).hostname;

  if (host.endsWith('mp.weixin.qq.com')) return 'wechat';
  if (host.endsWith('xiaohongshu.com')) return 'xiaohongshu';
  if (host.endsWith('zhihu.com')) return 'zhihu';

  return 'generic';
}
