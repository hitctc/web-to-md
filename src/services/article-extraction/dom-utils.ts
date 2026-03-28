import type { ArticleBlock, ArticleBuildOptions, ArticlePayload } from '@/types/article';

const BLOCK_SELECTOR = 'h1, h2, h3, h4, h5, h6, p, blockquote, pre, ul, ol, hr, figure, img';
const NOISE_SELECTOR = [
  'script',
  'style',
  'noscript',
  'nav',
  'aside',
  'footer',
  'header',
  'form',
  'button',
  'dialog',
  '[hidden]',
  '[aria-hidden="true"]',
  '.advertisement',
  '.advertisement-card',
  '.advertisement-container',
  '.ad',
  '.ads',
  '.recommendation',
  '.recommendations',
  '.related-article',
  '.wx_profile_card',
  '.original-primary-card',
  '.QRcode',
].join(', ');

// 把节点文本压成稳定的单空格形式，后续 markdown 生成不需要再重复清洗。
export function getTextContent(element: Element | null | undefined): string {
  return (element?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

// 少量站点兜底时会给多组选择器，这里按调用顺序平铺结果。
export function queryAll(root: ParentNode, selectors: string[]): Element[] {
  return selectors.flatMap((selector) => Array.from(root.querySelectorAll(selector)));
}

// 站点 DOM 经常会换 class 名，adapter 用一组 selector 顺序兜底比写分支更稳。
export function queryFirst(root: ParentNode, selectors: string[]): Element | null {
  for (const selector of selectors) {
    const element = root.querySelector(selector);

    if (element) return element;
  }

  return null;
}

// meta 信息通常比页面正文节点更稳定，优先从这里取标题或发布时间。
export function getMetaContent(documentRef: Document, selector: string): string {
  const meta = documentRef.querySelector(selector);

  if (!(meta instanceof HTMLMetaElement)) return '';

  return meta.content.trim();
}

// 抽取图片和时间这类属性值时，统一在这里做空串兜底。
export function getAttributeValue(
  element: Element | null | undefined,
  attributeName: string,
): string {
  return element?.getAttribute(attributeName)?.trim() ?? '';
}

// 图片链接统一补成绝对地址，避免后续离开原页面后资源失效。
export function resolveUrl(url: string, sourceUrl: string): string {
  if (!url) return '';

  try {
    return new URL(url, sourceUrl).toString();
  } catch {
    return url;
  }
}

// 这里把正文区转换成统一的文章结构，便于各站点 adapter 只关注怎么找 root。
export function buildArticleFromContainer(
  container: Element | null | undefined,
  options: ArticleBuildOptions,
): ArticlePayload | null {
  const title = options.title.trim();

  if (!container || !title) return null;

  let blocks = dedupeBlocks(extractBlocksFromContainer(container, options.sourceUrl)).filter(
    (block, index) =>
      !(
        index === 0 &&
        block.type === 'heading' &&
        normalizeForCompare(block.text) === normalizeForCompare(title)
      ),
  );

  // 某些站点正文根节点本身只是个文本容器，没结构块时退回成单段内容更稳。
  if (blocks.length === 0 && container !== container.ownerDocument.body) {
    const fallbackText = getTextContent(container);

    if (fallbackText) {
      blocks = [{ type: 'paragraph', text: fallbackText }];
    }
  }

  if (blocks.length === 0) return null;

  const excerpt = options.excerpt?.trim() || findExcerpt(blocks);

  return {
    title,
    author: options.author?.trim() || undefined,
    publishedAt: options.publishedAt?.trim() || undefined,
    siteName: options.siteName,
    sourceUrl: options.sourceUrl,
    excerpt: excerpt || undefined,
    blocks,
  };
}

// 通用抽取会同时尝试几个正文容器，这里负责按节点引用去重。
export function uniqueElements(elements: Array<Element | null | undefined>): Element[] {
  const seen = new Set<Element>();
  const unique: Element[] = [];

  for (const element of elements) {
    if (!element || seen.has(element)) continue;

    seen.add(element);
    unique.push(element);
  }

  return unique;
}

// 通用抽取需要在多个候选容器里选最像正文的一个，这里给一个轻量结构分。
export function scoreArticlePayload(payload: ArticlePayload, container: Element): number {
  let score = 0;

  for (const block of payload.blocks) {
    if (block.type === 'paragraph') score += 3;
    if (block.type === 'heading') score += 2;
    if (block.type === 'ordered-list' || block.type === 'unordered-list') score += 2;
    if (block.type === 'quote') score += 1;
    if (block.type === 'code') score += 3;
    if (block.type === 'image') score += 1;
  }

  const tagName = container.tagName.toLowerCase();

  if (tagName === 'article') score += 6;
  if (tagName === 'main') score += 3;
  if (tagName === 'body') score -= 6;

  if (container.matches('[role="main"], .article, .article-content, .post-content, .entry-content')) {
    score += 2;
  }

  return score;
}

// 用 DOM 顺序扫描常见内容块，既保留结构，又尽量避开广告和导航碎片。
function extractBlocksFromContainer(container: Element, sourceUrl: string): ArticleBlock[] {
  const candidates = [
    ...(container.matches(BLOCK_SELECTOR) ? [container] : []),
    ...Array.from(container.querySelectorAll(BLOCK_SELECTOR)),
  ];
  const blocks: ArticleBlock[] = [];
  const handledNodes = new Set<Element>();

  for (const element of candidates) {
    if (handledNodes.has(element) || shouldSkipElement(element, container)) {
      continue;
    }

    const tagName = element.tagName.toLowerCase();

    if (tagName === 'figure') {
      const block = createImageBlock(element.querySelector('img'), sourceUrl, element);

      if (block) {
        blocks.push(block);
        element.querySelectorAll('img').forEach((image) => handledNodes.add(image));
      }

      continue;
    }

    if (isNestedStructuredNode(element)) {
      continue;
    }

    const block = createBlockFromElement(element, sourceUrl);

    if (block) blocks.push(block);
  }

  return blocks;
}

// 这些节点通常已经被父级结构块表达过，再单独抽会重复正文。
function isNestedStructuredNode(element: Element): boolean {
  return Boolean(
    element.closest('blockquote, pre, ul, ol, figure') &&
      !element.matches('blockquote, pre, ul, ol, figure'),
  );
}

// 广告、隐藏节点和无关壳子都在这里裁掉，避免 generic fallback 抽出页面杂质。
function shouldSkipElement(element: Element, container: Element): boolean {
  if (element === container && !element.matches(BLOCK_SELECTOR)) return true;
  if (element.closest(NOISE_SELECTOR)) return true;

  const view = element.ownerDocument.defaultView;

  if (view && element instanceof HTMLElement) {
    const style = view.getComputedStyle(element);

    if (style.display === 'none' || style.visibility === 'hidden') return true;
  }

  return false;
}

// 每种结构块都在这里单点转换，adapter 不需要知道具体 block 拼装细节。
function createBlockFromElement(element: Element, sourceUrl: string): ArticleBlock | null {
  const tagName = element.tagName.toLowerCase();

  if (/^h[1-6]$/.test(tagName)) {
    const text = getTextContent(element);

    if (!text) return null;

    return {
      type: 'heading',
      level: Number(tagName.slice(1)) as 1 | 2 | 3 | 4 | 5 | 6,
      text,
    };
  }

  if (tagName === 'p') {
    const text = getTextContent(element);

    return text ? { type: 'paragraph', text } : null;
  }

  if (tagName === 'blockquote') {
    const text = getTextContent(element);

    return text ? { type: 'quote', text } : null;
  }

  if (tagName === 'pre') {
    const code = element.textContent?.trim() ?? '';
    const codeElement = element.querySelector('code');
    const language = codeElement?.className.match(/language-([\w-]+)/)?.[1];

    return code ? { type: 'code', code, language } : null;
  }

  if (tagName === 'ul' || tagName === 'ol') {
    const items = Array.from(element.querySelectorAll(':scope > li'))
      .map((item) => getTextContent(item))
      .filter(Boolean);

    if (items.length === 0) return null;

    return {
      type: tagName === 'ol' ? 'ordered-list' : 'unordered-list',
      items,
    };
  }

  if (tagName === 'hr') {
    return { type: 'divider' };
  }

  if (tagName === 'img') {
    return createImageBlock(element, sourceUrl);
  }

  return null;
}

// figure 和裸 img 最后都收敛成同一种图片块，方便后续 markdown 渲染。
function createImageBlock(
  image: Element | null | undefined,
  sourceUrl: string,
  captionRoot?: Element,
): ArticleBlock | null {
  if (!(image instanceof HTMLImageElement)) return null;

  const src = resolveUrl(image.currentSrc || image.src || '', sourceUrl);

  if (!src) return null;

  const figureCaption = captionRoot?.querySelector('figcaption');
  const alt = getTextContent(figureCaption) || image.alt.trim();

  return {
    type: 'image',
    alt,
    src,
  };
}

// 摘要优先取第一段正文，没有段落时再退回引用或标题，保持后续展示可读。
function findExcerpt(blocks: ArticleBlock[]): string {
  for (const block of blocks) {
    if (block.type === 'paragraph' && block.text) return block.text;
    if (block.type === 'quote' && block.text) return block.text;
  }

  return '';
}

// 有些站点会把同一段内容渲染两次，这里按结构签名做轻量去重。
function dedupeBlocks(blocks: ArticleBlock[]): ArticleBlock[] {
  const seen = new Set<string>();
  const uniqueBlocks: ArticleBlock[] = [];

  for (const block of blocks) {
    const signature = JSON.stringify(block);

    if (seen.has(signature)) continue;

    seen.add(signature);
    uniqueBlocks.push(block);
  }

  return uniqueBlocks;
}

// 标题比对只关心语义文本，不让空格或大小写差异造成重复 heading。
function normalizeForCompare(text: string): string {
  return text.replace(/\s+/g, ' ').trim().toLowerCase();
}
