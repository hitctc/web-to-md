// 先探测扩展存储能力，方便 popup/options/background 共享同一套 helper。
function isChromeStorageAvailable(): boolean {
  return Boolean(globalThis.chrome?.storage?.local);
}

// 非扩展环境下允许退回 localStorage，但解析失败时必须回到调用方给的默认值。
function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;

  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    console.error('[web-to-md] storage parse failed', error);
    return fallback;
  }
}

// 读取时优先走 chrome.storage，失败后再退回 localStorage，并始终返回明确的 fallback。
export async function readFromStorage<T>(key: string, fallback: T): Promise<T> {
  try {
    if (isChromeStorageAvailable()) {
      const result = await chrome.storage.local.get(key);
      return (result[key] as T | undefined) ?? fallback;
    }
  } catch (error) {
    console.error('[web-to-md] storage read failed', error);
  }

  try {
    return safeJsonParse<T>(globalThis.localStorage?.getItem(key) ?? null, fallback);
  } catch (error) {
    console.error('[web-to-md] localStorage read failed', error);
    return fallback;
  }
}

// 写入时保持和读取同一套回退顺序，方便扩展环境外也能预览界面。
export async function writeToStorage<T>(key: string, value: T): Promise<boolean> {
  try {
    if (isChromeStorageAvailable()) {
      await chrome.storage.local.set({ [key]: value });
      return true;
    }
  } catch (error) {
    console.error('[web-to-md] storage write failed', error);
  }

  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error('[web-to-md] localStorage write failed', error);
    return false;
  }
}

// 删除动作也复用同一套存储选择，避免不同入口行为不一致。
export async function removeFromStorage(key: string): Promise<boolean> {
  try {
    if (isChromeStorageAvailable()) {
      await chrome.storage.local.remove(key);
      return true;
    }
  } catch (error) {
    console.error('[web-to-md] storage remove failed', error);
  }

  try {
    globalThis.localStorage?.removeItem(key);
    return true;
  } catch (error) {
    console.error('[web-to-md] localStorage remove failed', error);
    return false;
  }
}
