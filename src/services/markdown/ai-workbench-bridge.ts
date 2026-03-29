import { STORAGE_KEYS } from '@/constants/storage-keys';
import { readFromStorage, removeFromStorage, writeToStorage } from '@/services/storage-service';
import type { AiWorkbenchBridgePayload } from '@/types/markdown-lab';

// popup 跳转桥接只接受对象，避免 storage 里其他脏值被误当成一份待导入 Markdown。
function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

// 桥接载荷字段很少，直接在这里做归一化，保证设置页拿到的是完整结构或 null。
function normalizeAiWorkbenchBridgePayload(value: unknown): AiWorkbenchBridgePayload | null {
  const raw = isRecord(value) ? value : null;
  if (!raw) return null;

  if (
    typeof raw.title !== 'string' ||
    typeof raw.siteName !== 'string' ||
    typeof raw.markdown !== 'string' ||
    typeof raw.capturedAt !== 'number'
  ) {
    return null;
  }

  return {
    title: raw.title,
    siteName: raw.siteName,
    markdown: raw.markdown,
    capturedAt: raw.capturedAt,
  };
}

// popup 点击“去 AI 润色”时先把基础 Markdown 存起来，设置页再从这里接手。
export async function saveAiWorkbenchBridgePayload(
  payload: AiWorkbenchBridgePayload,
): Promise<boolean> {
  return writeToStorage(STORAGE_KEYS.aiWorkbenchBridge, payload);
}

// 设置页首次进入时优先读取这份桥接内容，存在就直接灌进 AI 工作台。
export async function loadAiWorkbenchBridgePayload(): Promise<AiWorkbenchBridgePayload | null> {
  const stored = await readFromStorage<unknown>(STORAGE_KEYS.aiWorkbenchBridge, null);
  return normalizeAiWorkbenchBridgePayload(stored);
}

// 桥接内容只消费一次，避免用户之后每次打开设置页都被旧页面 Markdown 覆盖当前内容。
export async function clearAiWorkbenchBridgePayload(): Promise<boolean> {
  return removeFromStorage(STORAGE_KEYS.aiWorkbenchBridge);
}
