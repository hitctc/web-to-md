// 先探测扩展存储能力，方便 popup/options/background 共享同一套 helper。
function isChromeStorageAvailable(): boolean {
  return Boolean(globalThis.chrome?.storage?.local);
}

// 只有在当前运行时真的存在 localStorage 时，才把它当成一个可用后备存储。
function getLocalStorage(): Storage | null {
  try {
    if (!('localStorage' in globalThis)) return null;
    return globalThis.localStorage ?? null;
  } catch (error) {
    console.error('[web-to-md] localStorage unavailable', error);
    return null;
  }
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
  if (isChromeStorageAvailable()) {
    try {
      const result = await chrome.storage.local.get(key);
      return (result[key] as T | undefined) ?? fallback;
    } catch (error) {
      console.error('[web-to-md] storage read failed', error);
      return fallback;
    }
  }

  const localStorageRef = getLocalStorage();
  if (!localStorageRef) return fallback;

  try {
    return safeJsonParse<T>(localStorageRef.getItem(key), fallback);
  } catch (error) {
    console.error('[web-to-md] localStorage read failed', error);
    return fallback;
  }
}

// 写入时保持和读取同一套回退顺序，方便扩展环境外也能预览界面。
export async function writeToStorage<T>(key: string, value: T): Promise<boolean> {
  if (isChromeStorageAvailable()) {
    try {
      await chrome.storage.local.set({ [key]: value });
      return true;
    } catch (error) {
      console.error('[web-to-md] storage write failed', error);
      return false;
    }
  }

  const localStorageRef = getLocalStorage();
  if (!localStorageRef) return false;

  try {
    localStorageRef.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error('[web-to-md] localStorage write failed', error);
    return false;
  }
}

// 删除动作也复用同一套存储选择，避免不同入口行为不一致。
export async function removeFromStorage(key: string): Promise<boolean> {
  if (isChromeStorageAvailable()) {
    try {
      await chrome.storage.local.remove(key);
      return true;
    } catch (error) {
      console.error('[web-to-md] storage remove failed', error);
      return false;
    }
  }

  const localStorageRef = getLocalStorage();
  if (!localStorageRef) return false;

  try {
    localStorageRef.removeItem(key);
    return true;
  } catch (error) {
    console.error('[web-to-md] localStorage remove failed', error);
    return false;
  }
}
