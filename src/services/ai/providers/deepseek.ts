import type { RefineMarkdownInput } from '@/types/ai';

interface OpenAiCompatiblePayload {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

const DEEPSEEK_CHAT_COMPLETIONS_URL = 'https://api.deepseek.com/chat/completions';

// DeepSeek 的错误体也尽量向上保留原始 message，避免 background 只能丢一个泛化异常。
async function readDeepSeekErrorMessage(response: Response): Promise<string> {
  try {
    const payload = (await response.json()) as OpenAiCompatiblePayload;
    return payload.error?.message || `DeepSeek 请求失败（${response.status}）。`;
  } catch {
    return `DeepSeek 请求失败（${response.status}）。`;
  }
}

// provider 返回空内容时要及时阻断，避免 popup 把空字符串渲染成“成功但没内容”。
function getDeepSeekContent(payload: OpenAiCompatiblePayload): string {
  const content = payload.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('DeepSeek 返回了空内容。');
  }

  return content;
}

// DeepSeek 的调用也统一在 provider 层处理超时、HTTP 错误和消息解析。
export async function refineWithDeepSeek(input: RefineMarkdownInput): Promise<string> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), input.timeoutMs);

  try {
    const response = await fetch(DEEPSEEK_CHAT_COMPLETIONS_URL, {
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
      throw new Error(await readDeepSeekErrorMessage(response));
    }

    const payload = (await response.json()) as OpenAiCompatiblePayload;
    return getDeepSeekContent(payload);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('DeepSeek 请求超时，请稍后重试。');
    }

    throw error instanceof Error ? error : new Error('DeepSeek 调用失败。');
  } finally {
    clearTimeout(timeoutId);
  }
}
