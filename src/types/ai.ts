import type { ProviderId, RefineMode } from '@/types/settings';

export interface RefineMarkdownRequest {
  provider: ProviderId;
  mode: RefineMode;
  markdown: string;
}

export interface RefineMarkdownResponse {
  ok: boolean;
  content: string;
  errorMessage?: string;
}

export interface RefineMarkdownInput {
  provider: ProviderId;
  apiKey: string;
  model: string;
  prompt: string;
  timeoutMs: number;
}
