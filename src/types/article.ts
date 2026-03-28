export type ArticleBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'ordered-list'; items: string[] }
  | { type: 'unordered-list'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'code'; code: string; language?: string }
  | { type: 'image'; alt: string; src: string }
  | { type: 'divider' };

export interface ArticlePayload {
  title: string;
  author?: string;
  publishedAt?: string;
  siteName: string;
  sourceUrl: string;
  excerpt?: string;
  blocks: ArticleBlock[];
}
