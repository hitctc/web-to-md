import type { RefineMarkdownInput } from '@/types/ai';

interface OpenAiCompatiblePayload {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

const MINIMAX_CHAT_COMPLETIONS_URL = 'https://api.minimaxi.com/v1/chat/completions';

// MiniMax 的错误结构也尽量按 OpenAI 风格读取，避免用户只看到笼统失败提示。
async function readMiniMaxErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as OpenAiCompatiblePayload;
    return payload.error?.message || `MiniMax 请求失败（${response.status}）。`;
  } catch {
    return `MiniMax 请求失败（${response.status}）。`;
  }
}

// provider 返回空内容时要显式报错，避免 popup 把空字符串当成有效 Markdown。
function getMiniMaxContent(payload: OpenAiCompatiblePayload): string {
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('MiniMax 返回了空内容。');
  }

  return content;
}

// MiniMax 当前同样走 OpenAI 兼容 chat completions，这里只保留最小请求封装。
export async function refineWithMiniMax(input: RefineMarkdownInput): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), input.timeoutMs);

  try {
    const response = await fetch(MINIMAX_CHAT_COMPLETIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${input.apiKey}`,
      },
      body: JSON.stringify({
        model: input.model,
        messages: [
          { role: 'system', content: 'You rewrite Markdown documents.' },
          { role: 'user', content: input.prompt },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(await readMiniMaxErrorMessage(response));
    }

    const payload = (await response.json()) as OpenAiCompatiblePayload;
    return getMiniMaxContent(payload);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('MiniMax 请求超时，请稍后重试。');
    }

    throw error instanceof Error ? error : new Error('MiniMax 调用失败。');
  } finally {
    clearTimeout(timeoutId);
  }
}
