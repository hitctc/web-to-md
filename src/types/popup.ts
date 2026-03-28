import type { ArticlePayload } from '@/types/article';

export type PopupStatus = 'idle' | 'extracting' | 'ready' | 'refining' | 'error';

export interface PopupResultState {
  status: PopupStatus;
  activeTabTitle: string;
  siteName: string;
  baseMarkdown: string;
  refinedMarkdown: string;
  errorMessage: string;
}

export interface PopupLastResult {
  article: ArticlePayload;
  markdown: string;
  refinedMarkdown: string;
  capturedAt: number;
}
