import { buildRefinePrompt } from '@/services/ai/build-refine-prompt';
import { refineMarkdown } from '@/services/ai/provider-registry';
import { loadUserSettings } from '@/stores/settings-store';
import type {
  RefineMarkdownInput,
  RefineMarkdownMessage,
  RefineMarkdownResponse,
} from '@/types/ai';
import type { ProviderId, RefineMode } from '@/types/settings';

const PROVIDER_IDS: ProviderId[] = ['kimi', 'minimax', 'deepseek'];
const REFINE_MODES: RefineMode[] = ['clean', 'summary', 'publish', 'faithful'];

// 这里只保留安装日志，方便确认 service worker 已经成功挂起。
chrome.runtime.onInstalled.addListener(() => {
  console.info('[web-to-md] background ready');
});

// message 入口先做轻量 shape 判断，避免 background 因为陌生消息直接读到空字段。
function isProviderId(value: unknown): value is ProviderId {
  return PROVIDER_IDS.includes(value as ProviderId);
}

// mode 也要在 runtime 边界收口成允许枚举，避免坏消息一路带进 prompt 和 settings 索引。
function isRefineMode(value: unknown): value is RefineMode {
  return REFINE_MODES.includes(value as RefineMode);
}

// message 入口除了 shape，还要把 provider 和 mode 校验成共享契约里的允许值。
function isRefineMarkdownMessage(message: unknown): message is RefineMarkdownMessage {
  if (!message || typeof message !== 'object') return false;

  const payload = (message as { payload?: unknown }).payload;
  if (!payload || typeof payload !== 'object') return false;

  const typedMessage = message as RefineMarkdownMessage;
  return (
    typedMessage.type === 'refine-markdown' &&
    typeof typedMessage.payload.markdown === 'string' &&
    isRefineMode(typedMessage.payload.mode) &&
    isProviderId(typedMessage.payload.provider)
  );
}

// 读取 provider 配置时统一做 trim，避免用户只填了空格还被当成“已配置”。
function buildRefineInput(
  message: RefineMarkdownMessage,
  settings: Awaited<ReturnType<typeof loadUserSettings>>,
): RefineMarkdownInput {
  const providerConfig = settings.providers[message.payload.provider];

  return {
    provider: message.payload.provider,
    apiKey: providerConfig.apiKey.trim(),
    model: providerConfig.model.trim(),
    prompt: buildRefinePrompt(message.payload.mode, message.payload.markdown),
    timeoutMs: providerConfig.timeoutMs,
  };
}

// popup 只拿统一响应结构，这里负责把配置检查、provider 调用和异常映射都收口。
async function handleRefineMarkdownMessage(
  message: RefineMarkdownMessage,
): Promise<RefineMarkdownResponse> {
  const settings = await loadUserSettings();
  const providerConfig = settings.providers[message.payload.provider];

  if (!providerConfig.enabled || !providerConfig.apiKey.trim() || !providerConfig.model.trim()) {
    return {
      ok: false,
      content: '',
      errorMessage: '当前模型尚未完成配置，请先到设置页填写 API Key、模型名并启用该厂商。',
    };
  }

  try {
    const content = await refineMarkdown(buildRefineInput(message, settings));
    return { ok: true, content };
  } catch (error) {
    return {
      ok: false,
      content: '',
      errorMessage: error instanceof Error ? error.message : 'AI 调用失败。',
    };
  }
}

// background 只处理 AI 请求，不拦截其他 runtime message。
chrome.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
  if (!isRefineMarkdownMessage(message)) return undefined;

  void (async () => {
    try {
      sendResponse(await handleRefineMarkdownMessage(message));
    } catch (error) {
      sendResponse({
        ok: false,
        content: '',
        errorMessage: error instanceof Error ? error.message : 'AI 调用失败。',
      } satisfies RefineMarkdownResponse);
    }
  })();

  return true;
});
