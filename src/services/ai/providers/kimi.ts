import type { RefineMarkdownInput } from '@/types/ai';

interface OpenAiCompatiblePayload {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

const KIMI_CHAT_COMPLETIONS_URL = 'https://api.moonshot.cn/v1/chat/completions';

// Moonshot 这条链路统一把 HTTP 错误 body 里的 message 提出来，减少 popup 端只能看到 status code。
async function readKimiErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as OpenAiCompatiblePayload;
    return payload.error?.message || `Kimi 请求失败（${response.status}）。`;
  } catch {
    return `Kimi 请求失败（${response.status}）。`;
  }
}

// provider 返回空内容时要显式报错，避免 popup 误把“成功但空字符串”当成有效润色结果。
function getKimiContent(payload: OpenAiCompatiblePayload): string {
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('Kimi 返回了空内容。');
  }

  return content;
}

// Kimi 目前走 OpenAI 兼容 chat completions，请求和超时控制都在这层收口。
export async function refineWithKimi(input: RefineMarkdownInput): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), input.timeoutMs);

  try {
    const response = await fetch(KIMI_CHAT_COMPLETIONS_URL, {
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
      throw new Error(await readKimiErrorMessage(response));
    }

    const payload = (await response.json()) as OpenAiCompatiblePayload;
    return getKimiContent(payload);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Kimi 请求超时，请稍后重试。');
    }

    throw error instanceof Error ? error : new Error('Kimi 调用失败。');
  } finally {
    clearTimeout(timeoutId);
  }
}
