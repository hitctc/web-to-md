import type { ArticlePayload } from '@/types/article';
import type { RefineMode } from '@/types/settings';

export type PopupStatus = 'idle' | 'extracting' | 'ready' | 'refining' | 'error';
export type PopupSiteId = 'wechat' | 'xiaohongshu' | 'zhihu' | 'generic';
export type PopupExtractionFailureReason = 'unsupported' | 'empty' | 'error';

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

export interface PopupExtractionSuccess {
  ok: true;
  site: PopupSiteId;
  article: ArticlePayload;
}

export interface PopupExtractionFailure {
  ok: false;
  site: PopupSiteId;
  reason: PopupExtractionFailureReason;
  message: string;
}

export type PopupExtractionResult = PopupExtractionSuccess | PopupExtractionFailure | null;

export interface PopupRefineModeOption {
  value: RefineMode;
  label: string;
  description: string;
}
