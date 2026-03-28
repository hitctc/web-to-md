export type ArticleBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'ordered-list'; items: string[] }
  | { type: 'unordered-list'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'code'; code: string; language?: string }
  | { type: 'image'; alt: string; src: string }
  | { type: 'divider' };

// 渲染层偶尔只需要区分块类型时，单独暴露这个轻量别名比重复取联合成员更清楚。
export type ArticleBlockType = ArticleBlock['type'];

// 内容抽取阶段统一用这组基础元信息组装文章，避免各站点 adapter 自己拼字段。
export interface ArticleBuildOptions {
  title: string;
  author?: string;
  publishedAt?: string;
  siteName: string;
  sourceUrl: string;
  excerpt?: string;
}

export interface ArticlePayload {
  title: string;
  author?: string;
  publishedAt?: string;
  siteName: string;
  sourceUrl: string;
  excerpt?: string;
  blocks: ArticleBlock[];
}
