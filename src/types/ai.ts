import type { ProviderId, RefineMode } from '@/types/settings';

// popup 发给 background 的请求只描述“用哪个 provider、哪个模式、处理哪段 Markdown”。
export interface RefineMarkdownRequest {
  provider: ProviderId;
  mode: RefineMode;
  markdown: string;
}

// background 回传给 popup 的结果统一收口成成功内容或错误文案。
export interface RefineMarkdownResponse {
  ok: boolean;
  content: string;
  errorMessage?: string;
}

// provider 适配层只接收已经校验过的凭据、模型和 prompt，不再关心 popup/options 细节。
export interface RefineMarkdownInput {
  provider: ProviderId;
  apiKey: string;
  model: string;
  prompt: string;
  timeoutMs: number;
}

// runtime message 类型固定成一个入口，避免 popup/background 后续再各自猜消息 shape。
export interface RefineMarkdownMessage {
  type: 'refine-markdown';
  payload: RefineMarkdownRequest;
}
